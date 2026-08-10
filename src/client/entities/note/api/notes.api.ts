import { noteRowSchema } from "@/client/entities/note/model/note.schema";
import { createSupabaseBrowserClient } from "@/client/shared/api/supabase-browser";
import type {
  CreateNoteInput,
  EditNoteInput,
  MoveNoteInput,
  NoteDto,
} from "@/contracts/note.schema";

const NOTE_COLUMNS =
  "id, board_id, author_id, text, x, y, color, version, updated_at, created_at";

export class NoteVersionConflictError extends Error {
  constructor() {
    super("Стікер уже змінив інший учасник. Завантажено актуальну версію.");
    this.name = "NoteVersionConflictError";
  }
}

function databaseError(message: string) {
  return new Error(message);
}

export async function listNotes(boardId: string): Promise<NoteDto[]> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("notes")
    .select(NOTE_COLUMNS)
    .eq("board_id", boardId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(500);

  if (error) {
    throw databaseError("Не вдалося завантажити стікери.");
  }

  return noteRowSchema.array().parse(data ?? []);
}

export async function createNote(input: CreateNoteInput): Promise<NoteDto> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("notes")
    .insert({
      id: crypto.randomUUID(),
      board_id: input.boardId,
      author_id: input.authorId,
      text: input.text,
      x: input.x,
      y: input.y,
      color: input.color,
    })
    .select(NOTE_COLUMNS)
    .single();

  if (error) {
    throw databaseError("Не вдалося створити стікер.");
  }

  return noteRowSchema.parse(data);
}

type VersionedNoteMutation = Readonly<{
  boardId: string;
  noteId: string;
  expectedVersion: number;
}>;

async function updateVersionedNote(
  input: VersionedNoteMutation,
  values: Record<string, string | number>,
): Promise<NoteDto> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("notes")
    .update({ ...values, version: input.expectedVersion + 1 })
    .eq("id", input.noteId)
    .eq("board_id", input.boardId)
    .eq("version", input.expectedVersion)
    .select(NOTE_COLUMNS)
    .maybeSingle();

  if (error) {
    throw databaseError("Не вдалося оновити стікер.");
  }

  if (!data) {
    throw new NoteVersionConflictError();
  }

  return noteRowSchema.parse(data);
}

export function moveNote(
  input: VersionedNoteMutation & MoveNoteInput,
): Promise<NoteDto> {
  return updateVersionedNote(input, { x: input.x, y: input.y });
}

export function editNote(
  input: VersionedNoteMutation & EditNoteInput,
): Promise<NoteDto> {
  return updateVersionedNote(input, { text: input.text, color: input.color });
}

export async function deleteNote(input: VersionedNoteMutation): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.rpc("delete_note", {
    target_note_id: input.noteId,
    expected_note_version: input.expectedVersion,
  });

  if (error) {
    throw databaseError("Не вдалося видалити стікер.");
  }

  if (data !== true) {
    throw new NoteVersionConflictError();
  }
}
