"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { editNote } from "@/client/entities/note/api/notes.api";
import { replaceNoteIfCurrent } from "@/client/entities/note/model/note-cache";
import { noteKeys } from "@/client/entities/note/model/note.keys";
import type { EditNoteInput, NoteDto } from "@/contracts/note.schema";

type EditNoteVariables = EditNoteInput &
  Readonly<{
    boardId: string;
    noteId: string;
    expectedVersion: number;
  }>;

export function useEditNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: EditNoteVariables) => editNote(input),
    onMutate: async (input) => {
      const queryKey = noteKeys.board(input.boardId);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<NoteDto[]>(queryKey, (notes = []) =>
        notes.map((note) =>
          note.id === input.noteId
            ? {
                ...note,
                text: input.text,
                color: input.color,
                version: input.expectedVersion + 1,
              }
            : note,
        ),
      );
      return { queryKey };
    },
    onError: (_error, _input, context) => {
      if (context) {
        void queryClient.invalidateQueries({ queryKey: context.queryKey });
      }
    },
    onSuccess: (updated, _input, context) => {
      if (context) {
        queryClient.setQueryData<NoteDto[]>(context.queryKey, (notes) =>
          replaceNoteIfCurrent(notes, updated),
        );
      }
    },
  });
}
