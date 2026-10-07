import {
  useCallback,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  useBranchContext,
} from "../branch/branch-context";

/*
 * ==========================================
 * MONEY
 * ==========================================
 *
 * Amounts arrive as strings with 4 decimals
 * ("500.0000"). We show them with the
 * restaurant currency's decimals (JOD → 3,
 * USD → 2) and never add them up as floats:
 * sums go through whole ten-thousandths
 * (BigInt), exactly like the server.
 */
export const MONEY_SCALE = 10_000n;

const MONEY_INPUT = /^-?\d+([.,]\d{1,4})?$/;

/*
 * "12.5" → 125000n. Not a number with at most
 * 4 decimals → null.
 */
export function toUnits(value: string | number | null | undefined): bigint | null {
  if (value === null || value === undefined) {
    return null;
  }

  const text = String(value).trim().replace(",", ".");

  if (!MONEY_INPUT.test(text)) {
    return null;
  }

  const negative = text.startsWith("-");
  const [whole, fraction = ""] = text.replace("-", "").split(".");
  const units = BigInt(whole) * MONEY_SCALE + BigInt(fraction.padEnd(4, "0"));

  return negative ? -units : units;
}

/*
 * 125000n → "12.5000"
 */
export function fromUnits(units: bigint): string {
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const whole = abs / MONEY_SCALE;
  const fraction = String(abs % MONEY_SCALE).padStart(4, "0");

  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

export function sumUnits(values: readonly (string | number | null | undefined)[]): bigint {
  return values.reduce<bigint>((total, value) => total + (toUnits(value) ?? 0n), 0n);
}

/*
 * Decimals the currency is shown with
 * (JOD 3, USD 2, JPY 0). Unknown → 2.
 */
export function currencyDecimals(currencyCode: string | null | undefined): number {
  if (!currencyCode) {
    return 2;
  }

  try {
    return (
      new Intl.NumberFormat("en", { style: "currency", currency: currencyCode }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

/*
 * "1234.5000" → "1,234.500" (JOD, English).
 * The string is formatted as text, so no
 * float rounding sneaks in.
 */
export function formatMoney(
  value: string | number | null | undefined,
  locale: string,
  decimals = 2,
  { signed = false }: { signed?: boolean } = {},
): string {
  const units = toUnits(value);

  if (units === null) {
    return "—";
  }

  /*
   * Round half away from zero to `decimals`.
   */
  const step = 10n ** BigInt(4 - Math.min(decimals, 4));
  const abs = units < 0n ? -units : units;
  const rounded = ((abs + step / 2n) / step) * step;
  const text = fromUnits(units < 0n ? -rounded : rounded);

  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(text as unknown as number);
}

/*
 * The restaurant's currency: the head
 * office's, else the first branch's.
 */
export function useMoney() {
  const { i18n } = useTranslation();

  const { branches } = useBranchContext();

  const currency =
    branches.find((branch) => branch.isHeadOffice)?.currencyCode ?? branches[0]?.currencyCode ?? null;

  const decimals = currencyDecimals(currency);

  const locale = i18n.resolvedLanguage ?? "en";

  const format = useCallback(
    (value: string | number | null | undefined, options?: { signed?: boolean }) =>
      formatMoney(value, locale, decimals, options),
    [locale, decimals],
  );

  return {
    currency,
    decimals,
    locale,
    format,
  };
}
