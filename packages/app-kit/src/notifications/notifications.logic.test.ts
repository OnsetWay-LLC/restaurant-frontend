import { readFileSync } from "node:fs";

import { dirname, join } from "node:path";

import { fileURLToPath } from "node:url";

import { describe, expect, it, vi } from "vitest";

import { filterParams } from "./notifications.api";

import {
  CATEGORY_LOOK,
  NOTIFICATION_CATALOG,
  NOTIFICATION_TYPES,
  NOTIFICATIONS_HREF,
  notificationHref,
  notificationLook,
  withQuery,
} from "./notification-catalog";

import {
  dayBucket,
  groupByCategory,
  groupByDay,
  isWaiting,
  mapCounts,
  mapNotification,
  mapPreferences,
  notificationDetails,
  notificationTime,
  tabCount,
  tabFilters,
} from "./notification-logic";

import { createNotificationNavigate, platformRoutes, underBase } from "./components/notification-ui";

import { NOTIFICATION_CATEGORIES, type AppNotification, type NotificationDto } from "./notifications.types";

const dto = (extra: Partial<NotificationDto> = {}): NotificationDto => ({
  id: "n1",
  type: "leave.pending_hr",
  category: "approvals",
  priority: "action",
  params: { employee_name: "Sara Nabil", leave_type_name: "إجازة سنوية", from: "2026-10-20", to: "2026-10-22", days: "3.00" },
  entity: { kind: "leave_request", id: "lr-1", label: "إجازة سنوية" },
  branch: { id: "b1", name: "Khalda" },
  actor: { user_id: "u2", name: "Sara Nabil", avatar_url: null },
  group: null,
  is_read: false,
  read_at: null,
  resolved_at: null,
  archived_at: null,
  created_at: "2026-10-14T10:20:00.000Z",
  ...extra,
});

const n = (extra: Partial<NotificationDto> = {}): AppNotification => mapNotification(dto(extra));

const WORDS = {
  days: (count: number, days: string) => (count === 1 ? `${days} day` : `${days} days`),
  excess: (count: number, days: string) => `${days} over`,
  reason: (reason: string) => `Reason: ${reason}`,
};

describe("mapping (contract N-1)", () => {
  it("reads a notification", () => {
    const item = n({ group: { key: "k", count: 2 }, resolved_at: "2026-10-14T11:00:00Z", entity: { kind: "leave_request", id: "x" } });

    expect(item.groupCount).toBe(2);
    expect(item.resolved).toBe(true);
    expect(item.read).toBe(false);
    expect(item.entity).toEqual({ kind: "leave_request", id: "x", label: null });
    expect(n().groupCount).toBe(1);
    expect(mapNotification({ ...dto(), params: null }).params).toEqual({});
  });

  it("reads the counts and settings (every category, missing = on)", () => {
    expect(mapCounts({ all: 3, unread: 1, read: 2, urgent: 0, action_pending: 1, by_category: { my_requests: 1 } })).toEqual({
      all: 3,
      unread: 1,
      read: 2,
      urgent: 0,
      actionPending: 1,
      byCategory: { my_requests: 1 },
    });

    const prefs = mapPreferences({
      categories: [{ category: "payroll", in_app: false, email: false, push: false, available: { email: false, push: false }, locked: ["payroll.payslip_ready"] }],
      muted_types: ["leave.rejected"],
      quiet_hours: { enabled: true, from: "22:00", to: "07:00" },
    });

    expect(prefs.categories.map((entry) => entry.category)).toEqual([...NOTIFICATION_CATEGORIES]);
    expect(prefs.categories.find((entry) => entry.category === "payroll")).toMatchObject({ inApp: false, locked: ["payroll.payslip_ready"] });
    expect(prefs.categories.find((entry) => entry.category === "security")?.inApp).toBe(true);
    expect(prefs.mutedTypes).toEqual(["leave.rejected"]);
  });

  it("sends only the filters that are set", () => {
    expect(filterParams({ status: "all", category: ["approvals", "payroll"], q: "  سنوية " })).toEqual({
      status: undefined,
      priority: undefined,
      category: "approvals,payroll",
      q: "سنوية",
      branch_id: undefined,
      from: undefined,
      to: undefined,
    });
    expect(filterParams({ status: "unread", q: "   " }).q).toBeUndefined();
  });
});

describe("tabs", () => {
  const counts = mapCounts({ all: 9, unread: 5, read: 4, urgent: 2, action_pending: 3, by_category: {} });

  it("each tab's filters and count", () => {
    expect(tabFilters("all")).toEqual({});
    expect(tabFilters("unread")).toEqual({ status: "unread" });
    expect(tabFilters("read")).toEqual({ status: "read" });
    expect(tabFilters("important")).toEqual({ priority: "urgent" });
    expect(tabFilters("waiting")).toEqual({ priority: "action", status: "unread" });
    expect(["all", "unread", "read", "important", "waiting"].map((tab) => tabCount(tab as never, counts))).toEqual([9, 5, 4, 2, 3]);
  });

  it("waiting = an action not done yet", () => {
    expect(isWaiting(n())).toBe(true);
    expect(isWaiting(n({ resolved_at: "2026-10-14T11:00:00Z" }))).toBe(false);
    expect(isWaiting(n({ priority: "info" }))).toBe(false);
  });
});

describe("days and time", () => {
  const now = new Date("2026-10-14T15:00:00Z");

  it("cuts into today / yesterday / this week / earlier", () => {
    expect(dayBucket("2026-10-14T01:00:00Z", now, "UTC")).toBe("today");
    expect(dayBucket("2026-10-13T23:59:00Z", now, "UTC")).toBe("yesterday");
    expect(dayBucket("2026-10-09T10:00:00Z", now, "UTC")).toBe("thisWeek");
    expect(dayBucket("2026-10-07T10:00:00Z", now, "UTC")).toBe("earlier");
    expect(dayBucket("2026-10-13T22:30:00Z", now, "Asia/Amman")).toBe("today");
  });

  it("groups newest first and skips empty buckets", () => {
    const items = [
      { id: "a", createdAt: "2026-10-01T10:00:00Z", category: "payroll" as const },
      { id: "b", createdAt: "2026-10-14T09:00:00Z", category: "approvals" as const },
      { id: "c", createdAt: "2026-10-14T12:00:00Z", category: "payroll" as const },
    ];

    expect(groupByDay(items, now, "UTC").map((group) => [group.bucket, group.items.map((item) => item.id)])).toEqual([
      ["today", ["c", "b"]],
      ["earlier", ["a"]],
    ]);
    expect(groupByCategory(items).map((group) => [group.category, group.items.map((item) => item.id)])).toEqual([
      ["approvals", ["b"]],
      ["payroll", ["c", "a"]],
    ]);
  });

  it("writes the time on the row", () => {
    expect(notificationTime("2026-10-14T14:55:00Z", "en", now, "UTC").short).toBe("5 min. ago");
    expect(notificationTime("2026-10-14T14:59:40Z", "en", now, "UTC").short).toBe("now");
    expect(notificationTime("2026-10-14T09:12:00Z", "en-GB", now, "UTC").short).toBe("09:12");
    expect(notificationTime("2026-10-13T17:32:00Z", "en-GB", now, "UTC").short).toBe("17:32");
    expect(notificationTime("2026-03-12T16:40:00Z", "en-GB", now, "UTC").short).toBe("12 Mar, 16:40");
    expect(notificationTime("2026-10-14T09:12:00Z", "en", now, "UTC").full).toContain("2026");
  });
});

describe("the details line", () => {
  it("an approval: who · what · when · how long · branch", () => {
    expect(notificationDetails(n(), "en", WORDS)).toBe("Sara Nabil · إجازة سنوية · Oct 20 – Oct 22 · 3 days · Khalda");
  });

  it("my own request: no name of mine, with the reason", () => {
    const mine = n({
      type: "leave.rejected",
      category: "my_requests",
      priority: "info",
      branch: null,
      params: { employee_name: "Me", leave_type_name: "Sick", from: "2026-10-20", to: "2026-10-20", days: "1.00", reason: "No note" },
    });

    expect(notificationDetails(mine, "en", WORDS)).toBe("Sick · Oct 20 · 1 day · Reason: No note");
  });

  it("days over the balance, a pay month and an amount", () => {
    const over = n({ category: "my_requests", branch: null, params: { leave_type_name: "Annual", days: "5.00", excess_days: "2.00" } });

    expect(notificationDetails(over, "en", WORDS)).toBe("Annual · 5 days · 2 over");

    const pay = n({ type: "payroll.payslip_ready", category: "payroll", branch: null, entity: null, params: { period: "2026-09", net: "512.5", currency_code: "JOD" } });

    expect(notificationDetails(pay, "en", WORDS)).toBe("September 2026 · 512.5 JOD");

    const run = n({ type: "payroll.calculation_problem", category: "payroll", branch: null, entity: { kind: "payroll_run", id: "r1", label: "2026-09" }, params: { period: "2026-09" } });

    expect(notificationDetails(run, "en", WORDS)).toBe("September 2026");
  });

  it("a colleague is named on my swap", () => {
    const swap = n({ type: "swap.requested_to_me", category: "my_requests", branch: null, entity: null, params: { requester_name: "Omar", shift_date: "2026-10-18" } });

    expect(notificationDetails(swap, "en", WORDS)).toBe("Omar · Oct 18");
  });
});

describe("where a notification opens", () => {
  it("one leave request opens it; a group opens the filtered list", () => {
    expect(notificationHref(n())).toBe("/apps/restaurant/attendance/leave-requests?status=pending_hr&branch=b1&open=lr-1");
    expect(notificationHref(n({ group: { key: "k", count: 3 } }))).toBe("/apps/restaurant/attendance/leave-requests?status=pending_hr&branch=b1");
    expect(notificationHref(n({ type: "leave.pending_manager" }))).toContain("status=pending_manager");
  });

  it("my own leave opens «My account»; unknown types open the centre", () => {
    expect(notificationHref(n({ type: "leave.approved" }))).toBe("/account/requests?view=leaves");
    expect(notificationHref(n({ type: "payroll.payslip_ready" }))).toBe("/account/payslips");
    expect(notificationHref(n({ type: "something.new" }))).toBe(NOTIFICATIONS_HREF);
  });

  it("an item page (one) or its list (a group)", () => {
    expect(notificationHref(n({ type: "advance.pending_hr", entity: { kind: "advance", id: "a1" } }))).toBe("/apps/restaurant/hr/advances/a1");
    expect(notificationHref(n({ type: "advance.pending_hr", group: { key: "k", count: 2 } }))).toBe("/apps/restaurant/hr/advances");
  });

  it("builds query strings without empty values", () => {
    expect(withQuery("/x", { a: "1", b: null, c: "" })).toBe("/x?a=1");
    expect(withQuery("/x", {})).toBe("/x");
  });

  it("this app's router or a page load", () => {
    const routed: string[] = [];
    const assign = vi.fn();

    vi.stubGlobal("window", { location: { assign } });

    const restaurant = createNotificationNavigate(underBase("/apps/restaurant"), (path) => routed.push(path));

    restaurant("/apps/restaurant/attendance/leave-requests?open=1");
    restaurant("/account/requests?view=leaves");

    expect(routed).toEqual(["/attendance/leave-requests?open=1"]);
    expect(assign).toHaveBeenCalledWith("/account/requests?view=leaves");

    expect(platformRoutes("/account/notifications#settings")).toBe("/account/notifications#settings");
    expect(platformRoutes("/apps")).toBe("/apps");
    expect(platformRoutes("/apps/restaurant/hr/payroll")).toBeNull();

    vi.unstubAllGlobals();
  });
});

describe("the look", () => {
  it("urgent is red, done is calm, unknown takes its category", () => {
    expect(notificationLook({ type: "leave.approved", category: "my_requests", priority: "info", resolved: false })).toEqual({ icon: "leaveDone", tone: "success" });
    expect(notificationLook({ type: "leave.pending_hr", category: "approvals", priority: "urgent", resolved: false }).tone).toBe("danger");
    expect(notificationLook({ type: "leave.pending_hr", category: "approvals", priority: "action", resolved: true }).tone).toBe("neutral");
    expect(notificationLook({ type: "x.y", category: "inventory", priority: "info", resolved: false })).toEqual(CATEGORY_LOOK.inventory);
  });

  it("every catalog type belongs to a known category", () => {
    for (const entry of Object.values(NOTIFICATION_CATALOG)) {
      expect(NOTIFICATION_CATEGORIES).toContain(entry.category);
    }
  });
});

describe("every type speaks 9 languages", () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "../../../i18n/src/locales");
  const LANGS = ["en", "ar", "de", "es", "fr", "it", "pt", "tr", "zh"];

  it("a title for every type, a group sentence for every grouped type, words for every category", () => {
    for (const lang of LANGS) {
      const words = JSON.parse(readFileSync(join(root, lang, "notifications.json"), "utf-8")) as {
        types: Record<string, Record<string, Record<string, string>>>;
        categories: Record<string, { label: string; fallback: string }>;
      };

      for (const type of NOTIFICATION_TYPES) {
        const [head, tail] = type.split(/\.(.+)/);
        const entry = words.types[head]?.[tail];

        expect(entry?.title, `${lang} ${type}`).toBeTruthy();

        if (NOTIFICATION_CATALOG[type].groups) {
          expect(entry?.group_other, `${lang} ${type} group`).toBeTruthy();
        }
      }

      for (const category of NOTIFICATION_CATEGORIES) {
        expect(words.categories[category]?.label, `${lang} ${category}`).toBeTruthy();
        expect(words.categories[category]?.fallback, `${lang} ${category}`).toBeTruthy();
      }
    }
  });
});
