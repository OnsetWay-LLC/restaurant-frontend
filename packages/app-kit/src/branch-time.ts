/*
 * ==========================================
 * BRANCH TIME (attendance)
 * ==========================================
 *
 * The server sends UTC timestamps; people
 * read them in the BRANCH's time zone (not
 * the device's) — a manager abroad still sees
 * "08:00" for a morning shift in Amman.
 */

/*
 * Wall-clock parts of an instant in a zone.
 */
function partsIn(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);

  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute"), s: get("second") };
}

/*
 * Minutes the zone is ahead of UTC at that
 * instant (Amman in summer: 180).
 */
export function zoneOffsetMinutes(date: Date, timeZone: string): number {
  const p = partsIn(date, timeZone);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s);

  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60_000);
}

/*
 * "2026-10-05" + "18:30" in Asia/Amman →
 * "2026-10-05T18:30:00+03:00" (what the
 * correction request wants).
 */
export function zonedIso(day: string, time: string, timeZone: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, h, min));
  let offset = zoneOffsetMinutes(guess, timeZone);

  // second pass: the offset at the real instant (DST edges)
  offset = zoneOffsetMinutes(new Date(guess.getTime() - offset * 60_000), timeZone);

  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  const pad = (n: number) => String(n).padStart(2, "0");

  return `${day}T${pad(h)}:${pad(min)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/*
 * The branch's calendar day of an instant.
 */
export function zonedDay(iso: string | Date, timeZone: string): string {
  const p = partsIn(typeof iso === "string" ? new Date(iso) : iso, timeZone);

  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/*
 * "08:00" of an instant in the branch.
 */
export function zonedClock(iso: string | Date, timeZone: string): string {
  const p = partsIn(typeof iso === "string" ? new Date(iso) : iso, timeZone);

  return `${String(p.h).padStart(2, "0")}:${String(p.min).padStart(2, "0")}`;
}

/*
 * "8:00 AM" / "08:00" in the user's language.
 */
export function formatBranchTime(iso: string | null | undefined, timeZone: string, locale: string): string {
  if (!iso) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale, { timeZone, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export function formatBranchDateTime(iso: string | null | undefined, timeZone: string, locale: string): string {
  if (!iso) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale, { timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

/*
 * Wraps a value in Unicode isolates (FSI …
 * PDI) so a Latin name or a time keeps its own
 * direction inside an Arabic sentence.
 */
const FSI = "⁨";
const PDI = "⁩";

export function isolate(value: string): string {
  return `${FSI}${value}${PDI}`;
}

/*
 * 565 → "9h 25m" (Intl duration where there
 * is one; "9:25" otherwise).
 */
export function formatMinutes(minutes: number | null | undefined, locale: string): string {
  if (minutes === null || minutes === undefined) {
    return "—";
  }

  const sign = minutes < 0 ? "-" : "";
  const abs = Math.abs(Math.round(minutes));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const unit = (value: number, name: "hour" | "minute") =>
    new Intl.NumberFormat(locale, { style: "unit", unit: name, unitDisplay: "narrow" }).format(value);

  if (h === 0) return sign + unit(m, "minute");
  if (m === 0) return sign + unit(h, "hour");

  return `${sign}${unit(h, "hour")} ${unit(m, "minute")}`;
}
