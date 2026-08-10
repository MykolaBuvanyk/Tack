import "server-only";

import type { PostgrestError } from "@supabase/supabase-js";

import type { BoardDto } from "@/contracts/board.schema";
import { ApiError } from "@/server/core/api-error";
import { boardRecordSchema } from "@/server/modules/boards/boards.schema";
import { createSupabaseServerClient } from "@/server/supabase/server-client";

function throwDatabaseError(error: PostgrestError): never {
  switch (error.code) {
    case "42501":
      throw new ApiError(403, "forbidden", "Недостатньо прав для цієї дії.");
    case "P0002":
      throw new ApiError(404, "user_not_found", "Користувача не знайдено.");
    case "P0003":
      throw new ApiError(
        429,
        "rate_limited",
        "Забагато запитів. Спробуйте трохи пізніше.",
      );
    case "23505":
      throw new ApiError(409, "conflict", "Такий запис уже існує.");
    case "23514":
      throw new ApiError(400, "constraint_violation", "Некоректні дані.");
    default:
      throw new ApiError(500, "database_error", "Помилка бази даних.");
  }
}

export async function createBoardRecord(title: string): Promise<BoardDto> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_board", {
    board_title: title,
  });

  if (error) {
    throwDatabaseError(error);
  }

  return boardRecordSchema.parse(data);
}

export async function inviteBoardMemberRecord(
  boardId: string,
  email: string,
) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("invite_board_member", {
    target_board_id: boardId,
    target_email: email,
  });

  if (error) {
    throwDatabaseError(error);
  }
}

export async function getBoardRecord(
  boardId: string,
): Promise<BoardDto | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("boards")
    .select("id, owner_id, title, created_at")
    .eq("id", boardId)
    .maybeSingle();

  if (error) {
    throwDatabaseError(error);
  }

  return data ? boardRecordSchema.parse(data) : null;
}

export async function getBoardMemberIdsRecord(boardId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("board_members")
    .select("user_id")
    .eq("board_id", boardId);

  if (error) {
    throwDatabaseError(error);
  }

  return data.map((member) => member.user_id);
}
