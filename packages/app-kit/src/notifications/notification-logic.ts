import type {
  AppNotification,
  CategoryPreference,
  NotificationCategory,
  NotificationCounts,
  NotificationCountsDto,
  NotificationDto,
  NotificationFilters,
  NotificationPreferences,
  NotificationPreferencesDto,
  NotificationPriority,
  NotificationStatusFilter,
} from "./notifications.types";

import {
  NOTIFICATION_CATEGORIES,
} from "./notifications.types";

import {
  catalogEntry,
  isAboutMe,
} from "./notification-catalog";

// ---------- mapping ----------
export function mapNotification(dto: NotificationDto): AppNotification {
  return {
    id: dto.id,
    type: dto.type,
    category: dto.category,
    priority: dto.priority,
    params: dto.params ?? {},
    entity: dto.entity ? { kind: dto.entity.kind, id: dto.entity.id, label: dto.entity.label ?? null } : null,
    branch: dto.branch,
    actor: dto.actor ? { userId: dto.actor.user_id, name: dto.actor.name, avatarUrl: dto.actor.avatar_url } : null,
    groupCount: Math.max(1, dto.group?.count ?? 1),
    read: dto.is_read,
    resolved: Boolean(dto.resolved_at),
    createdAt: dto.created_at,
  };
}

export const EMPTY_COUNTS: NotificationCounts = { all: 0, unread: 0, read: 0, urgent: 0, actionPending: 0, byCategory: {} };

export function mapCounts(dto: NotificationCountsDto): NotificationCounts {
  return {
    all: dto.all ?? 0,
    unread: dto.unread ?? 0,
    read: dto.read ?? 0,
    urgent: dto.urgent ?? 0,
    actionPending: dto.action_pending ?? 0,
    byCategory: dto.by_category ?? {},
  };
}

export function mapPreferences(dto: NotificationPreferencesDto): NotificationPreferences {
  const byCategory = new Map(dto.categories.map((entry) => [entry.category, entry]));

  /*
   * Always every category, in our order (a
   * missing one counts as on).
   */
  const categories: CategoryPreference[] = NOTIFICATION_CATEGORIES.map((category) => {
    const entry = byCategory.get(category);

    return {
      category,
      inApp: entry?.in_app ?? true,
      email: entry?.email ?? false,
      push: entry?.push ?? false,
      emailAvailable: Boolean(entry?.available?.email),
      pushAvailable: Boolean(entry?.available?.push),
      locked: entry?.locked ?? [],
    };
  });

  return {
    categories,
    mutedTypes: dto.muted_types ?? [],
    quietHours: {
      enabled: Boolean(dto.quiet_hours?.enabled),
      from: dto.quiet_hours?.from ?? null,
      to: dto.quiet_hours?.to ?? null,
    },
  };
}

// ---------- quiet hours ----------
/*
 * Inside the user's quiet hours ("22:00" →
 * "07:00" crosses midnight)? Then no pop-up
 * and no ring; the notification is still kept.
 */
export function isQuietNow(quiet: NotificationPreferences["quietHours"], now: Date = new Date()): boolean {
  if (!quiet.enabled || !quiet.from || !quiet.to) return false;

  const minutes = (value: string) => {
    const [h, m] = value.split(":").map(Number);

    return h * 60 + (m || 0);
  };

  const from = minutes(quiet.from);
  const to = minutes(quiet.to);
  const current = now.getHours() * 60 + now.getMinutes();

  if (from === to) return false;

  return from < to ? current >= from && current < to : current >= from || current < to;
}

// ---------- tabs ----------
export type NotificationTab = "all" | "unread" | "read" | "important" | "waiting";

/*
 * The filters a tab adds (the same ones go to
 * read-all / archive-all, so "mark all read"
 * means "all in this tab").
 */
export function tabFilters(tab: NotificationTab): Pick<NotificationFilters, "status" | "priority"> {
  switch (tab) {
    case "unread":
      return { status: "unread" as NotificationStatusFilter };
    case "read":
      return { status: "read" as NotificationStatusFilter };
    case "important":
      return { priority: "urgent" as NotificationPriority };
    case "waiting":
      return { priority: "action" as NotificationPriority, status: "unread" as NotificationStatusFilter };
    default:
      return {};
  }
}

export function tabCount(tab: NotificationTab, counts: NotificationCounts): number {
  switch (tab) {
    case "unread":
      return counts.unread;
    case "read":
      return counts.read;
    case "important":
      return counts.urgent;
    case "waiting":
      return counts.actionPending;
    default:
      return counts.all;
  }
}

/*
 * Waiting for me = an `action` not done yet.
 */
export function isWaiting(n: Pick<AppNotification, "priority" | "resolved">): boolean {
  return n.priority === "action" && !n.resolved;
}

// ---------- days ----------
export type DayBucket = "today" | "yesterday" | "thisWeek" | "earlier";

export const DAY_BUCKETS: readonly DayBucket[] = ["today", "yesterday", "thisWeek", "earlier"];

/*
 * "YYYY-MM-DD" of an instant in a time zone
 * (the browser's when none).
 */
export function dayIn(instant: string | Date, timeZone?: string): string {
  const date = typeof instant === "string" ? new Date(instant) : instant;

  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function dayBucket(createdAt: string, now: Date = new Date(), timeZone?: string): DayBucket {
  const diff = daysBetween(dayIn(createdAt, timeZone), dayIn(now, timeZone));

  if (diff <= 0) return "today";
  if (diff === 1) return "yesterday";
  if (diff < 7) return "thisWeek";

  return "earlier";
}

/*
 * Newest first, then cut into Today /
 * Yesterday / This week / Earlier (empty ones
 * left out).
 */
export function groupByDay<T extends Pick<AppNotification, "createdAt">>(
  items: readonly T[],
  now: Date = new Date(),
  timeZone?: string,
): { bucket: DayBucket; items: T[] }[] {
  const groups = new Map<DayBucket, T[]>();

  for (const item of [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const bucket = dayBucket(item.createdAt, now, timeZone);

    groups.set(bucket, [...(groups.get(bucket) ?? []), item]);
  }

  return DAY_BUCKETS.filter((bucket) => groups.has(bucket)).map((bucket) => ({ bucket, items: groups.get(bucket) as T[] }));
}

export function groupByCategory<T extends Pick<AppNotification, "createdAt" | "category">>(
  items: readonly T[],
): { category: NotificationCategory; items: T[] }[] {
  const groups = new Map<NotificationCategory, T[]>();

  for (const item of [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  }

  return NOTIFICATION_CATEGORIES.filter((category) => groups.has(category)).map((category) => ({
    category,
    items: groups.get(category) as T[],
  }));
}

/*
 * The time on the row:
 * - under an hour → "5 min ago" / "now"
 * - today → "10:24"
 * - yesterday → "17:32" (the heading says
 *   Yesterday)
 * - older → "12 Mar, 16:40"
 * `full` is the tooltip.
 */
export function notificationTime(
  createdAt: string,
  locale: string,
  now: Date = new Date(),
  timeZone?: string,
): { short: string; full: string } {
  const date = new Date(createdAt);
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone }).format(date);
  const full = new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short", timeZone }).format(date);
  const bucket = dayBucket(createdAt, now, timeZone);

  if (minutes < 60 && bucket === "today") {
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });

    return { short: minutes < 1 ? relative.format(0, "second") : relative.format(-minutes, "minute"), full };
  }

  if (bucket === "today" || bucket === "yesterday") {
    return { short: clock, full };
  }

  return {
    short: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone }).format(date),
    full,
  };
}

// ---------- the details line ----------
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" ? String(value) : null);

const isDay = (value: string | null): value is string => Boolean(value && /^\d{4}-\d{2}-\d{2}/.test(value));

const isMonth = (value: string | null): value is string => Boolean(value && /^\d{4}-\d{2}$/.test(value));

const isClock = (value: string | null): value is string => Boolean(value && /^\d{2}:\d{2}/.test(value));

/*
 * Words the details line needs from the
 * notifications namespace. A `term` that isn't
 * known gives null and is left out (never a
 * raw code on screen).
 */
export type DetailTerm =
  | "direction"
  | "swapKind"
  | "discipline"
  | "countType"
  | "voucherDirection"
  | "freezeSource"
  | "passwordMethod"
  | "lockFactor"
  | "scope"
  | "roleChange";

export interface DetailWords {
  days: (count: number, days: string) => string;
  reason: (reason: string) => string;
  excess: (count: number, days: string) => string;
  /*
   * 150 → "2 h 30 min" in the user's language.
   */
  duration: (hours: number, minutes: number, format: (value: number) => string) => string;
  employees: (count: number, value: string) => string;
  term: (group: DetailTerm, value: string) => string | null;
  withComment: string;
  lines: (count: number, value: string) => string;
  branches: (count: number, value: string) => string;
  /*
   * "Main warehouse → Khalda", as a sentence
   * (an arrow would turn around in Arabic).
   */
  route: (from: string, to: string) => string;
  /*
   * "23 L left (reorder at 100)".
   */
  stock: (qty: string, level: string, unit: string) => string;
  until: (when: string) => string;
  /*
   * 12 → "in 12 days", 0 → "today",
   * -3 → "3 days ago" (a document or batch).
   */
  daysLeft: (days: number) => string;
  /*
   * The oldest approval has waited 30 hours.
   */
  waiting: (hours: number) => string;
}

/*
 * An announcement is the one notification
 * whose words come from a person (its author):
 * its own title, and its text as the details.
 */
export function announcementText(n: Pick<AppNotification, "type" | "params">): { title: string; body: string } | null {
  if (n.type !== "announcement.published") return null;

  const title = text(n.params.title);

  return title ? { title, body: text(n.params.body) ?? "" } : null;
}

/*
 * Which word list a param's value belongs to,
 * by type (a voucher's in / out is not a
 * punch's check_in / check_out).
 */
function kindOf(type: string, p: Record<string, unknown>): [DetailTerm, unknown] | null {
  if (type === "inventory.voucher_pending") return ["voucherDirection", p.direction];
  if (type === "inventory.count_pending") return ["countType", p.count_type];
  if (type === "inventory.warehouse_frozen") return ["freezeSource", p.source];
  if (type === "security.password_changed") return ["passwordMethod", p.method];
  if (type === "security.account_locked") return ["lockFactor", p.factor];
  if (type === "security.role_assigned" || type === "security.role_revoked") return ["scope", p.scope_type];
  if (type === "security.role_changed") return ["roleChange", p.change];
  if (type.startsWith("swap.")) return ["swapKind", p.kind];
  if (type.startsWith("discipline.")) return ["discipline", p.category];
  if (p.direction !== undefined) return ["direction", p.direction];

  return null;
}

type DetailSource = Pick<AppNotification, "type" | "params" | "entity" | "branch" | "actor" | "category">;

/*
 * "Sara Nabil · Annual leave · 20–22 Oct ·
 * 3 days · Khalda" from the params, in the
 * user's language. Only what the params have;
 * the person is left out when it's me.
 */
export function notificationDetails(n: DetailSource, locale: string, words: DetailWords): string {
  return notificationDetailParts(n, locale, words).join(" · ");
}

/*
 * The same, part by part (the row isolates each
 * one, so a Latin name or a number doesn't turn
 * an Arabic line around).
 */
export function notificationDetailParts(n: DetailSource, locale: string, words: DetailWords): string[] {
  const announcement = announcementText(n);

  if (announcement) {
    const body = announcement.body.replace(/\s+/g, " ");

    return body ? [body.length > 140 ? `${body.slice(0, 139)}…` : body] : [];
  }

  const p = n.params;
  const parts: string[] = [];
  const entry = catalogEntry(n.type);
  const number = (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);

  /*
   * Who: the type says who to name (both sides
   * of a swap, the reviewer…); otherwise the
   * employee — but on my own things the
   * employee is me, so nobody.
   */
  const people = entry?.people
    ? entry.people.map((key) => text(p[key])).filter((name): name is string => Boolean(name))
    : isAboutMe(n)
      ? []
      : [text(p.employee_name) ?? text(p.requester_name) ?? text(p.user_name) ?? n.actor?.name ?? null].filter(
          (name): name is string => Boolean(name),
        );

  const person = people.join(" ⇄ ");

  if (person) parts.push(person);

  const label =
    text(p.leave_type_name) ??
    text(p.shift_name) ??
    text(p.item_name) ??
    text(p.role_name) ??
    text(p.document_type) ??
    text(p.number) ??
    text(p.transfer_number) ??
    text(p.request_number) ??
    text(p.entry_number) ??
    text(p.voucher_number) ??
    text(p.count_number) ??
    text(p.mapping_label) ??
    text(p.warehouse_name) ??
    n.entity?.label ??
    null;

  /*
   * A month label ("2026-10", a closed period)
   * is written out below like a pay month.
   */
  const periodParam = text(p.period) ?? (isMonth(label) ? label : null);

  /*
   * A label that only repeats the pay month
   * ("2026-09") is left out: the month comes
   * below, written out.
   */
  if (label && !people.includes(label) && label !== periodParam) parts.push(label);

  const voucherType = text(p.voucher_type_name);

  if (voucherType) parts.push(voucherType);

  const batch = text(p.batch_no);

  if (batch && batch !== label) parts.push(batch);

  /*
   * What kind: punch in / out, cover /
   * exchange, warning / deduction / bonus, full
   * or spot count…
   */
  const kindParam = kindOf(n.type, p);
  const kindValue = kindParam ? text(kindParam[1]) : null;
  // A role on some branches says how many ("3 branches", below) instead.
  const onBranches = kindParam?.[0] === "scope" && kindValue === "branch" && Number(text(p.branch_count)) > 0;
  const kind = kindParam && kindValue && !onBranches ? words.term(kindParam[0], kindValue) : null;

  if (kind) parts.push(kind);

  /*
   * Where: a transfer's route, or the
   * warehouse.
   */
  const source = text(p.source_warehouse_name);
  const destination = text(p.destination_warehouse_name);
  const warehouse = text(p.warehouse_name);

  if (source && destination) {
    parts.push(words.route(source, destination));
  } else if (warehouse && warehouse !== label) {
    parts.push(warehouse);
  }

  /*
   * Stock against its reorder level.
   */
  const qty = Number(text(p.current_qty));
  const level = Number(text(p.reorder_level));

  if (Number.isFinite(qty) && Number.isFinite(level) && text(p.current_qty) && text(p.reorder_level)) {
    parts.push(words.stock(number(qty), number(level), text(p.uom_code) ?? ""));
  }

  const day = (value: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`));

  const from = text(p.from) ?? text(p.period_from) ?? text(p.start_date);
  const to = text(p.to) ?? text(p.period_to) ?? text(p.end_date);
  const single =
    text(p.date) ??
    text(p.work_date) ??
    text(p.shift_date) ??
    text(p.entry_date) ??
    text(p.expiry_date) ??
    text(p.expires_on) ??
    text(p.ends_on) ??
    (text(p.start_date) ? null : text(p.end_date));
  const period = periodParam;

  // A period that has a month says it as a month, not as its first and last day.
  if (isMonth(period) && !text(p.from) && !text(p.period_from)) {
    parts.push(new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${period}-01T00:00:00Z`)));
  } else if (isDay(from) && isDay(to)) {
    parts.push(from.slice(0, 10) === to.slice(0, 10) ? day(from) : `${day(from)} – ${day(to)}`);
  } else if (isDay(single)) {
    parts.push(day(single));
  } else if (isMonth(period)) {
    parts.push(new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${period}-01T00:00:00Z`)));
  }

  /*
   * A time window (short leave, shift):
   * "10:00 – 12:00", branch time as the branch
   * wrote it — the same as on the request card.
   */
  const start = text(p.start);
  const end = text(p.end);

  if (isClock(start) && isClock(end)) {
    // No-break spaces and a word joiner after the dash: the window never splits over two lines.
    parts.push(`${start.slice(0, 5)}\u00a0–\u2060\u00a0${end.slice(0, 5)}`);
  }

  const daysValue = text(p.days);

  if (daysValue && Number(daysValue) > 0) {
    const count = Number(daysValue);

    parts.push(words.days(count, number(count)));
  }

  const excess = text(p.excess_days);

  if (excess && Number(excess) > 0) {
    const count = Number(excess);

    parts.push(words.excess(count, number(count)));
  }

  const minutes = Number(text(p.minutes));

  if (Number.isFinite(minutes) && minutes > 0) {
    const whole = Math.round(minutes);

    parts.push(words.duration(Math.floor(whole / 60), whole % 60, (value) => number(value)));
  }

  /*
   * How far the date is: "in 12 days",
   * "today", "3 days ago".
   */
  const daysLeftValue = text(p.days_left);

  if (daysLeftValue !== null && Number.isInteger(Number(daysLeftValue))) {
    parts.push(words.daysLeft(Number(daysLeftValue)));
  }

  // A batch's quantity (stock against a reorder level is said above).
  const batchQty = Number(text(p.qty));

  if (text(p.qty) && Number.isFinite(batchQty) && !text(p.current_qty)) {
    parts.push(`${number(batchQty)}${text(p.uom_code) ? ` ${text(p.uom_code)}` : ""}`);
  }

  const hours = Number(text(p.hours));

  if (Number.isFinite(hours) && hours > 0) {
    parts.push(words.waiting(Math.round(hours)));
  }

  const linesCount = Number(text(p.lines_count));

  if (Number.isInteger(linesCount) && linesCount > 0) {
    parts.push(words.lines(linesCount, number(linesCount)));
  }

  const amount = text(p.amount) ?? text(p.net) ?? text(p.total_net) ?? text(p.total);

  if (amount && !Number.isNaN(Number(amount))) {
    const currency = text(p.currency_code);
    const value = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(Number(amount));

    parts.push(currency ? `${value} ${currency}` : value);
  }

  const employeeCount = Number(text(p.employee_count));

  if (Number.isInteger(employeeCount) && employeeCount > 0) {
    parts.push(words.employees(employeeCount, number(employeeCount)));
  }

  const branchName = n.branch?.name ?? text(p.branch_name);

  if (branchName) parts.push(branchName);

  const branchCount = Number(text(p.branch_count));

  if (p.scope_type === "branch" && Number.isInteger(branchCount) && branchCount > 0) {
    parts.push(words.branches(branchCount, number(branchCount)));
  }

  /*
   * Security: the address it came from, the
   * new user's email, how long it stays
   * locked. (device_id and username are codes:
   * never shown.)
   */
  const ip = text(p.ip_address);

  if (ip) parts.push(ip);

  const email = text(p.email);

  if (email) parts.push(email);

  const lockedUntil = text(p.locked_until);

  if (lockedUntil && !Number.isNaN(Date.parse(lockedUntil))) {
    parts.push(words.until(new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(lockedUntil))));
  }

  const description = text(p.description);

  if (description) parts.push(description.length > 60 ? `${description.slice(0, 59)}…` : description);

  if (p.has_comment === true) parts.push(words.withComment);

  const reason = text(p.reason);

  if (reason) parts.push(words.reason(reason));

  return parts;
}