import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  createIdempotencyKey,
  shouldKeepIdempotencyKey,
} from "./idempotency";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("createIdempotencyKey", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns a UUID v4, different every time", () => {
    const first = createIdempotencyKey();

    expect(first).toMatch(UUID_V4);
    expect(createIdempotencyKey()).not.toBe(first);
  });

  it("still works where crypto.randomUUID is missing (plain http)", () => {
    const real = globalThis.crypto;

    vi.stubGlobal("crypto", {
      getRandomValues: (array: Uint8Array<ArrayBuffer>) => real.getRandomValues(array),
    });

    try {
      expect(createIdempotencyKey()).toMatch(UUID_V4);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("shouldKeepIdempotencyKey", () => {
  it("keeps the key only after a network failure", () => {
    expect(
      shouldKeepIdempotencyKey({ isAxiosError: true, message: "Network Error", request: {} }),
    ).toBe(true);

    expect(
      shouldKeepIdempotencyKey({
        isAxiosError: true,
        response: { status: 409, data: { code: "SEC_USER_PHONE_EXISTS" } },
      }),
    ).toBe(false);
  });

  it("renews after IDEMPOTENCY_KEY_REUSED and after a 422 (P3 §1)", () => {
    expect(
      shouldKeepIdempotencyKey({
        isAxiosError: true,
        response: { status: 409, data: { code: "IDEMPOTENCY_KEY_REUSED" } },
      }),
    ).toBe(false);

    expect(
      shouldKeepIdempotencyKey({
        isAxiosError: true,
        response: { status: 422, data: { code: "VALIDATION_ERROR" } },
      }),
    ).toBe(false);
  });
});
