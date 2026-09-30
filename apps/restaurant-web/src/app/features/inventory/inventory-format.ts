/*
 * ==========================================
 * QUANTITIES
 * ==========================================
 *
 * The API sends quantities as strings with 4
 * decimals ("139.5000") to keep precision.
 * Parse only to display; never do stock math
 * on the client.
 */
export function parseQty(value: string | number | null | undefined): number {
  const number = typeof value === "number" ? value : Number(value);

  return Number.isFinite(number) ? number : 0;
}

/*
 * "139.5000" → "139.5" (up to 4 decimals, in
 * the user's language digits / separators).
 */
export function formatQty(
  value: string | number | null | undefined,
  locale: string,
  { signed = false }: { signed?: boolean } = {},
): string {
  const number = parseQty(value);

  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 4,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(number);
}

/*
 * Keeps "25 kg" / "bag25" in one piece inside
 * a sentence of the other direction (Arabic
 * text with Latin symbols): Unicode first-
 * strong isolate … pop directional isolate.
 */
export function isolate(text: string | number): string {
  return `⁨${text}⁩`;
}

/*
 * A quantity typed in a form: at most 4
 * decimals, "." or "," as separator.
 */
export function readQtyInput(raw: string): number | null {
  const text = raw.trim().replace(",", ".");

  if (!/^\d+(\.\d{1,4})?$/.test(text)) {
    return null;
  }

  return Number(text);
}
