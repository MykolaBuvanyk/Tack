import { z } from "zod";

import { BOARD_BOUNDS } from "@/config/constants";
import { noteIdSchema } from "@/contracts/note.schema";

const realtimeColorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, "Некоректний колір учасника");

export const presencePayloadSchema = z.object({
  name: z.string().trim().min(1).max(80),
  color: realtimeColorSchema,
});

export const presenceMemberSchema = presencePayloadSchema.extend({
  userId: z.uuid(),
});

export const cursorPayloadSchema = z.object({
  x: z.number().finite().min(BOARD_BOUNDS.minX).max(BOARD_BOUNDS.maxX),
  y: z.number().finite().min(BOARD_BOUNDS.minY).max(BOARD_BOUNDS.maxY),
});

export const cursorBroadcastSchema = cursorPayloadSchema.extend({
  userId: z.uuid(),
});

export const noteDraggingPayloadSchema = z.object({
  noteId: noteIdSchema,
  x: z.number().finite().min(BOARD_BOUNDS.minX).max(BOARD_BOUNDS.maxX),
  y: z.number().finite().min(BOARD_BOUNDS.minY).max(BOARD_BOUNDS.maxY),
});

export const noteDraggingBroadcastSchema = noteDraggingPayloadSchema.extend({
  byUserId: z.uuid(),
});

export const noteDragEndPayloadSchema = noteDraggingPayloadSchema.pick({
  noteId: true,
});

export const noteDragEndBroadcastSchema = noteDraggingBroadcastSchema.pick({
  noteId: true,
  byUserId: true,
});

export type PresenceMember = z.infer<typeof presenceMemberSchema>;
export type CursorPayload = z.infer<typeof cursorPayloadSchema>;
export type RemoteCursor = z.infer<typeof cursorBroadcastSchema>;
export type NoteDraggingPayload = z.infer<typeof noteDraggingPayloadSchema>;
export type NoteDraggingBroadcast = z.infer<
  typeof noteDraggingBroadcastSchema
>;
export type NoteDragEndBroadcast = z.infer<typeof noteDragEndBroadcastSchema>;
