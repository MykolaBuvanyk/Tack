"use client";

import { createBrowserClient } from "@supabase/ssr";

import { getClientEnv } from "@/config/env.client";

export function createSupabaseBrowserClient() {
  const env = getClientEnv();

  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
