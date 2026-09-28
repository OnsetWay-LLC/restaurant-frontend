/*
 * ==========================================
 * DATE / TIME FORMATTING
 * ==========================================
 *
 * Built on Intl, so every supported language
 * (incl. Arabic, Chinese) is formatted by the
 * browser — no translation keys needed.
 *
 * formatRelativeTime("2026-09-27T08:00Z", "ar")
 *   → "قبل ساعتين"
 */
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["week", 7 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
  ["second", 1],
];

function toDate(value: string | number | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

/*
 * "2 hours ago" / "in 3 days". Under a minute
 * → "now". Invalid input → "".
 */
export function formatRelativeTime(
  value: string | number | Date,
  locale: string,
  now: Date = new Date(),
): string {
  const date = toDate(value);

  if (!date) {
    return "";
  }

  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);

  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });

  if (Math.abs(seconds) < 60) {
    return formatter.format(0, "second");
  }

  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) {
      return formatter.format(Math.round(seconds / size), unit);
    }
  }

  return formatter.format(0, "second");
}

/*
 * "27 Sep 2026, 10:42". Invalid input → "".
 */
export function formatDateTime(
  value: string | number | Date,
  locale: string,
  options: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    timeStyle: "short",
  },
): string {
  const date = toDate(value);

  return date ? new Intl.DateTimeFormat(locale, options).format(date) : "";
}

/*
 * "27 Sep 2026". Invalid input → "".
 */
export function formatDate(
  value: string | number | Date,
  locale: string,
): string {
  return formatDateTime(value, locale, { dateStyle: "medium" });
}
