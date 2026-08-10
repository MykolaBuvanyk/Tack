import {
  presencePayloadSchema,
  presenceMemberSchema,
  type PresenceMember,
  type RemoteCursor,
  type NoteDraggingBroadcast,
} from "@/contracts/realtime.schema";
import type { NoteDto } from "@/contracts/note.schema";

export type PresenceByUserId = Readonly<Record<string, PresenceMember>>;
export type CursorsByUserId = Readonly<Record<string, RemoteCursor>>;
export type RemoteDragsByNoteId = Readonly<
  Record<string, NoteDraggingBroadcast>
>;

export function parsePresenceState(
  state: Record<string, unknown[]>,
  authenticatedUserId?: string,
) {
  const members: PresenceMember[] = [];

  for (const presences of Object.values(state)) {
    for (const presence of presences) {
      if (authenticatedUserId) {
        const parsed = presencePayloadSchema.safeParse(presence);

        if (parsed.success) {
          members.push({ ...parsed.data, userId: authenticatedUserId });
          break;
        }
      } else {
        const parsed = presenceMemberSchema.safeParse(presence);

        if (parsed.success) {
          members.push(parsed.data);
          break;
        }
      }
    }
  }

  return members;
}

export function mergePresence(
  members: PresenceMember[],
): PresenceByUserId {
  const byUserId: Record<string, PresenceMember> = {};

  for (const member of members) {
    byUserId[member.userId] = member;
  }

  return byUserId;
}

export function removeAbsentCursors(
  cursors: CursorsByUserId,
  presence: PresenceByUserId,
): CursorsByUserId {
  const next: Record<string, RemoteCursor> = {};

  for (const [userId, cursor] of Object.entries(cursors)) {
    if (presence[userId]) {
      next[userId] = cursor;
    }
  }

  return next;
}

export function removeAbsentDrags(
  drags: RemoteDragsByNoteId,
  presence: PresenceByUserId,
): RemoteDragsByNoteId {
  const next: Record<string, NoteDraggingBroadcast> = {};

  for (const [noteId, drag] of Object.entries(drags)) {
    if (presence[drag.byUserId]) {
      next[noteId] = drag;
    }
  }

  return next;
}

export function mergeRemoteCursor(
  cursors: CursorsByUserId,
  cursor: RemoteCursor,
  presence: PresenceByUserId,
  currentUserId: string,
): CursorsByUserId {
  if (cursor.userId === currentUserId || !presence[cursor.userId]) {
    return cursors;
  }

  return { ...cursors, [cursor.userId]: cursor };
}

export function resolveNotePosition(
  note: Pick<NoteDto, "id" | "x" | "y">,
  remoteDrag?: NoteDraggingBroadcast,
) {
  if (!remoteDrag || remoteDrag.noteId !== note.id) {
    return { x: note.x, y: note.y };
  }

  return { x: remoteDrag.x, y: remoteDrag.y };
}
