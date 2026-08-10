"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useRef } from "react";

import { notesQueryOptions } from "@/client/entities/note/model/note.queries";
import { useRealtimeStore } from "@/client/entities/realtime/model/realtime.store";
import { useBoardRealtime } from "@/client/features/board-realtime/use-board-realtime";
import { useCreateNote } from "@/client/features/create-note/use-create-note";
import { StickyNote } from "@/client/modules/board-page/ui/sticky-note";
import { PresenceBar } from "@/client/widgets/presence-bar/presence-bar";
import { RemoteCursors } from "@/client/widgets/remote-cursors/remote-cursors";
import { BoardTools } from "@/client/widgets/board-tools/board-tools";
import { BOARD_BOUNDS } from "@/config/constants";
import type { BoardDto } from "@/contracts/board.schema";

type BoardPageProps = Readonly<{
  board: BoardDto;
  currentUserId: string;
  currentUserName: string;
  memberIds: string[];
}>;

function clampCoordinate(value: number, max: number) {
  return Math.min(Math.max(Math.round(value), 0), max);
}

const CONNECTION_LABELS = {
  disconnected: "Не підключено",
  connecting: "Підключення…",
  connected: "Realtime активний",
  error: "Помилка Realtime",
} as const;

export function BoardPage({
  board,
  currentUserId,
  currentUserName,
  memberIds,
}: BoardPageProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const notesQuery = useQuery(notesQueryOptions(board.id));
  const createNote = useCreateNote();
  const connectionStatus = useRealtimeStore((state) => state.status);
  const selectedTool = useRealtimeStore((state) => state.selectedTool);
  const selectedColor = useRealtimeStore((state) => state.selectedColor);
  const { sendCursor, sendNoteDragging, sendNoteDragEnd } = useBoardRealtime({
    boardId: board.id,
    currentUserId,
    currentUserName,
    memberIds,
  });

  function createNoteAt(x: number, y: number) {
    createNote.mutate({
      boardId: board.id,
      authorId: currentUserId,
      text: "Новий стікер",
      x,
      y,
      color: selectedColor,
    });
  }

  function handleCanvasPointerDown(
    event: ReactPointerEvent<HTMLElement>,
  ) {
    if (
      selectedTool !== "note" ||
      createNote.isPending ||
      event.target !== event.currentTarget
    ) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    createNoteAt(
      clampCoordinate(event.clientX - bounds.left, BOARD_BOUNDS.maxX),
      clampCoordinate(event.clientY - bounds.top, BOARD_BOUNDS.maxY),
    );
  }

  function handleCanvasPointerMove(
    event: ReactPointerEvent<HTMLElement>,
  ) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = clampCoordinate(event.clientX - bounds.left, BOARD_BOUNDS.maxX);
    const y = clampCoordinate(event.clientY - bounds.top, BOARD_BOUNDS.maxY);
    sendCursor(x, y);
  }

  return (
    <main className="board-page">
      <header className="board-toolbar">
        <div>
          <Link className="back-link" href="/">
            ← До списку дошок
          </Link>
          <h1>{board.title}</h1>
        </div>
        <div className="board-toolbar__collaboration">
          <BoardTools />
          <PresenceBar />
          <span
            className={`realtime-status realtime-status--${connectionStatus}`}
          >
            {CONNECTION_LABELS[connectionStatus]}
          </span>
        </div>
      </header>

      <p className="board-page__message" aria-live="polite">
        {createNote.error?.message}
      </p>

      <div ref={viewportRef} className="board-viewport">
        <section
          className="board-canvas"
          aria-label={`Полотно ${board.title}`}
          data-tool={selectedTool}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
        >
          {notesQuery.data?.map((note) => (
            <StickyNote
              key={note.id}
              note={note}
              currentUserId={currentUserId}
              sendNoteDragging={sendNoteDragging}
              sendNoteDragEnd={sendNoteDragEnd}
            />
          ))}

          {notesQuery.isPending ? (
            <p className="board-canvas__status">Завантажуємо стікери…</p>
          ) : null}
          {notesQuery.isError ? (
            <div className="board-canvas__status">
              <p>{notesQuery.error.message}</p>
              <button type="button" onClick={() => notesQuery.refetch()}>
                Спробувати ще раз
              </button>
            </div>
          ) : null}
          {notesQuery.isSuccess && notesQuery.data.length === 0 ? (
            <p className="board-canvas__status">
              Дошка порожня. Створіть перший стікер.
            </p>
          ) : null}
          <RemoteCursors />
        </section>
      </div>
    </main>
  );
}
