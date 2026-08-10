import { z } from "zod";

import { noteDtoSchema } from "@/contracts/note.schema";

export const noteRowSchema = z
  .object({
    id: z.uuid(),
    board_id: z.uuid(),
    author_id: z.uuid(),
    text: z.string(),
    x: z.number().int(),
    y: z.number().int(),
    color: z.string(),
    version: z.number().int(),
    updated_at: z.string(),
    created_at: z.string(),
  })
  .transform((row) =>
    noteDtoSchema.parse({
      id: row.id,
      boardId: row.board_id,
      authorId: row.author_id,
      text: row.text,
      x: row.x,
      y: row.y,
      color: row.color,
      version: row.version,
      updatedAt: row.updated_at,
      createdAt: row.created_at,
    }),
  );

export const noteRealtimeMarkerSchema = z.object({
  id: z.uuid(),
  board_id: z.uuid(),
  deleted_at: z.string().nullable(),
});
