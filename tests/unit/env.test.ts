import { describe, expect, it } from "vitest";

import { clientEnvSchema } from "@/config/env.client";

describe("client environment", () => {
  it("accepts a valid local Supabase configuration", () => {
    const result = clientEnvSchema.safeParse({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-anon-key",
    });

    expect(result.success).toBe(true);
  });

  it("rejects an invalid Supabase URL", () => {
    const result = clientEnvSchema.safeParse({
      NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-anon-key",
    });

    expect(result.success).toBe(false);
  });
});
