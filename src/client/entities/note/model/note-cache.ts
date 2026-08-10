import type { NoteDto } from "@/contracts/note.schema";

export function replaceNoteIfCurrent(
  notes: NoteDto[] | undefined,
  replacement: NoteDto,
): NoteDto[] {
  if (!notes) {
    return [replacement];
  }

  return notes.map((note) => {
    if (note.id !== replacement.id || note.version > replacement.version) {
      return note;
    }

    return replacement;
  });
}

export function upsertNoteIfNewer(
  notes: NoteDto[] | undefined,
  incoming: NoteDto,
): NoteDto[] {
  if (!notes) {
    return [incoming];
  }

  const existing = notes.find((note) => note.id === incoming.id);

  if (!existing) {
    return [...notes, incoming];
  }

  return replaceNoteIfCurrent(notes, incoming);
}

export function removeNote(
  notes: NoteDto[] | undefined,
  noteId: string,
): NoteDto[] | undefined {
  if (!notes?.some((note) => note.id === noteId)) {
    return notes;
  }

  return notes.filter((note) => note.id !== noteId);
}
