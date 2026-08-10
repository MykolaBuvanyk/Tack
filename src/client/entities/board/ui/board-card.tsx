import Link from "next/link";

import { InviteMemberForm } from "@/client/features/invite-member/invite-member-form";
import type { BoardDto } from "@/contracts/board.schema";

type BoardCardProps = Readonly<{
  board: BoardDto;
  currentUserId: string;
}>;

export function BoardCard({ board, currentUserId }: BoardCardProps) {
  const isOwner = board.ownerId === currentUserId;

  return (
    <article className="board-card">
      <div>
        <p className="board-card__role">{isOwner ? "Власник" : "Editor"}</p>
        <h2>{board.title}</h2>
      </div>
      <Link className="primary-link" href={`/boards/${board.id}`}>
        Відкрити дошку
      </Link>
      {isOwner ? <InviteMemberForm boardId={board.id} /> : null}
    </article>
  );
}
