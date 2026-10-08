/*
 * ==========================================
 * CALENDAR DAYS ("2026-10-15")
 * ==========================================
 *
 * Expiry, hire and entry dates travel as
 * plain days with no time. Shown as they are
 * — never shifted by a time zone (a UTC
 * midnight would become "the 14th" in some
 * places).
 */
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isCalendarDay(value: string): boolean {
  const match = DAY.exec(value);

  if (!match) {
    return false;
  }

  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));

  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/*
 * Today on this device, as "YYYY-MM-DD". Use
 * the server's `today` when it sends one.
 */
export function todayDay(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");

  return `${y}-${m}-${d}`;
}

export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));

  return date.toISOString().slice(0, 10);
}

/*
 * Whole days from `from` to `to` (both
 * YYYY-MM-DD): 2026-10-01 → 2026-10-15 = 14,
 * negative when `to` is earlier.
 */
export function daysBetween(from: string, to: string): number {
  const utc = (day: string) => {
    const [y, m, d] = day.split("-").map(Number);

    return Date.UTC(y, m - 1, d);
  };

  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/*
 * "15 Oct 2026" in the user's language.
 * Anything that isn't a day → as given.
 */
export function formatDay(
  day: string | null | undefined,
  locale: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string {
  if (!day) {
    return "—";
  }

  if (!isCalendarDay(day)) {
    return day;
  }

  const [y, m, d] = day.split("-").map(Number);

  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/*
 * "October 2026" — for a fiscal period.
 */
export function formatMonth(day: string, locale: string): string {
  return formatDay(day, locale, { month: "long", year: "numeric" });
}
