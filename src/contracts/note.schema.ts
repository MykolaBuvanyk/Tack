import { z } from "zod";

import {
  BOARD_BOUNDS,
  NOTE_COLORS,
  NOTE_TEXT_MAX_LENGTH,
} from "@/config/constants";
import { boardIdSchema } from "@/contracts/board.schema";

export const noteIdSchema = z.uuid("Некоректний ідентифікатор стікера");

export const noteTextSchema = z
  .string()
  .max(
    NOTE_TEXT_MAX_LENGTH,
    `Текст не може перевищувати ${NOTE_TEXT_MAX_LENGTH} символів`,
  );

export const noteColorSchema = z.enum(NOTE_COLORS);

export const noteXSchema = z
  .number()
  .int()
  .min(BOARD_BOUNDS.minX)
  .max(BOARD_BOUNDS.maxX);

export const noteYSchema = z
  .number()
  .int()
  .min(BOARD_BOUNDS.minY)
  .max(BOARD_BOUNDS.maxY);

export const noteDtoSchema = z.object({
  id: noteIdSchema,
  boardId: boardIdSchema,
  authorId: z.uuid(),
  text: noteTextSchema,
  x: noteXSchema,
  y: noteYSchema,
  color: noteColorSchema,
  version: z.number().int().nonnegative(),
  updatedAt: z.iso.datetime({ offset: true }),
  createdAt: z.iso.datetime({ offset: true }),
});

export const createNoteSchema = z.object({
  boardId: boardIdSchema,
  authorId: z.uuid(),
  text: noteTextSchema,
  x: noteXSchema,
  y: noteYSchema,
  color: noteColorSchema,
});

export const editNoteSchema = z.object({
  text: noteTextSchema,
  color: noteColorSchema,
});

export const moveNoteSchema = z.object({
  x: noteXSchema,
  y: noteYSchema,
});

export type NoteDto = z.infer<typeof noteDtoSchema>;
export type NoteColor = z.infer<typeof noteColorSchema>;
export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type EditNoteInput = z.infer<typeof editNoteSchema>;
export type MoveNoteInput = z.infer<typeof moveNoteSchema>;
