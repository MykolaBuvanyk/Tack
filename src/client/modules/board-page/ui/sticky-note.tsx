"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { useRef, useState } from "react";

import { useRealtimeStore } from "@/client/entities/realtime/model/realtime.store";
import { resolveNotePosition } from "@/client/entities/realtime/model/realtime.reducer";
import { EditNoteForm } from "@/client/features/edit-note/edit-note-form";
import { useDeleteNote } from "@/client/features/delete-note/use-delete-note";
import { useMoveNote } from "@/client/features/move-note/use-move-note";
import { BOARD_BOUNDS } from "@/config/constants";
import type { NoteDto } from "@/contracts/note.schema";

type DragState = Readonly<{
  pointerId: number;
  pointerX: number;
  pointerY: number;
  noteX: number;
  noteY: number;
}>;

type StickyNoteProps = Readonly<{
  note: NoteDto;
  currentUserId: string;
  sendNoteDragging: (noteId: string, x: number, y: number) => void;
  sendNoteDragEnd: (noteId: string) => void;
}>;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function StickyNote({
  note,
  currentUserId,
  sendNoteDragging,
  sendNoteDragEnd,
}: StickyNoteProps) {
  const noteElementRef = useRef<HTMLElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const moveNote = useMoveNote();
  const deleteNote = useDeleteNote();
  const remoteDrag = useRealtimeStore((state) => state.remoteDrags[note.id]);
  const displayedPosition = resolveNotePosition(note, remoteDrag);
  const isAuthor = note.authorId === currentUserId;
  const isOptimistic = note.id.startsWith("optimistic-");

  function getPosition(event: ReactPointerEvent) {
    const drag = dragRef.current;

    if (!drag) {
      return null;
    }

    return {
      x: clamp(
        Math.round(drag.noteX + event.clientX - drag.pointerX),
        BOARD_BOUNDS.minX,
        BOARD_BOUNDS.maxX,
      ),
      y: clamp(
        Math.round(drag.noteY + event.clientY - drag.pointerY),
        BOARD_BOUNDS.minY,
        BOARD_BOUNDS.maxY,
      ),
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (isOptimistic || moveNote.isPending) {
      return;
    }

    setActionError(null);
    dragRef.current = {
      pointerId: event.pointerId,
      pointerX: event.clientX,
      pointerY: event.clientY,
      noteX: note.x,
      noteY: note.y,
    };
    const realtimeStore = useRealtimeStore.getState();
    realtimeStore.clearRemoteDrag(note.id);
    realtimeStore.setLocalDrag({
      noteId: note.id,
      x: note.x,
      y: note.y,
      byUserId: currentUserId,
    });
    event.currentTarget.setPointerCapture(event.pointerId);
    noteElementRef.current?.setAttribute("data-dragging", "true");
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const position = getPosition(event);
    const element = noteElementRef.current;

    if (!position || !element) {
      return;
    }

    element.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`;
    useRealtimeStore.getState().setLocalDrag({
      noteId: note.id,
      ...position,
      byUserId: currentUserId,
    });
    sendNoteDragging(note.id, position.x, position.y);
  }

  function finishDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    const position = getPosition(event);
    dragRef.current = null;
    useRealtimeStore.getState().setLocalDrag(null);
    noteElementRef.current?.removeAttribute("data-dragging");

    if (!drag || !position) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(drag.pointerId)) {
      event.currentTarget.releasePointerCapture(drag.pointerId);
    }

    if (position.x === note.x && position.y === note.y) {
      sendNoteDragEnd(note.id);
      return;
    }

    moveNote.mutate(
      {
        boardId: note.boardId,
        noteId: note.id,
        expectedVersion: note.version,
        ...position,
      },
      {
        onError: (error) => {
          setActionError(error.message);
          sendNoteDragEnd(note.id);
        },
      },
    );
  }

  function cancelDrag() {
    dragRef.current = null;
    useRealtimeStore.getState().setLocalDrag(null);
    sendNoteDragEnd(note.id);
    const element = noteElementRef.current;

    if (element) {
      element.removeAttribute("data-dragging");
      element.style.transform = `translate3d(${note.x}px, ${note.y}px, 0)`;
    }
  }

  function handleDelete() {
    setActionError(null);
    deleteNote.mutate(
      {
        boardId: note.boardId,
        noteId: note.id,
        expectedVersion: note.version,
      },
      { onError: (error) => setActionError(error.message) },
    );
  }

  return (
    <article
      ref={noteElementRef}
      className={`sticky-note sticky-note--${note.color}`}
      data-remote-dragging={remoteDrag ? "true" : undefined}
      style={{
        transform: `translate3d(${displayedPosition.x}px, ${displayedPosition.y}px, 0)`,
      }}
    >
      <button
        className="sticky-note__drag-handle"
        type="button"
        aria-label="Перетягнути стікер"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={cancelDrag}
      >
        ⋮⋮
      </button>

      {isEditing ? (
        <EditNoteForm note={note} onClose={() => setIsEditing(false)} />
      ) : (
        <p className="sticky-note__text">
          {note.text || "Порожній стікер"}
        </p>
      )}

      {isAuthor && !isEditing ? (
        <div className="sticky-note__actions">
          <button
            type="button"
            disabled={isOptimistic}
            onClick={() => setIsEditing(true)}
          >
            Редагувати
          </button>
          <button
            type="button"
            disabled={deleteNote.isPending || isOptimistic}
            onClick={handleDelete}
          >
            Видалити
          </button>
        </div>
      ) : null}

      {actionError ? (
        <p className="sticky-note__error" role="alert">
          {actionError}
        </p>
      ) : null}
    </article>
  );
}
