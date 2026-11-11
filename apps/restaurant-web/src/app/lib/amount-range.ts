import {
  toUnits,
} from "./money";

/*
 * ==========================================
 * AMOUNT RANGE (P2)
 * ==========================================
 *
 * The server keeps amounts as numeric(16,4):
 * one amount may be at most
 * 999,999,999,999.9999, and a journal entry's
 * total at most 99,999,999,999,999.9999.
 * Anything bigger is 422 AMOUNT_OUT_OF_RANGE
 * ({ max }) — the forms stop it first.
 */
export const MAX_AMOUNT = "999999999999.9999";

export const MAX_ENTRY_TOTAL = "99999999999999.9999";

const MAX_UNITS = toUnits(MAX_AMOUNT) as bigint;

const MAX_TOTAL_UNITS = toUnits(MAX_ENTRY_TOTAL) as bigint;

/*
 * The `max` attribute for amount inputs.
 */
export const MAX_AMOUNT_NUMBER = 999_999_999_999.9999;

/*
 * True when the value isn't a readable amount
 * (another check says so) or is within the
 * limit; false only when it is too big.
 */
export function amountInRange(value: string | number | null | undefined): boolean {
  if (value === null || value === undefined || value === "") return true;

  const units = toUnits(typeof value === "number" ? String(value) : value.trim().replace(",", "."));

  if (units === null) return true;

  return (units < 0n ? -units : units) <= MAX_UNITS;
}

export function entryTotalInRange(units: bigint): boolean {
  return (units < 0n ? -units : units) <= MAX_TOTAL_UNITS;
}
