/*
 * ==========================================
 * MENU PRICES
 * ==========================================
 *
 * Prices arrive as strings with 4 decimals
 * ("3.5000"). The cart adds them as whole
 * ten-thousandths (BigInt), never as floats,
 * like the server does.
 *
 * On the menu a price reads the way menus
 * print it: "3", "1.75", "2.50" — Latin
 * digits in every language (what guests in
 * the region expect on a price).
 */
export const MONEY_SCALE = 10_000n;

const MONEY = /^-?\d+([.,]\d{1,4})?$/;

export function toUnits(value: string | number | null | undefined): bigint | null {
  if (value === null || value === undefined) {
    return null;
  }

  const text = String(value).trim().replace(",", ".");

  if (!MONEY.test(text)) {
    return null;
  }

  const negative = text.startsWith("-");
  const [whole, fraction = ""] = text.replace("-", "").split(".");
  const units = BigInt(whole) * MONEY_SCALE + BigInt(fraction.padEnd(4, "0"));

  return negative ? -units : units;
}

export function unitsToNumber(units: bigint): number {
  return Number(units) / Number(MONEY_SCALE);
}

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(language: string, currency: string, decimals: number): Intl.NumberFormat {
  const key = `${language}|${currency}|${decimals}`;
  let found = formatters.get(key);

  if (!found) {
    try {
      found = new Intl.NumberFormat(language, {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
        numberingSystem: "latn",
      });
    } catch {
      found = new Intl.NumberFormat("en", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    }

    formatters.set(key, found);
  }

  return found;
}

/*
 * Whole amounts without decimals, the rest
 * with two (a menu never shows "1.750").
 */
export function formatMenuPrice(value: string | bigint | null | undefined, currency: string, language: string): string {
  const units = typeof value === "bigint" ? value : toUnits(value);

  if (units === null) {
    return "";
  }

  const decimals = units % MONEY_SCALE === 0n ? 0 : 2;

  return formatter(language, currency, decimals).format(unitsToNumber(units));
}

/*
 * "+0.50" for an add-on; nothing for a free one.
 */
export function formatPriceDelta(units: bigint, currency: string, language: string): string {
  if (units === 0n) {
    return "";
  }

  const text = formatMenuPrice(units < 0n ? -units : units, currency, language);

  return `${units < 0n ? "−" : "+"}${text}`;
}
