"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { deleteNote } from "@/client/entities/note/api/notes.api";
import { noteKeys } from "@/client/entities/note/model/note.keys";
import type { NoteDto } from "@/contracts/note.schema";

type DeleteNoteVariables = Readonly<{
  boardId: string;
  noteId: string;
  expectedVersion: number;
}>;

export function useDeleteNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: DeleteNoteVariables) => deleteNote(input),
    onMutate: async (input) => {
      const queryKey = noteKeys.board(input.boardId);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<NoteDto[]>(queryKey, (notes = []) =>
        notes.filter((note) => note.id !== input.noteId),
      );
      return { queryKey };
    },
    onError: (_error, _input, context) => {
      if (context) {
        void queryClient.invalidateQueries({ queryKey: context.queryKey });
      }
    },
  });
}
