import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";

import {
  boardIdSchema,
  createBoardSchema,
  inviteBoardMemberSchema,
} from "@/contracts/board.schema";
import {
  apiErrorResponse,
  assertSameOrigin,
  parseJsonBody,
} from "@/server/core/api-error";
import {
  createBoard,
  inviteBoardMember,
} from "@/server/modules/boards/boards.service";

function validationErrorResponse(error: z.ZodError) {
  return NextResponse.json(
    {
      error: {
        code: "validation_error",
        message: error.issues[0]?.message ?? "Некоректні дані.",
      },
    },
    {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function createBoardController(request: Request) {
  try {
    assertSameOrigin(request);
    const input = createBoardSchema.safeParse(await parseJsonBody(request));

    if (!input.success) {
      return validationErrorResponse(input.error);
    }

    const board = await createBoard(input.data);

    return NextResponse.json(
      { data: board },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function inviteBoardMemberController(
  request: Request,
  rawBoardId: string,
) {
  try {
    assertSameOrigin(request);
    const boardId = boardIdSchema.safeParse(rawBoardId);
    const input = inviteBoardMemberSchema.safeParse(
      await parseJsonBody(request),
    );

    if (!boardId.success) {
      return validationErrorResponse(boardId.error);
    }

    if (!input.success) {
      return validationErrorResponse(input.error);
    }

    await inviteBoardMember(boardId.data, input.data);

    return new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
