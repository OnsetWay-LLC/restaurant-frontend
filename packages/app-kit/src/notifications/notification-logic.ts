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

export interface DetailWords {
  days: (count: number, days: string) => string;
  reason: (reason: string) => string;
  excess: (count: number, days: string) => string;
}

/*
 * "Sara Nabil · Annual leave · 20–22 Oct ·
 * 3 days · Khalda" from the params, in the
 * user's language. Only what the params have;
 * the person is left out when it's me.
 */
export function notificationDetails(
  n: Pick<AppNotification, "params" | "entity" | "branch" | "actor" | "category">,
  locale: string,
  words: DetailWords,
): string {
  const p = n.params;
  const parts: string[] = [];
  const mine = n.category === "my_requests" || n.category === "payroll" || n.category === "performance" || n.category === "security";

  /*
   * On my own things the employee is me: only
   * someone else (a colleague asking to swap,
   * the reviewer) is named.
   */
  const person = mine
    ? text(p.requester_name) ?? text(p.reviewer_name)
    : text(p.employee_name) ?? text(p.requester_name) ?? text(p.user_name) ?? n.actor?.name ?? null;

  if (person) parts.push(person);

  const label =
    text(p.leave_type_name) ??
    text(p.item_name) ??
    text(p.role_name) ??
    text(p.document_type) ??
    text(p.warehouse_name) ??
    text(p.number) ??
    text(p.entry_number) ??
    text(p.voucher_number) ??
    text(p.count_number) ??
    n.entity?.label ??
    null;

  const periodParam = text(p.period);

  /*
   * A label that only repeats the pay month
   * ("2026-09") is left out: the month comes
   * below, written out.
   */
  if (label && label !== person && label !== periodParam) parts.push(label);

  const day = (value: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`));

  const from = text(p.from) ?? text(p.period_from);
  const to = text(p.to) ?? text(p.period_to);
  const single = text(p.date) ?? text(p.work_date) ?? text(p.shift_date) ?? text(p.expires_on) ?? text(p.ends_on);
  const period = periodParam;

  if (isDay(from) && isDay(to)) {
    parts.push(from.slice(0, 10) === to.slice(0, 10) ? day(from) : `${day(from)} – ${day(to)}`);
  } else if (isDay(single)) {
    parts.push(day(single));
  } else if (isMonth(period)) {
    parts.push(new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${period}-01T00:00:00Z`)));
  }

  const daysValue = text(p.days);

  if (daysValue && Number(daysValue) > 0) {
    const count = Number(daysValue);

    parts.push(words.days(count, new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(count)));
  }

  const excess = text(p.excess_days);

  if (excess && Number(excess) > 0) {
    const count = Number(excess);

    parts.push(words.excess(count, new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(count)));
  }

  const amount = text(p.amount) ?? text(p.net) ?? text(p.total_net);

  if (amount && !Number.isNaN(Number(amount))) {
    const currency = text(p.currency_code);
    const value = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(Number(amount));

    parts.push(currency ? `${value} ${currency}` : value);
  }

  if (n.branch?.name) parts.push(n.branch.name);

  const reason = text(p.reason);

  if (reason) parts.push(words.reason(reason));

  return parts.join(" · ");
}
