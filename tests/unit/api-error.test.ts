import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ApiError, assertSameOrigin } from "@/server/core/api-error";

describe("assertSameOrigin", () => {
  it("uses the public Host header when Next.js normalizes the request URL", () => {
    const request = new Request("http://localhost:3100/api/boards", {
      headers: {
        host: "127.0.0.1:3100",
        origin: "http://127.0.0.1:3100",
      },
    });

    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it("honors the forwarded protocol behind a trusted reverse proxy", () => {
    const request = new Request("http://app.example.test/api/boards", {
      headers: {
        host: "app.example.test",
        origin: "https://app.example.test",
        "x-forwarded-proto": "https",
      },
    });

    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it.each([
    { origin: null, label: "missing" },
    { origin: "null", label: "opaque" },
    { origin: "https://evil.example", label: "cross-site" },
  ])("rejects a $label origin", ({ origin }) => {
    const headers = new Headers({ host: "app.example.test" });

    if (origin) {
      headers.set("origin", origin);
    }

    const request = new Request("https://app.example.test/api/boards", {
      headers,
    });

    expect(() => assertSameOrigin(request)).toThrowError(ApiError);
  });
});
