import { queryOptions } from "@tanstack/react-query";

import { listNotes } from "@/client/entities/note/api/notes.api";
import { noteKeys } from "@/client/entities/note/model/note.keys";

export function notesQueryOptions(boardId: string) {
  return queryOptions({
    queryKey: noteKeys.board(boardId),
    queryFn: () => listNotes(boardId),
  });
}
