import {
  useCallback,
  useState,
} from "react";

import {
  toApiError,
} from "@onsetway/api-client";

/*
 * ==========================================
 * IDEMPOTENCY KEY
 * ==========================================
 *
 * Some writes need an `Idempotency-Key`
 * header (UUID), e.g. PATCH /security/users/:id
 * (App Access Contract v1.2 §3) and
 * POST /inventory/movements.
 *
 * Rules:
 * - one key per operation: made when the
 *   form opens, not on every click
 * - a retry after a network failure sends
 *   the SAME key (the server won't apply it
 *   twice)
 * - after success, or after the server gave
 *   a real answer (e.g. 409 / 422), the next
 *   attempt is a new operation → new key
 *
 * P3 §1: the server answers 409
 * IDEMPOTENCY_KEY_REUSED when the same key comes
 * back on the same path with a different body or
 * query. So a key held for a whole sheet must be
 * renewed after a real answer — otherwise the
 * user's corrected retry is refused. (Reusing it
 * after a 400 / 422 is allowed, a new key is
 * just as valid.)
 */
export const IDEMPOTENCY_HEADER =
  "Idempotency-Key";

export function createIdempotencyKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  /*
   * randomUUID only exists on secure
   * origins (https / localhost). On a plain
   * http LAN address build a v4 UUID from
   * getRandomValues.
   */
  const bytes =
    crypto.getRandomValues(
      new Uint8Array(16),
    );

  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex =
    Array.from(
      bytes,
      (byte) => byte.toString(16).padStart(2, "0"),
    ).join("");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

/*
 * Keep the key only when the request never
 * got a real answer (network / timeout).
 */
export function shouldKeepIdempotencyKey(
  error: unknown,
): boolean {
  return toApiError(error).kind === "network";
}

export function useIdempotencyKey() {
  const [
    key,
    setKey,
  ] =
    useState(
      createIdempotencyKey,
    );

  const renew =
    useCallback(
      () =>
        setKey(
          createIdempotencyKey(),
        ),
      [],
    );

  /*
   * Call from a catch: renews unless the
   * request never got an answer.
   */
  const renewAfter =
    useCallback(
      (error: unknown) => {
        if (!shouldKeepIdempotencyKey(error)) {
          setKey(createIdempotencyKey());
        }
      },
      [],
    );

  return {
    key,
    renew,
    renewAfter,
  };
}
