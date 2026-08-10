import { notFound } from "next/navigation";

import { BoardPage } from "@/client/modules/board-page/ui/board-page";
import { boardIdSchema } from "@/contracts/board.schema";
import { getCurrentUser } from "@/server/auth/require-user";
import {
  getBoard,
  getBoardMemberIds,
} from "@/server/modules/boards/boards.service";

type BoardRouteProps = Readonly<{
  params: Promise<{ boardId: string }>;
}>;

export default async function BoardRoute({ params }: BoardRouteProps) {
  const { boardId: rawBoardId } = await params;
  const parsedBoardId = boardIdSchema.safeParse(rawBoardId);

  if (!parsedBoardId.success) {
    notFound();
  }

  const [board, memberIds, user] = await Promise.all([
    getBoard(parsedBoardId.data),
    getBoardMemberIds(parsedBoardId.data),
    getCurrentUser(),
  ]);

  if (!board || !user) {
    notFound();
  }

  return (
    <BoardPage
      board={board}
      currentUserId={user.id}
      currentUserName={user.name}
      memberIds={memberIds}
    />
  );
}
