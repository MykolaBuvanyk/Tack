import type { BoardDto } from "@/contracts/board.schema";
import { boardRowSchema } from "@/client/entities/board/model/board.schema";
import { createSupabaseBrowserClient } from "@/client/shared/api/supabase-browser";

export async function listBoards(): Promise<BoardDto[]> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("boards")
    .select("id, owner_id, title, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    throw new Error("Не вдалося завантажити дошки.");
  }

  return boardRowSchema.array().parse(data ?? []);
}
