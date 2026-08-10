"use client";

import { useQuery } from "@tanstack/react-query";

import { boardsQueryOptions } from "@/client/entities/board/model/board.queries";
import { BoardCard } from "@/client/entities/board/ui/board-card";
import { CreateBoardForm } from "@/client/features/create-board/create-board-form";

type BoardsPageProps = Readonly<{
  currentUserId: string;
}>;

export function BoardsPage({ currentUserId }: BoardsPageProps) {
  const boards = useQuery(boardsQueryOptions(currentUserId));

  return (
    <main className="dashboard">
      <div className="dashboard__heading">
        <div>
          <p className="home__eyebrow">Робочий простір</p>
          <h1>Ваші дошки</h1>
        </div>
        <CreateBoardForm userId={currentUserId} />
      </div>

      {boards.isPending ? <p>Завантаження дошок…</p> : null}
      {boards.isError ? (
        <p className="form-message">Не вдалося завантажити дошки.</p>
      ) : null}
      {boards.data?.length === 0 ? (
        <section className="dashboard__empty">
          <h2>Дощок поки немає</h2>
          <p>Створіть першу дошку за допомогою форми вище.</p>
        </section>
      ) : null}
      {boards.data?.length ? (
        <section className="board-grid" aria-label="Список дошок">
          {boards.data.map((board) => (
            <BoardCard
              key={board.id}
              board={board}
              currentUserId={currentUserId}
            />
          ))}
        </section>
      ) : null}
    </main>
  );
}
