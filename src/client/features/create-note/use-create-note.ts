"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createNote } from "@/client/entities/note/api/notes.api";
import { upsertNoteIfNewer } from "@/client/entities/note/model/note-cache";
import { noteKeys } from "@/client/entities/note/model/note.keys";
import type { CreateNoteInput, NoteDto } from "@/contracts/note.schema";

export function useCreateNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createNote,
    onMutate: async (input: CreateNoteInput) => {
      const queryKey = noteKeys.board(input.boardId);
      await queryClient.cancelQueries({ queryKey });

      const optimisticId = `optimistic-${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const optimisticNote: NoteDto = {
        id: optimisticId,
        boardId: input.boardId,
        authorId: input.authorId,
        text: input.text,
        x: input.x,
        y: input.y,
        color: input.color,
        version: 0,
        updatedAt: now,
        createdAt: now,
      };

      queryClient.setQueryData<NoteDto[]>(queryKey, (notes = []) => [
        ...notes,
        optimisticNote,
      ]);

      return { optimisticId, queryKey };
    },
    onError: (_error, _input, context) => {
      if (!context) {
        return;
      }

      queryClient.setQueryData<NoteDto[]>(context.queryKey, (notes = []) =>
        notes.filter((note) => note.id !== context.optimisticId),
      );
    },
    onSuccess: (created, _input, context) => {
      if (!context) {
        return;
      }

      queryClient.setQueryData<NoteDto[]>(context.queryKey, (notes = []) =>
        upsertNoteIfNewer(
          notes.filter((note) => note.id !== context.optimisticId),
          created,
        ),
      );
    },
  });
}
