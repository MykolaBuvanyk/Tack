"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { useCreateBoard } from "@/client/features/create-board/use-create-board";
import {
  createBoardSchema,
  type CreateBoardInput,
} from "@/contracts/board.schema";

type CreateBoardFormProps = Readonly<{
  userId: string;
}>;

export function CreateBoardForm({ userId }: CreateBoardFormProps) {
  const createBoard = useCreateBoard(userId);
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<CreateBoardInput>({
    resolver: zodResolver(createBoardSchema),
    defaultValues: { title: "" },
  });

  const onSubmit = handleSubmit((input) => {
    createBoard.mutate(input, { onSuccess: () => reset() });
  });

  return (
    <form className="create-board-form" onSubmit={onSubmit} noValidate>
      <label className="field">
        <span>Назва нової дошки</span>
        <input
          type="text"
          maxLength={120}
          aria-invalid={Boolean(errors.title)}
          {...register("title")}
        />
        {errors.title ? <small>{errors.title.message}</small> : null}
      </label>
      <button
        className="primary-button"
        type="submit"
        disabled={createBoard.isPending}
      >
        {createBoard.isPending ? "Створюємо…" : "Створити дошку"}
      </button>
      <p className="form-message" aria-live="polite">
        {createBoard.error?.message}
      </p>
    </form>
  );
}
