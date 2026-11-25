/*
 * An Idempotency-Key for the printer requests.
 * crypto.randomUUID needs a secure context
 * (https); the restaurant LAN runs on plain
 * http, so the key is built from random bytes
 * (available everywhere) in UUID v4 form.
 */
export const IDEMPOTENCY_HEADER = "Idempotency-Key";

export function idempotencyKey(): string {
  const bytes = new Uint8Array(16);

  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;

  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
