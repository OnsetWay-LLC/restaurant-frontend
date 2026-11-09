/*
 * ==========================================
 * POS MONEY (contract §13)
 * ==========================================
 *
 * Amounts arrive as strings ("12.5000").
 * We keep them as whole thousandths (BigInt)
 * — 3 decimals, like the dinar — and never
 * add floats. These helpers only display:
 * tax, discounts and totals come from the
 * server as they are.
 */
export const MILLI = 1000n;

/*
 * The match margin: 0.010.
 */
export const TOLERANCE = 10n;

const AMOUNT = /^-?\d+(\.\d+)?$/;

/*
 * Arabic-Indic and Persian digits typed on a
 * keypad → Latin.
 */
export function latinDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, ".");
}

/*
 * "12.5000" → 12500n. More than 3 decimals
 * round half up (the 4th decimal only).
 */
export function toMilli(value: string | number | null | undefined): bigint | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const text = latinDigits(String(value).trim());

  if (!AMOUNT.test(text)) {
    return null;
  }

  const negative = text.startsWith("-");
  const [whole, fraction = ""] = text.replace("-", "").split(".");
  const kept = BigInt(whole) * MILLI + BigInt((fraction.slice(0, 3) || "0").padEnd(3, "0"));
  const roundUp = Number(fraction[3] ?? "0") >= 5 ? 1n : 0n;
  const units = kept + roundUp;

  return negative ? -units : units;
}

/*
 * 12500n → "12.500".
 */
export function milliToString(units: bigint): string {
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const whole = abs / MILLI;
  const fraction = (abs % MILLI).toString().padStart(3, "0");

  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

/*
 * What the server accepts: a number with at
 * most 3 decimals.
 */
export function milliToNumber(units: bigint): number {
  return Number(milliToString(units));
}

const formatters = new Map<string, Intl.NumberFormat>();

function formatterFor(language: string, currency: string): Intl.NumberFormat {
  const key = `${language}|${currency}`;
  let found = formatters.get(key);

  if (!found) {
    try {
      found = new Intl.NumberFormat(language, {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
        numberingSystem: "latn",
      });
    } catch {
      found = new Intl.NumberFormat("en", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    }

    formatters.set(key, found);
  }

  return found;
}

/*
 * "12.5000" → "JOD 12.500" (Latin digits, 3
 * decimals in every language). Unknown → "—".
 */
export function formatMoney(value: string | bigint | null | undefined, currency: string, language: string): string {
  const units = typeof value === "bigint" ? value : toMilli(value);

  if (units === null) {
    return "—";
  }

  return formatterFor(language, currency || "JOD").format(milliToNumber(units));
}

/*
 * A typed amount → thousandths, or null when
 * it isn't a positive amount with at most 3
 * decimals.
 */
export function parseAmount(input: string): bigint | null {
  const text = latinDigits(input.trim());

  if (!/^\d+(\.\d{1,3})?$/.test(text)) {
    return null;
  }

  return toMilli(text);
}

/*
 * What's left to pay: due − paid (§13).
 */
export function remaining(due: string | null | undefined, paid: string | null | undefined): bigint | null {
  const dueUnits = toMilli(due);

  if (dueUnits === null) {
    return null;
  }

  return dueUnits - (toMilli(paid) ?? 0n);
}

/*
 * Within ±0.010 of zero = fully paid.
 */
export function isSettled(left: bigint | null): boolean {
  return left !== null && (left < 0n ? -left : left) <= TOLERANCE;
}

/*
 * Change to show before paying cash. The
 * server's change_given is what counts.
 */
export function changeFor(tendered: bigint | null, left: bigint | null): bigint {
  if (tendered === null || left === null || left <= 0n) {
    return 0n;
  }

  return tendered > left ? tendered - left : 0n;
}

/*
 * Quantities ("2.000") → "2"; "1.500" → "1.5".
 */
export function formatQuantity(value: string | number | null | undefined): string {
  const units = toMilli(value ?? null);

  if (units === null) {
    return "";
  }

  return milliToString(units).replace(/\.?0+$/, "");
}

/*
 * Bills and coins counted → total.
 */
export function denominationsTotal(rows: readonly { denomination: string; count: string }[]): bigint {
  return rows.reduce((sum, row) => {
    const value = toMilli(row.denomination);
    const count = Number(latinDigits(row.count));

    if (value === null || !Number.isInteger(count) || count < 0) {
      return sum;
    }

    return sum + value * BigInt(count);
  }, 0n);
}
