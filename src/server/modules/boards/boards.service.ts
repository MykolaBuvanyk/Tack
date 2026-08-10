import "server-only";

import type {
  BoardDto,
  CreateBoardInput,
  InviteBoardMemberInput,
} from "@/contracts/board.schema";
import { getCurrentUser } from "@/server/auth/require-user";
import { ApiError } from "@/server/core/api-error";
import {
  createBoardRecord,
  getBoardMemberIdsRecord,
  getBoardRecord,
  inviteBoardMemberRecord,
} from "@/server/modules/boards/boards.repository";

async function requireApiUser() {
  const user = await getCurrentUser();

  if (!user) {
    throw new ApiError(401, "unauthorized", "Потрібна авторизація.");
  }

  return user;
}

export async function createBoard(
  input: CreateBoardInput,
): Promise<BoardDto> {
  await requireApiUser();
  return createBoardRecord(input.title);
}

export async function inviteBoardMember(
  boardId: string,
  input: InviteBoardMemberInput,
) {
  await requireApiUser();
  await inviteBoardMemberRecord(boardId, input.email);
}

export async function getBoard(boardId: string): Promise<BoardDto | null> {
  await requireApiUser();
  return getBoardRecord(boardId);
}

export async function getBoardMemberIds(boardId: string) {
  await requireApiUser();
  return getBoardMemberIdsRecord(boardId);
}
