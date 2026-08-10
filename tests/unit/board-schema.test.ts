import { describe, expect, it } from "vitest";

import {
  boardIdSchema,
  createBoardSchema,
  inviteBoardMemberSchema,
} from "@/contracts/board.schema";

describe("board contracts", () => {
  it("trims a valid board title", () => {
    expect(createBoardSchema.parse({ title: "  Product map  " })).toEqual({
      title: "Product map",
    });
  });

  it("rejects blank titles and invalid ids", () => {
    expect(createBoardSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(boardIdSchema.safeParse("not-a-uuid").success).toBe(false);
  });

  it("normalizes invite email", () => {
    expect(
      inviteBoardMemberSchema.parse({ email: "  TEAM@Example.COM " }),
    ).toEqual({ email: "team@example.com" });
  });
});
