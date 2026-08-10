import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { boardKeys } from "@/client/entities/board/model/board.keys";
import { getApiErrorMessage } from "@/client/shared/api/api-error";
import {
  boardDtoSchema,
  type BoardDto,
  type CreateBoardInput,
} from "@/contracts/board.schema";

const createBoardResponseSchema = z.object({
  data: boardDtoSchema,
});

async function createBoardRequest(input: CreateBoardInput): Promise<BoardDto> {
  const response = await fetch("/api/boards", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не вдалося створити дошку."),
    );
  }

  return createBoardResponseSchema.parse(await response.json()).data;
}

export function useCreateBoard(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createBoardRequest,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: boardKeys.list(userId) });
    },
  });
}
