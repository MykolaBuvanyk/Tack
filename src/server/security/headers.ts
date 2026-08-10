import "server-only";

import { getClientEnv } from "@/config/env.client";

function getRealtimeOrigin(apiUrl: string) {
  const realtimeUrl = new URL(apiUrl);
  realtimeUrl.protocol = realtimeUrl.protocol === "https:" ? "wss:" : "ws:";
  return realtimeUrl.origin;
}

export function createSecurityHeaders(nonce: string) {
  const { NEXT_PUBLIC_SUPABASE_URL } = getClientEnv();
  const isDevelopment = process.env.NODE_ENV === "development";
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' ${new URL(NEXT_PUBLIC_SUPABASE_URL).origin} ${getRealtimeOrigin(NEXT_PUBLIC_SUPABASE_URL)}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  return {
    contentSecurityPolicy: directives.join("; "),
    values: [
      ["X-Content-Type-Options", "nosniff"],
      ["X-Frame-Options", "DENY"],
      ["Referrer-Policy", "strict-origin-when-cross-origin"],
      [
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
      ],
    ] as const,
  };
}
