import { NextResponse } from "next/server";

import { checkHealth } from "@/server/modules/health/health.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const health = await checkHealth();

    return NextResponse.json(health, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { status: "error", database: "unreachable" },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
