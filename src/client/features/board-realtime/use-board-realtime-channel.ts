"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import type { QueryClient } from "@tanstack/react-query";
import { useEffect, type MutableRefObject } from "react";

import {
  removeNote,
  upsertNoteIfNewer,
} from "@/client/entities/note/model/note-cache";
import { noteKeys } from "@/client/entities/note/model/note.keys";
import {
  noteRealtimeMarkerSchema,
  noteRowSchema,
} from "@/client/entities/note/model/note.schema";
import { getParticipantColor } from "@/client/entities/realtime/model/realtime.identity";
import { parsePresenceState } from "@/client/entities/realtime/model/realtime.reducer";
import { useRealtimeStore } from "@/client/entities/realtime/model/realtime.store";
import { getBoardMemberTopic } from "@/client/entities/realtime/model/realtime.topic";
import { createSupabaseBrowserClient } from "@/client/shared/api/supabase-browser";
import {
  cursorPayloadSchema,
  noteDragEndPayloadSchema,
  noteDraggingPayloadSchema,
  presencePayloadSchema,
  type PresenceMember,
} from "@/contracts/realtime.schema";
import type { NoteDto } from "@/contracts/note.schema";

type UseBoardRealtimeChannelInput = Readonly<{
  boardId: string;
  currentUserId: string;
  currentUserName: string;
  memberIds: string[];
  outboundChannelRef: MutableRefObject<RealtimeChannel | null>;
  queryClient: QueryClient;
}>;

export function useBoardRealtimeChannel({
  boardId,
  currentUserId,
  currentUserName,
  memberIds,
  outboundChannelRef,
  queryClient,
}: UseBoardRealtimeChannelInput) {
  const memberIdsKey = [...new Set(memberIds)].sort().join(",");

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channels = new Map<string, RealtimeChannel>();
    const presenceByMember = new Map<string, PresenceMember>();
    const notesQueryKey = noteKeys.board(boardId);
    const authenticatedMemberIds = memberIdsKey.split(",").filter(Boolean);
    const ownPresence = presencePayloadSchema.parse({
      name: currentUserName,
      color: getParticipantColor(currentUserId),
    });
    let cancelled = false;

    function syncCombinedPresence() {
      useRealtimeStore
        .getState()
        .syncPresence([...presenceByMember.values()]);
    }

    function receiveCommittedNote(record: unknown) {
      const marker = noteRealtimeMarkerSchema.safeParse(record);

      if (
        marker.success &&
        marker.data.board_id === boardId &&
        marker.data.deleted_at
      ) {
        queryClient.setQueryData<NoteDto[]>(notesQueryKey, (notes) =>
          removeNote(notes, marker.data.id),
        );
        useRealtimeStore.getState().clearRemoteDrag(marker.data.id);
        return;
      }

      const parsed = noteRowSchema.safeParse(record);

      if (!parsed.success || parsed.data.boardId !== boardId) {
        return;
      }

      queryClient.setQueryData<NoteDto[]>(notesQueryKey, (notes) =>
        upsertNoteIfNewer(notes, parsed.data),
      );
      useRealtimeStore.getState().clearRemoteDrag(parsed.data.id);
    }

    useRealtimeStore.getState().startBoard(boardId);

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!cancelled && session?.access_token) {
          void supabase.realtime.setAuth(session.access_token);
        }
      },
    );

    async function connect() {
      const { data, error } = await supabase.auth.getSession();

      if (cancelled) {
        return;
      }

      if (error || !data.session) {
        useRealtimeStore.getState().setStatus("error");
        return;
      }

      await supabase.realtime.setAuth(data.session.access_token);

      if (cancelled) {
        return;
      }

      for (const memberId of authenticatedMemberIds) {
        const isOwnChannel = memberId === currentUserId;
        const channel = supabase.channel(
          getBoardMemberTopic(boardId, memberId),
          {
            config: {
              private: true,
              broadcast: { self: false, ack: false },
              presence: { key: currentUserId },
            },
          },
        );

        channels.set(memberId, channel);

        channel
          .on("broadcast", { event: "cursor" }, (message) => {
            const parsed = cursorPayloadSchema.safeParse(message.payload);

            if (parsed.success && !cancelled) {
              useRealtimeStore.getState().upsertRemoteCursor(
                { ...parsed.data, userId: memberId },
                currentUserId,
              );
            }
          })
          .on("broadcast", { event: "note_dragging" }, (message) => {
            const parsed = noteDraggingPayloadSchema.safeParse(message.payload);

            if (parsed.success && !cancelled) {
              useRealtimeStore.getState().upsertRemoteDrag(
                { ...parsed.data, byUserId: memberId },
                currentUserId,
              );
            }
          })
          .on("broadcast", { event: "note_drag_end" }, (message) => {
            const parsed = noteDragEndPayloadSchema.safeParse(message.payload);

            if (parsed.success && !cancelled) {
              useRealtimeStore
                .getState()
                .clearRemoteDrag(parsed.data.noteId, memberId);
            }
          })
          .on("presence", { event: "sync" }, () => {
            if (cancelled) {
              return;
            }

            const [presence] = parsePresenceState(
              channel.presenceState(),
              memberId,
            );

            if (presence) {
              presenceByMember.set(memberId, presence);
            } else {
              presenceByMember.delete(memberId);
            }

            syncCombinedPresence();
          });

        if (isOwnChannel) {
          outboundChannelRef.current = channel;
          channel
            .on(
              "postgres_changes",
              {
                event: "INSERT",
                schema: "public",
                table: "notes",
                filter: `board_id=eq.${boardId}`,
              },
              (payload) => receiveCommittedNote(payload.new),
            )
            .on(
              "postgres_changes",
              {
                event: "UPDATE",
                schema: "public",
                table: "notes",
                filter: `board_id=eq.${boardId}`,
              },
              (payload) => receiveCommittedNote(payload.new),
            );
        }

        channel.subscribe((status) => {
          if (cancelled || !isOwnChannel) {
            return;
          }

          if (status === "SUBSCRIBED") {
            useRealtimeStore.getState().setStatus("connected");
            void channel.track(ownPresence).then((result) => {
              if (result !== "ok" && !cancelled) {
                useRealtimeStore.getState().setStatus("error");
              }
            });
          } else if (status === "CLOSED") {
            useRealtimeStore.getState().setStatus("disconnected");
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            useRealtimeStore.getState().setStatus("error");
          }
        });
      }
    }

    void connect().catch(() => {
      if (!cancelled) {
        useRealtimeStore.getState().setStatus("error");
      }
    });

    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
      outboundChannelRef.current = null;
      useRealtimeStore.getState().resetBoard(boardId);

      for (const [memberId, channel] of channels) {
        if (memberId === currentUserId) {
          void channel.untrack().finally(() => supabase.removeChannel(channel));
        } else {
          void supabase.removeChannel(channel);
        }
      }
    };
  }, [
    boardId,
    currentUserId,
    currentUserName,
    memberIdsKey,
    outboundChannelRef,
    queryClient,
  ]);
}
