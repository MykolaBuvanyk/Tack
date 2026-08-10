import { z } from "zod";

export const boardIdSchema = z.uuid("Некоректний ідентифікатор дошки");

export const boardTitleSchema = z
  .string()
  .trim()
  .min(1, "Введіть назву дошки")
  .max(120, "Назва не може перевищувати 120 символів");

export const createBoardSchema = z.object({
  title: boardTitleSchema,
});

export const inviteBoardMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Введіть коректну email-адресу")),
});

export const boardDtoSchema = z.object({
  id: boardIdSchema,
  ownerId: z.uuid(),
  title: boardTitleSchema,
  createdAt: z.iso.datetime({ offset: true }),
});

export type BoardDto = z.infer<typeof boardDtoSchema>;
export type CreateBoardInput = z.infer<typeof createBoardSchema>;
export type InviteBoardMemberInput = z.infer<typeof inviteBoardMemberSchema>;
