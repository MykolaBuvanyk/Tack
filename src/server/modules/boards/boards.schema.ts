import { z } from "zod";

import { boardDtoSchema } from "@/contracts/board.schema";

export const boardRecordSchema = z
  .object({
    id: z.uuid(),
    owner_id: z.uuid(),
    title: z.string(),
    created_at: z.string(),
  })
  .transform((board) =>
    boardDtoSchema.parse({
      id: board.id,
      ownerId: board.owner_id,
      title: board.title,
      createdAt: board.created_at,
    }),
  );
