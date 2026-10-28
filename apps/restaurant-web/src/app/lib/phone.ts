import {
  z,
} from "zod";

import {
  isValidPhone,
} from "@onsetway/ui";

/*
 * ==========================================
 * PHONE RULE (after-test contract §B)
 * ==========================================
 *
 * Every phone is "+<country code><number>"
 * (7–15 digits); the server answers
 * 422 INVALID_PHONE otherwise.
 *
 * Accepted here:
 * - ""               no number / clear it
 * - "+962791234567"  international
 * - an old number nobody touched (no "+":
 *   PhoneField always adds one when typing) —
 *   the first edit saves it the new way
 */
export const PHONE_INVALID_KEY = "common:phone.invalid";

export function phoneSchema(maxLength = 30) {
  return z
    .string()
    .trim()
    .max(maxLength, PHONE_INVALID_KEY)
    .refine(
      (value) =>
        value === "" ||
        isValidPhone(value) ||
        !value.startsWith("+"),
      PHONE_INVALID_KEY,
    );
}
