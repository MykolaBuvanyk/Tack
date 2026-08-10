import { queryOptions } from "@tanstack/react-query";

import { listBoards } from "@/client/entities/board/api/boards.api";
import { boardKeys } from "@/client/entities/board/model/board.keys";

export function boardsQueryOptions(userId: string) {
  return queryOptions({
    queryKey: boardKeys.list(userId),
    queryFn: listBoards,
  });
}
