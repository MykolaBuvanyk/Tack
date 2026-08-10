import { expect, test } from "@playwright/test";
import {
  createClient,
  type RealtimeChannel,
  type SupabaseClient,
} from "@supabase/supabase-js";

function requireEnv(name: string) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing ${name}. Start from a configured .env.local file.`);
  }

  return value;
}

const SUPABASE_URL = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
const ANON_KEY = requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
const SERVICE_ROLE_KEY = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const PASSWORD = "Realtime-test-2026!";

function createTestClient() {
  return createClient(SUPABASE_URL, ANON_KEY, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}

async function signIn(email: string) {
  const client = createTestClient();
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });

  expect(error).toBeNull();
  expect(data.session).not.toBeNull();
  await client.realtime.setAuth(data.session!.access_token);
  return client;
}

async function subscribe(channel: RealtimeChannel) {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Realtime subscription timed out")),
      10_000,
    );

    channel.subscribe((status, error) => {
      if (status === "SUBSCRIBED") {
        clearTimeout(timer);
        resolve();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        clearTimeout(timer);
        reject(error ?? new Error(`Realtime subscription failed: ${status}`));
      }
    });
  });
}

async function expectSubscriptionDenied(channel: RealtimeChannel) {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Unauthorized subscription did not fail")),
      10_000,
    );

    channel.subscribe((status) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        clearTimeout(timer);
        resolve();
      } else if (status === "SUBSCRIBED") {
        clearTimeout(timer);
        reject(new Error("Outsider subscribed to a private board channel"));
      }
    });
  });
}

async function waitFor(
  predicate: () => boolean,
  message: string | (() => string),
  timeout = 10_000,
) {
  const startedAt = Date.now();

  while (!predicate()) {
    if (Date.now() - startedAt > timeout) {
      throw new Error(typeof message === "function" ? message() : message);
    }

    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function removeChannel(
  client: SupabaseClient,
  channel: RealtimeChannel | null,
) {
  if (channel) {
    await client.removeChannel(channel);
  }
}

test("Broadcast, Presence, Postgres Changes, channel RLS, and LWW work together", async () => {
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const suffix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const emailA = `tack-a-${suffix}@example.test`;
  const emailB = `tack-b-${suffix}@example.test`;
  const outsiderEmail = `tack-outsider-${suffix}@example.test`;
  const userIds: string[] = [];
  let boardId: string | null = null;
  let channelA: RealtimeChannel | null = null;
  let channelB: RealtimeChannel | null = null;
  let channelAOnB: RealtimeChannel | null = null;
  let outsiderChannel: RealtimeChannel | null = null;
  let clientA: SupabaseClient | null = null;
  let clientB: SupabaseClient | null = null;
  let outsider: SupabaseClient | null = null;

  try {
    const createdUsers = await Promise.all(
      [
        [emailA, "Ada"],
        [emailB, "Bob"],
        [outsiderEmail, "Mallory"],
      ].map(async ([email, name]) => {
        const { data, error } = await admin.auth.admin.createUser({
          email,
          password: PASSWORD,
          email_confirm: true,
          user_metadata: { name },
        });

        expect(error).toBeNull();
        userIds.push(data.user!.id);
        return data.user!;
      }),
    );
    const [userA, userB] = createdUsers;

    const { data: board, error: boardError } = await admin
      .from("boards")
      .insert({ owner_id: userA.id, title: `Realtime ${suffix}` })
      .select("id")
      .single();
    expect(boardError).toBeNull();
    boardId = board!.id;

    const { error: memberError } = await admin.from("board_members").insert([
      { board_id: boardId, user_id: userA.id, role: "owner" },
      { board_id: boardId, user_id: userB.id, role: "editor" },
    ]);
    expect(memberError).toBeNull();

    [clientA, clientB, outsider] = await Promise.all([
      signIn(emailA),
      signIn(emailB),
      signIn(outsiderEmail),
    ]);

    const topicA = `board:${boardId}:member:${userA.id}`;
    const topicB = `board:${boardId}:member:${userB.id}`;
    const presentOnB = new Set<string>();
    let receivedCursor: unknown;
    let receivedDrag: unknown;
    let insertedNoteId: string | undefined;
    let updatedNoteVersion: number | undefined;
    let deletedNoteId: string | undefined;
    const systemEvents: unknown[] = [];

    channelB = clientB.channel(topicB, {
      config: {
        private: true,
        broadcast: { ack: true },
        presence: { key: userB.id },
      },
    });
    channelB
      .on("presence", { event: "sync" }, () => {
        if (Object.keys(channelB!.presenceState()).length > 0) {
          presentOnB.add(userB.id);
        } else {
          presentOnB.delete(userB.id);
        }
      })
      .on("system", {}, (payload) => {
        systemEvents.push(payload);
      })
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notes",
          filter: `board_id=eq.${boardId}`,
        },
        ({ new: record }) => {
          insertedNoteId = typeof record.id === "string" ? record.id : undefined;
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notes",
          filter: `board_id=eq.${boardId}`,
        },
        ({ new: record }) => {
          if (typeof record.deleted_at === "string") {
            deletedNoteId = typeof record.id === "string" ? record.id : undefined;
          } else {
            updatedNoteVersion =
              typeof record.version === "number" ? record.version : undefined;
          }
        },
      );

    channelAOnB = clientB.channel(topicA, {
      config: { private: true, broadcast: { ack: true } },
    });
    channelAOnB
      .on("broadcast", { event: "cursor" }, ({ payload }) => {
        receivedCursor = payload;
      })
      .on("broadcast", { event: "note_dragging" }, ({ payload }) => {
        receivedDrag = payload;
      })
      .on("presence", { event: "sync" }, () => {
        if (Object.keys(channelAOnB!.presenceState()).length > 0) {
          presentOnB.add(userA.id);
        } else {
          presentOnB.delete(userA.id);
        }
      });

    channelA = clientA.channel(topicA, {
      config: {
        private: true,
        broadcast: { ack: true },
        presence: { key: userA.id },
      },
    });

    await subscribe(channelB);
    expect(
      await channelB.track({ name: "Bob", color: "#0284c7" }),
    ).toBe("ok");
    await subscribe(channelAOnB);
    await subscribe(channelA);
    expect(
      await channelA.track({ name: "Ada", color: "#7c3aed" }),
    ).toBe("ok");
    await waitFor(
      () => presentOnB.has(userA.id) && presentOnB.has(userB.id),
      "Presence roster did not include both board members",
    );
    await waitFor(
      () =>
        systemEvents.some(
          (event) =>
            typeof event === "object" &&
            event !== null &&
            "status" in event &&
            event.status === "ok" &&
            (("extension" in event && event.extension === "postgres_changes") ||
              ("message" in event &&
                typeof event.message === "string" &&
                event.message.includes("Subscribed to PostgreSQL"))),
        ),
      () =>
        `Postgres Changes subscription was not ready: ${JSON.stringify(systemEvents)}`,
    );

    const { count: countBeforeCursor } = await admin
      .from("notes")
      .select("id", { count: "exact", head: true })
      .eq("board_id", boardId);
    expect(
      await channelA.send({
        type: "broadcast",
        event: "cursor",
        payload: { x: 125, y: 240 },
      }),
    ).toBe("ok");
    await waitFor(() => Boolean(receivedCursor), "Cursor broadcast was not received");
    expect(receivedCursor).toEqual({ x: 125, y: 240 });
    receivedCursor = undefined;
    const forgedSendResult = await channelAOnB.send(
      {
        type: "broadcast",
        event: "cursor",
        payload: { x: 444, y: 555 },
      },
      { timeout: 1_000 },
    );
    expect(forgedSendResult).not.toBe("ok");
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(receivedCursor).toBeUndefined();
    const { count: countAfterCursor } = await admin
      .from("notes")
      .select("id", { count: "exact", head: true })
      .eq("board_id", boardId);
    expect(countAfterCursor).toBe(countBeforeCursor);

    const noteId = crypto.randomUUID();
    const { data: createdNote, error: createNoteError } = await clientA
      .from("notes")
      .insert({
        id: noteId,
        board_id: boardId,
        author_id: userA.id,
        text: "Persistent note",
        x: 100,
        y: 120,
        color: "yellow",
      })
      .select("id, version")
      .single();
    expect(createNoteError).toBeNull();
    expect(createdNote?.version).toBe(0);
    await waitFor(
      () => insertedNoteId === noteId,
      () =>
        `INSERT change was not received; system events: ${JSON.stringify(systemEvents)}`,
    );

    const { data: movedNote, error: moveError } = await clientA
      .from("notes")
      .update({ x: 220, y: 240, version: 1 })
      .eq("id", noteId)
      .eq("version", 0)
      .select("id, x, y, version")
      .single();
    expect(moveError).toBeNull();
    expect(movedNote).toMatchObject({ x: 220, y: 240, version: 1 });
    await waitFor(() => updatedNoteVersion === 1, "UPDATE change was not received");

    const reloadedB = await signIn(emailB);
    const { data: hydratedNotes, error: hydrateError } = await reloadedB
      .from("notes")
      .select("id, x, y, version")
      .eq("board_id", boardId)
      .is("deleted_at", null);
    expect(hydrateError).toBeNull();
    expect(hydratedNotes).toContainEqual({ id: noteId, x: 220, y: 240, version: 1 });
    await reloadedB.auth.signOut();

    expect(
      await channelA.send({
        type: "broadcast",
        event: "note_dragging",
        payload: { noteId, x: 700, y: 800 },
      }),
    ).toBe("ok");
    await waitFor(() => Boolean(receivedDrag), "Drag preview was not received");
    await removeChannel(clientA, channelA);
    channelA = null;
    await waitFor(
      () => !presentOnB.has(userA.id),
      "Presence did not remove the disconnected member",
    );
    const { data: noteAfterAbortedDrag } = await admin
      .from("notes")
      .select("x, y, version")
      .eq("id", noteId)
      .single();
    expect(noteAfterAbortedDrag).toEqual({ x: 220, y: 240, version: 1 });

    const { data: outsiderRows, error: outsiderReadError } = await outsider
      .from("notes")
      .select("id")
      .eq("board_id", boardId);
    expect(outsiderReadError).toBeNull();
    expect(outsiderRows).toEqual([]);

    const directLimiterCall = await clientB.rpc("consume_api_rate_limit", {
      rate_bucket: "create_board",
      max_requests: 1_000,
      window_seconds: 1,
    });
    expect(directLimiterCall.data).toBeNull();
    expect(directLimiterCall.error).not.toBeNull();

    for (let index = 0; index < 20; index += 1) {
      const createdBoard = await clientB.rpc("create_board", {
        board_title: `Rate limit ${index}`,
      });
      expect(createdBoard.error).toBeNull();
    }

    const rateLimitedBoard = await clientB.rpc("create_board", {
      board_title: "Rate limit rejected",
    });
    expect(rateLimitedBoard.data).toBeNull();
    expect(rateLimitedBoard.error?.code).toBe("P0003");

    outsiderChannel = outsider.channel(topicA, {
      config: { private: true, broadcast: { ack: true } },
    });
    outsiderChannel
      .on("broadcast", { event: "cursor" }, () => undefined)
      .on("presence", { event: "sync" }, () => undefined);
    await expectSubscriptionDenied(outsiderChannel);
    expect(outsiderChannel.state).not.toBe("joined");
    receivedCursor = undefined;
    await outsiderChannel.send({
      type: "broadcast",
      event: "cursor",
      payload: { x: 999, y: 999 },
    });
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(receivedCursor).toBeUndefined();

    const secondAuthorClient = await signIn(emailA);
    const edits = await Promise.all(
      [clientA, secondAuthorClient].map((client, index) =>
        client
          .from("notes")
          .update({ text: `Concurrent ${index}`, version: 2 })
          .eq("id", noteId)
          .eq("version", 1)
          .select("text, version")
          .maybeSingle(),
      ),
    );
    expect(edits.filter(({ data }) => data !== null)).toHaveLength(1);
    const { data: finalNote, error: finalReadError } = await admin
      .from("notes")
      .select("text, version")
      .eq("id", noteId)
      .single();
    expect(finalReadError).toBeNull();
    expect(finalNote?.version).toBe(2);
    expect(["Concurrent 0", "Concurrent 1"]).toContain(finalNote?.text);
    await secondAuthorClient.auth.signOut();

    const { data: deleteSucceeded, error: deleteError } = await clientA.rpc(
      "delete_note",
      {
        target_note_id: noteId,
        expected_note_version: 2,
      },
    );
    expect(deleteError).toBeNull();
    expect(deleteSucceeded).toBe(true);
    await waitFor(
      () => deletedNoteId === noteId,
      "Soft-delete UPDATE change was not received",
    );
    const { data: visibleDeletedRows } = await clientB
      .from("notes")
      .select("id")
      .eq("id", noteId)
      .is("deleted_at", null);
    expect(visibleDeletedRows).toEqual([]);
  } finally {
    await Promise.all([
      clientA ? removeChannel(clientA, channelA) : Promise.resolve(),
      clientB ? removeChannel(clientB, channelB) : Promise.resolve(),
      clientB ? removeChannel(clientB, channelAOnB) : Promise.resolve(),
      outsider ? removeChannel(outsider, outsiderChannel) : Promise.resolve(),
    ]);

    if (boardId) {
      await admin.from("boards").delete().eq("id", boardId);
    }

    await Promise.all(
      userIds.map((userId) => admin.auth.admin.deleteUser(userId)),
    );
  }
});
