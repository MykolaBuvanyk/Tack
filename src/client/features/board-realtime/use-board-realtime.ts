"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";

import { useRealtimeStore } from "@/client/entities/realtime/model/realtime.store";
import { getThrottleDelay } from "@/client/entities/realtime/model/realtime.throttle";
import { useBoardRealtimeChannel } from "@/client/features/board-realtime/use-board-realtime-channel";
import {
  cursorPayloadSchema,
  noteDragEndPayloadSchema,
  noteDraggingPayloadSchema,
  type CursorPayload,
  type NoteDraggingPayload,
} from "@/contracts/realtime.schema";

const BROADCAST_THROTTLE_MS = 40;

type UseBoardRealtimeInput = Readonly<{
  boardId: string;
  currentUserId: string;
  currentUserName: string;
  memberIds: string[];
}>;

function canSend(
  channel: RealtimeChannel | null,
): channel is RealtimeChannel {
  return (
    channel?.state === "joined" &&
    useRealtimeStore.getState().status === "connected"
  );
}

export function useBoardRealtime({
  boardId,
  currentUserId,
  currentUserName,
  memberIds,
}: UseBoardRealtimeInput) {
  const queryClient = useQueryClient();
  const channelRef = useRef<RealtimeChannel | null>(null);
  const pendingCursorRef = useRef<CursorPayload | null>(null);
  const cursorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCursorSentAtRef = useRef(0);
  const pendingDragRef = useRef<NoteDraggingPayload | null>(null);
  const dragTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDragSentAtRef = useRef(0);

  useBoardRealtimeChannel({
    boardId,
    currentUserId,
    currentUserName,
    memberIds,
    outboundChannelRef: channelRef,
    queryClient,
  });

  useEffect(
    () => () => {
      if (cursorTimerRef.current) {
        clearTimeout(cursorTimerRef.current);
      }

      if (dragTimerRef.current) {
        clearTimeout(dragTimerRef.current);
      }

      pendingCursorRef.current = null;
      pendingDragRef.current = null;
    },
    [],
  );

  const sendCursor = useCallback((x: number, y: number) => {
    const parsed = cursorPayloadSchema.safeParse({ x, y });

    if (!parsed.success) {
      return;
    }

    pendingCursorRef.current = parsed.data;

    const flush = () => {
      cursorTimerRef.current = null;
      const channel = channelRef.current;
      const cursor = pendingCursorRef.current;

      if (!cursor || !canSend(channel)) {
        return;
      }

      pendingCursorRef.current = null;
      lastCursorSentAtRef.current = performance.now();
      void channel.send({
        type: "broadcast",
        event: "cursor",
        payload: cursor,
      });
    };

    const remaining = getThrottleDelay(
      lastCursorSentAtRef.current,
      performance.now(),
      BROADCAST_THROTTLE_MS,
    );

    if (remaining <= 0) {
      flush();
    } else if (!cursorTimerRef.current) {
      cursorTimerRef.current = setTimeout(flush, remaining);
    }
  }, []);

  const sendNoteDragging = useCallback(
    (noteId: string, x: number, y: number) => {
      const parsed = noteDraggingPayloadSchema.safeParse({ noteId, x, y });

      if (!parsed.success) {
        return;
      }

      pendingDragRef.current = parsed.data;

      const flush = () => {
        dragTimerRef.current = null;
        const channel = channelRef.current;
        const drag = pendingDragRef.current;

        if (!drag || !canSend(channel)) {
          return;
        }

        pendingDragRef.current = null;
        lastDragSentAtRef.current = performance.now();
        void channel.send({
          type: "broadcast",
          event: "note_dragging",
          payload: drag,
        });
      };

      const remaining = getThrottleDelay(
        lastDragSentAtRef.current,
        performance.now(),
        BROADCAST_THROTTLE_MS,
      );

      if (remaining <= 0) {
        flush();
      } else if (!dragTimerRef.current) {
        dragTimerRef.current = setTimeout(flush, remaining);
      }
    },
    [],
  );

  const sendNoteDragEnd = useCallback((noteId: string) => {
    if (pendingDragRef.current?.noteId === noteId) {
      pendingDragRef.current = null;

      if (dragTimerRef.current) {
        clearTimeout(dragTimerRef.current);
        dragTimerRef.current = null;
      }
    }

    const channel = channelRef.current;
    const parsed = noteDragEndPayloadSchema.safeParse({ noteId });

    if (parsed.success && canSend(channel)) {
      void channel.send({
        type: "broadcast",
        event: "note_drag_end",
        payload: parsed.data,
      });
    }
  }, []);

  return { sendCursor, sendNoteDragging, sendNoteDragEnd };
}
