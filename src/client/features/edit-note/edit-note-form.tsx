"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { useEditNote } from "@/client/features/edit-note/use-edit-note";
import { NOTE_COLORS, NOTE_TEXT_MAX_LENGTH } from "@/config/constants";
import {
  editNoteSchema,
  type EditNoteInput,
  type NoteDto,
} from "@/contracts/note.schema";

const COLOR_LABELS = {
  yellow: "Жовтий",
  pink: "Рожевий",
  blue: "Синій",
  green: "Зелений",
  purple: "Фіолетовий",
} as const;

type EditNoteFormProps = Readonly<{
  note: NoteDto;
  onClose: () => void;
}>;

export function EditNoteForm({ note, onClose }: EditNoteFormProps) {
  const editNote = useEditNote();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<EditNoteInput>({
    resolver: zodResolver(editNoteSchema),
    defaultValues: { text: note.text, color: note.color },
  });

  const onSubmit = handleSubmit((input) => {
    setFormError(null);
    editNote.mutate(
      {
        ...input,
        boardId: note.boardId,
        noteId: note.id,
        expectedVersion: note.version,
      },
      {
        onError: (error) => setFormError(error.message),
        onSuccess: onClose,
      },
    );
  });

  return (
    <form className="note-form" onSubmit={onSubmit} noValidate>
      <label>
        <span className="sr-only">Текст стікера</span>
        <textarea
          autoFocus
          maxLength={NOTE_TEXT_MAX_LENGTH}
          aria-invalid={Boolean(errors.text)}
          {...register("text")}
        />
      </label>
      <label className="note-form__color">
        <span>Колір</span>
        <select {...register("color")}> 
          {NOTE_COLORS.map((color) => (
            <option key={color} value={color}>
              {COLOR_LABELS[color]}
            </option>
          ))}
        </select>
      </label>
      <p className="note-form__error" aria-live="polite">
        {errors.text?.message ?? formError}
      </p>
      <div className="note-form__actions">
        <button type="button" onClick={onClose}>
          Скасувати
        </button>
        <button type="submit" disabled={editNote.isPending}>
          {editNote.isPending ? "Зберігаємо…" : "Зберегти"}
        </button>
      </div>
    </form>
  );
}
