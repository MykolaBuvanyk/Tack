import "server-only";

import { NextResponse } from "next/server";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const requestUrl = new URL(request.url);
  const forwardedProtocol = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const requestHost =
    request.headers.get("host") ??
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ??
    requestUrl.host;

  let originUrl: URL | null = null;

  try {
    originUrl = origin ? new URL(origin) : null;
  } catch {
    originUrl = null;
  }

  const requestProtocol = forwardedProtocol
    ? `${forwardedProtocol}:`
    : requestUrl.protocol;

  if (
    !originUrl ||
    originUrl.protocol !== requestProtocol ||
    originUrl.host !== requestHost
  ) {
    throw new ApiError(403, "invalid_origin", "Запит має інше походження.");
  }
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    throw new ApiError(
      415,
      "unsupported_media_type",
      "Очікується JSON-запит.",
    );
  }

  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "invalid_json", "Некоректний JSON-запит.");
  }
}

export function apiErrorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      {
        status: error.status,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  return NextResponse.json(
    {
      error: {
        code: "internal_error",
        message: "Не вдалося виконати запит.",
      },
    },
    {
      status: 500,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
