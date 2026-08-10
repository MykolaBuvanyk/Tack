import type { NextRequest } from "next/server";

import { updateSupabaseSession } from "@/server/supabase/proxy";
import { createSecurityHeaders } from "@/server/security/headers";

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const security = createSecurityHeaders(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(
    "Content-Security-Policy",
    security.contentSecurityPolicy,
  );

  const response = await updateSupabaseSession(request, requestHeaders);
  response.headers.set(
    "Content-Security-Policy",
    security.contentSecurityPolicy,
  );

  for (const [name, value] of security.values) {
    response.headers.set(name, value);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
