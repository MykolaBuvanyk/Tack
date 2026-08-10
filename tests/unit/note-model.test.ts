import { describe, expect, it } from "vitest";

import {
  removeNote,
  replaceNoteIfCurrent,
  upsertNoteIfNewer,
} from "@/client/entities/note/model/note-cache";
import {
  createNoteSchema,
  editNoteSchema,
  type NoteDto,
} from "@/contracts/note.schema";

const NOTE: NoteDto = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  boardId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  authorId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  text: "Поточний текст",
  x: 20,
  y: 30,
  color: "yellow",
  version: 3,
  updatedAt: "2026-08-10T10:00:00.000Z",
  createdAt: "2026-08-10T09:00:00.000Z",
};

describe("note contracts", () => {
  it("accepts the canvas boundaries and rejects coordinates outside them", () => {
    expect(
      createNoteSchema.safeParse({
        boardId: NOTE.boardId,
        authorId: NOTE.authorId,
        text: "",
        x: 0,
        y: 10_000,
        color: "purple",
      }).success,
    ).toBe(true);

    expect(
      createNoteSchema.safeParse({
        boardId: NOTE.boardId,
        authorId: NOTE.authorId,
        text: "",
        x: -1,
        y: 10_001,
        color: "purple",
      }).success,
    ).toBe(false);
  });

  it("validates editable content and note colors", () => {
    expect(editNoteSchema.safeParse({ text: "ok", color: "blue" }).success).toBe(
      true,
    );
    expect(
      editNoteSchema.safeParse({ text: "x".repeat(501), color: "orange" })
        .success,
    ).toBe(false);
  });
});

describe("note LWW cache reducer", () => {
  it("does not let an older response overwrite a newer version", () => {
    const newer = { ...NOTE, text: "Новіший текст", version: 4 };
    const stale = { ...NOTE, text: "Старий текст", version: 3 };

    expect(replaceNoteIfCurrent([newer], stale)).toEqual([newer]);
  });

  it("accepts the committed version when it is current", () => {
    const committed = { ...NOTE, text: "Збережений текст", version: 4 };

    expect(replaceNoteIfCurrent([NOTE], committed)).toEqual([committed]);
  });

  it("merges inserts and deletes without touching unrelated notes", () => {
    const inserted = {
      ...NOTE,
      id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    };

    expect(upsertNoteIfNewer([NOTE], inserted)).toEqual([NOTE, inserted]);
    expect(removeNote([NOTE, inserted], inserted.id)).toEqual([NOTE]);
    expect(removeNote([NOTE], inserted.id)).toEqual([NOTE]);
  });
});
