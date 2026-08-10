import { describe, expect, it } from "vitest";

import {
  mergePresence,
  mergeRemoteCursor,
  parsePresenceState,
  removeAbsentDrags,
  removeAbsentCursors,
  resolveNotePosition,
} from "@/client/entities/realtime/model/realtime.reducer";
import { getThrottleDelay } from "@/client/entities/realtime/model/realtime.throttle";
import { useRealtimeStore } from "@/client/entities/realtime/model/realtime.store";
import {
  cursorPayloadSchema,
  cursorBroadcastSchema,
  noteDraggingPayloadSchema,
  noteDraggingBroadcastSchema,
} from "@/contracts/realtime.schema";

const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("Realtime payload validation", () => {
  it("accepts valid cursor coordinates and rejects spoofed shapes", () => {
    expect(cursorPayloadSchema.safeParse({ x: 120, y: 240 }).success).toBe(true);
    expect(
      cursorBroadcastSchema.safeParse({ userId: USER_A, x: 120, y: 240 })
        .success,
    ).toBe(true);
    expect(
      cursorBroadcastSchema.safeParse({ userId: USER_A, x: -1, y: "240" })
        .success,
    ).toBe(false);
  });

  it("rejects malformed drag previews at the WebSocket boundary", () => {
    expect(
      noteDraggingPayloadSchema.safeParse({
        noteId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        x: 200,
        y: 300,
      }).success,
    ).toBe(true);
    expect(
      noteDraggingBroadcastSchema.safeParse({
        noteId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        byUserId: USER_A,
        x: 200,
        y: 300,
      }).success,
    ).toBe(true);
    expect(
      noteDraggingBroadcastSchema.safeParse({
        noteId: "not-a-note",
        byUserId: USER_A,
        x: 20_000,
        y: 300,
      }).success,
    ).toBe(false);
  });
});

describe("Realtime cursor reducer and throttle", () => {
  it("merges only cursors belonging to another present user", () => {
    const presence = mergePresence([
      { userId: USER_A, name: "Ada", color: "#7c3aed" },
      { userId: USER_B, name: "Bob", color: "#0284c7" },
    ]);
    const cursor = { userId: USER_B, x: 100, y: 200 };

    expect(mergeRemoteCursor({}, cursor, presence, USER_A)).toEqual({
      [USER_B]: cursor,
    });
    expect(mergeRemoteCursor({}, cursor, presence, USER_B)).toEqual({});
  });

  it("calculates the remaining delay for a 25Hz throttle", () => {
    expect(getThrottleDelay(1_000, 1_015, 40)).toBe(25);
    expect(getThrottleDelay(1_000, 1_050, 40)).toBe(0);
  });
});

describe("Presence reducers", () => {
  it("ignores invalid presence payloads and merges tabs by user", () => {
    const members = parsePresenceState({
      first: [
        { userId: USER_A, name: "Ada", color: "#7c3aed" },
        { userId: USER_A, name: "Ada duplicate", color: "#7c3aed" },
      ],
      invalid: [{ userId: "not-a-uuid", name: "Mallory", color: "red" }],
    });

    expect(mergePresence(members)).toEqual({
      [USER_A]: { userId: USER_A, name: "Ada", color: "#7c3aed" },
    });
  });

  it("removes cursors when their users leave Presence", () => {
    const presence = mergePresence([
      { userId: USER_A, name: "Ada", color: "#7c3aed" },
    ]);
    const cursors = {
      [USER_A]: { userId: USER_A, x: 10, y: 20 },
      [USER_B]: { userId: USER_B, x: 30, y: 40 },
    };

    expect(removeAbsentCursors(cursors, presence)).toEqual({
      [USER_A]: cursors[USER_A],
    });
  });

  it("drops ephemeral drag previews when their sender leaves", () => {
    const presence = mergePresence([
      { userId: USER_A, name: "Ada", color: "#7c3aed" },
    ]);
    const drags = {
      first: { noteId: "first", byUserId: USER_A, x: 10, y: 20 },
      second: { noteId: "second", byUserId: USER_B, x: 30, y: 40 },
    };

    expect(removeAbsentDrags(drags, presence)).toEqual({
      first: drags.first,
    });
  });

  it("keeps the committed position when a drag broadcast is missed", () => {
    const note = { id: "note", x: 40, y: 60 };

    expect(resolveNotePosition(note)).toEqual({ x: 40, y: 60 });
    expect(
      resolveNotePosition(note, {
        noteId: "note",
        byUserId: USER_A,
        x: 400,
        y: 600,
      }),
    ).toEqual({ x: 400, y: 600 });
  });
});

describe("Board tool state", () => {
  it("keeps the selected tool and color in the ephemeral store", () => {
    useRealtimeStore.getState().startBoard("board-test");
    useRealtimeStore.getState().setSelectedTool("note");
    useRealtimeStore.getState().setSelectedColor("purple");

    expect(useRealtimeStore.getState()).toMatchObject({
      selectedTool: "note",
      selectedColor: "purple",
    });

    useRealtimeStore.getState().resetBoard("board-test");
  });
});
