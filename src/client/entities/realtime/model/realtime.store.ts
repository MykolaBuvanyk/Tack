"use client";

import { create } from "zustand";

import {
  mergePresence,
  mergeRemoteCursor,
  removeAbsentDrags,
  removeAbsentCursors,
  type CursorsByUserId,
  type PresenceByUserId,
  type RemoteDragsByNoteId,
} from "@/client/entities/realtime/model/realtime.reducer";
import type {
  NoteDraggingBroadcast,
  PresenceMember,
  RemoteCursor,
} from "@/contracts/realtime.schema";
import type { NoteColor } from "@/contracts/note.schema";

export type BoardTool = "cursor" | "note";

export type RealtimeConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "error";

type RealtimeState = Readonly<{
  boardId: string | null;
  status: RealtimeConnectionStatus;
  presence: PresenceByUserId;
  remoteCursors: CursorsByUserId;
  localDrag: NoteDraggingBroadcast | null;
  remoteDrags: RemoteDragsByNoteId;
  selectedTool: BoardTool;
  selectedColor: NoteColor;
  startBoard: (boardId: string) => void;
  setStatus: (status: RealtimeConnectionStatus) => void;
  syncPresence: (members: PresenceMember[]) => void;
  upsertRemoteCursor: (cursor: RemoteCursor, currentUserId: string) => void;
  setLocalDrag: (drag: NoteDraggingBroadcast | null) => void;
  upsertRemoteDrag: (
    drag: NoteDraggingBroadcast,
    currentUserId: string,
  ) => void;
  clearRemoteDrag: (noteId: string, byUserId?: string) => void;
  setSelectedTool: (selectedTool: BoardTool) => void;
  setSelectedColor: (selectedColor: NoteColor) => void;
  resetBoard: (boardId: string) => void;
}>;

const EMPTY_PRESENCE: PresenceByUserId = {};
const EMPTY_CURSORS: CursorsByUserId = {};
const EMPTY_DRAGS: RemoteDragsByNoteId = {};

export const useRealtimeStore = create<RealtimeState>((set, get) => ({
  boardId: null,
  status: "disconnected",
  presence: EMPTY_PRESENCE,
  remoteCursors: EMPTY_CURSORS,
  localDrag: null,
  remoteDrags: EMPTY_DRAGS,
  selectedTool: "cursor",
  selectedColor: "yellow",
  startBoard: (boardId) =>
    set({
      boardId,
      status: "connecting",
      presence: EMPTY_PRESENCE,
      remoteCursors: EMPTY_CURSORS,
      localDrag: null,
      remoteDrags: EMPTY_DRAGS,
      selectedTool: "cursor",
      selectedColor: "yellow",
    }),
  setStatus: (status) => set({ status }),
  syncPresence: (members) => {
    const presence = mergePresence(members);
    set((state) => ({
      presence,
      remoteCursors: removeAbsentCursors(state.remoteCursors, presence),
      remoteDrags: removeAbsentDrags(state.remoteDrags, presence),
    }));
  },
  upsertRemoteCursor: (cursor, currentUserId) => {
    const state = get();
    const remoteCursors = mergeRemoteCursor(
      state.remoteCursors,
      cursor,
      state.presence,
      currentUserId,
    );

    if (remoteCursors !== state.remoteCursors) {
      set({ remoteCursors });
    }
  },
  setLocalDrag: (localDrag) => set({ localDrag }),
  upsertRemoteDrag: (drag, currentUserId) => {
    const state = get();

    if (
      drag.byUserId === currentUserId ||
      !state.presence[drag.byUserId] ||
      state.localDrag?.noteId === drag.noteId
    ) {
      return;
    }

    set({
      remoteDrags: {
        ...state.remoteDrags,
        [drag.noteId]: drag,
      },
    });
  },
  clearRemoteDrag: (noteId, byUserId) =>
    set((state) => {
      const drag = state.remoteDrags[noteId];

      if (!drag || (byUserId && drag.byUserId !== byUserId)) {
        return state;
      }

      const remoteDrags = { ...state.remoteDrags };
      delete remoteDrags[noteId];
      return { remoteDrags };
    }),
  setSelectedTool: (selectedTool) => set({ selectedTool }),
  setSelectedColor: (selectedColor) => set({ selectedColor }),
  resetBoard: (boardId) => {
    if (get().boardId === boardId) {
      set({
        boardId: null,
        status: "disconnected",
        presence: EMPTY_PRESENCE,
        remoteCursors: EMPTY_CURSORS,
        localDrag: null,
        remoteDrags: EMPTY_DRAGS,
        selectedTool: "cursor",
        selectedColor: "yellow",
      });
    }
  },
}));
