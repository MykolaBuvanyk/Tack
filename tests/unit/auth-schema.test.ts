import { describe, expect, it } from "vitest";

import { loginSchema, registerSchema } from "@/contracts/auth.schema";

describe("auth schemas", () => {
  it("normalizes login email", () => {
    const result = loginSchema.parse({
      email: "  USER@Example.COM ",
      password: "secret",
    });

    expect(result.email).toBe("user@example.com");
  });

  it("rejects mismatched registration passwords", () => {
    const result = registerSchema.safeParse({
      name: "Ada",
      email: "ada@example.com",
      password: "password-1",
      confirmPassword: "password-2",
    });

    expect(result.success).toBe(false);
  });

  it("accepts valid registration input", () => {
    const result = registerSchema.safeParse({
      name: " Ada ",
      email: "ada@example.com",
      password: "password-1",
      confirmPassword: "password-1",
    });

    expect(result.success).toBe(true);
  });
});
