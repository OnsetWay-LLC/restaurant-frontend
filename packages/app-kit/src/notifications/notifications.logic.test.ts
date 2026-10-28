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
  isAboutMe,
  notificationCount,
  notificationHref,
  notificationLook,
  withQuery,
} from "./notification-catalog";

import {
  announcementText,
  dayBucket,
  isQuietNow,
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
  type DetailWords,
} from "./notification-logic";

import { createNotificationNavigate, platformRoutes, underBase } from "./components/notification-ui";

import { QueryClient } from "@tanstack/react-query";

import { patchNotificationLists } from "./notifications.stream";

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

const TERMS: Record<string, string> = {
  "direction.check_in": "Punch in",
  "swapKind.cover": "Cover",
  "discipline.deduction": "Deduction",
  "countType.full": "Full count",
  "voucherDirection.in": "Stock in",
  "freezeSource.stock_count": "Frozen for a count",
  "passwordMethod.reset": "Reset by email",
  "lockFactor.password": "Wrong passwords",
  "scope.tenant": "Whole restaurant",
  "scope.branch": "Specific branches",
  "roleChange.permissions": "Permissions changed",
};

const WORDS: DetailWords = {
  days: (count, days) => (count === 1 ? `${days} day` : `${days} days`),
  excess: (_count, days) => `${days} over`,
  reason: (reason) => `Reason: ${reason}`,
  duration: (hours, minutes) => [hours ? `${hours} h` : "", minutes ? `${minutes} min` : ""].filter(Boolean).join(" "),
  employees: (_count, value) => `${value} employees`,
  term: (group, value) => TERMS[`${group}.${value}`] ?? null,
  withComment: "With a reply",
  lines: (_count, value) => `${value} lines`,
  branches: (_count, value) => `${value} branches`,
  route: (from, to) => `From ${from} to ${to}`,
  stock: (qty, level, unit) => `${qty} ${unit} left (reorder at ${level})`,
  until: (when) => `Until ${when}`,
  daysLeft: (days) => (days === 0 ? "Today" : days > 0 ? `In ${days} days` : `${-days} days ago`),
  waiting: (hours) => `Oldest waiting ${hours} hours`,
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

describe("the details line (contract N-2)", () => {
  const base = { branch: null, entity: null, actor: null } as const;

  it("a short leave: the day and its time window", () => {
    const short = n({ ...base, type: "short_leave.pending", params: { employee_name: "Sara", date: "2026-10-16", start: "10:00", end: "12:00", step: "hr" } });

    expect(notificationDetails(short, "en-GB", WORDS)).toBe("Sara · 16 Oct · 10:00\u00a0–\u2060\u00a012:00");
  });

  it("a punch correction says in or out; an unknown word is left out", () => {
    const fix = n({ ...base, type: "correction.pending", params: { employee_name: "Sara", work_date: "2026-10-15", direction: "check_in" } });

    expect(notificationDetails(fix, "en", WORDS)).toBe("Sara · Punch in · Oct 15");

    const odd = n({ ...base, type: "correction.pending", params: { employee_name: "Sara", direction: "sideways" } });

    expect(notificationDetails(odd, "en", WORDS)).toBe("Sara");
  });

  it("overtime in hours and minutes", () => {
    const extra = n({ ...base, type: "overtime.pending", params: { employee_name: "Sara", date: "2026-10-15", minutes: 150 } });

    expect(notificationDetails(extra, "en", WORDS)).toBe("Sara · Oct 15 · 2 h 30 min");
    expect(notificationDetails(n({ ...base, type: "overtime.pending", params: { minutes: "45" } }), "en", WORDS)).toBe("45 min");
  });

  it("a swap for the manager names both sides and the kind", () => {
    const swap = n({ ...base, type: "swap.pending_manager", params: { requester_name: "Omar", target_name: "Lina", kind: "cover", shift_date: "2026-10-18" } });

    expect(notificationDetails(swap, "en", WORDS)).toBe("Omar ⇄ Lina · Cover · Oct 18");

    const accepted = n({ ...base, type: "swap.peer_accepted", category: "my_requests", params: { requester_name: "Me", target_name: "Lina", kind: "cover" } });

    expect(notificationDetails(accepted, "en", WORDS)).toBe("Lina · Cover");
  });

  it("a penalty: its kind, amount and month (it's mine: no name)", () => {
    const penalty = n({
      ...base,
      type: "discipline.penalty_applied",
      category: "payroll",
      params: { employee_name: "Me", category: "deduction", amount: "15", currency_code: "JOD", period: "2026-10" },
    });

    expect(notificationDetails(penalty, "en", WORDS)).toBe("Deduction · October 2026 · 15 JOD");
  });

  it("a shift: its name, day and hours", () => {
    const shift = n({ ...base, type: "attendance.shift_assigned", category: "attendance", params: { date: "2026-10-20", start: "08:00", end: "16:00", shift_name: "Morning" } });

    expect(notificationDetails(shift, "en-GB", WORDS)).toBe("Morning · 20 Oct · 08:00\u00a0–\u2060\u00a016:00");
  });

  it("a payroll run: month, total, people; the branch from its name", () => {
    const run = n({
      ...base,
      type: "payroll.pending_approval",
      category: "approvals",
      entity: { kind: "payroll_run", id: "r1", label: "2026-09" },
      params: { period: "2026-09", employee_count: 12, total_net: "5400", currency_code: "JOD" },
    });

    expect(notificationDetails(run, "en", WORDS)).toBe("September 2026 · 5,400 JOD · 12 employees");

    const sheets = n({ ...base, type: "monthly_sheet.pending", params: { period: "2026-09", branch_name: "Khalda", count: 3, step: "manager" } });

    expect(notificationDetails(sheets, "en", WORDS)).toBe("September 2026 · Khalda");
  });

  it("the reviewer sees who read the review, and if they replied", () => {
    const read = n({ ...base, type: "performance.acknowledged", category: "performance", params: { employee_name: "Sara", has_comment: true } });

    expect(isAboutMe(read)).toBe(false);
    expect(notificationDetails(read, "en", WORDS)).toBe("Sara · With a reply");
    expect(notificationDetails(n({ ...base, type: "performance.acknowledged", category: "performance", params: { employee_name: "Sara", has_comment: false } }), "en", WORDS)).toBe("Sara");

    const got = n({ ...base, type: "performance.review_received", category: "performance", params: { reviewer_name: "Lina", period_from: "2026-07-01", period_to: "2026-09-30" } });

    expect(isAboutMe(got)).toBe(true);
    expect(notificationDetails(got, "en", WORDS)).toBe("Lina · Jul 1 – Sep 30");
  });

  it("an advance shows its number and amount", () => {
    const advance = n({
      ...base,
      type: "advance.pending_hr",
      entity: { kind: "advance", id: "a1", label: "ADV-0007" },
      params: { employee_name: "Sara", request_number: "ADV-0007", amount: "200", currency_code: "JOD" },
    });

    expect(notificationDetails(advance, "en", WORDS)).toBe("Sara · ADV-0007 · 200 JOD");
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

  it("a short leave opens its stage; monthly sheets open the branch's month", () => {
    const short = n({ type: "short_leave.pending", entity: { kind: "short_leave_request", id: "s1" }, params: { step: "manager" } });

    expect(notificationHref(short)).toBe("/apps/restaurant/attendance/short-leaves?status=pending_manager&branch=b1&open=s1");
    expect(notificationHref(n({ type: "short_leave.pending", params: { step: "hr" }, group: { key: "k", count: 2 } }))).toBe(
      "/apps/restaurant/attendance/short-leaves?status=pending_hr&branch=b1",
    );

    const sheets: Partial<NotificationDto> = {
      type: "monthly_sheet.pending",
      branch: null,
      entity: { kind: "monthly_sheet_batch", id: "b9:2026-09:hr" },
      params: { period: "2026-09", branch_name: "Khalda", count: 3, step: "hr" },
    };

    expect(notificationHref(n(sheets))).toBe("/apps/restaurant/attendance/monthly-sheets?period=2026-09&branch=b9&tab=manager_approved");
    expect(notificationHref(n({ ...sheets, branch: { id: "b1", name: "Khalda" }, params: { period: "2026-09", step: "manager" } }))).toBe(
      "/apps/restaurant/attendance/monthly-sheets?period=2026-09&branch=b1&tab=draft",
    );
  });

  it("corrections, overtime and swaps point at the one item", () => {
    expect(notificationHref(n({ type: "correction.pending", entity: { kind: "correction_request", id: "c1" } }))).toBe("/apps/restaurant/attendance/corrections?branch=b1&open=c1");
    expect(notificationHref(n({ type: "overtime.pending", entity: { kind: "overtime_record", id: "o1" } }))).toBe("/apps/restaurant/attendance/overtime?branch=b1&open=o1");
    expect(notificationHref(n({ type: "swap.pending_manager", entity: { kind: "shift_swap", id: "w1" } }))).toBe("/apps/restaurant/attendance/shift-swaps?branch=b1&open=w1");
  });

  it("my monthly sheet opens that month in «My attendance»", () => {
    expect(notificationHref(n({ type: "attendance.monthly_sheet_ready", params: { period: "2026-09" } }))).toBe("/account/attendance?view=monthly&period=2026-09");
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

describe("the details line (contract N-3)", () => {
  const base = { branch: null, entity: null, actor: null } as const;

  it("a stock count: number, kind, warehouse, lines", () => {
    const count = n({ ...base, type: "inventory.count_pending", params: { count_number: "SC-0004", count_type: "full", warehouse_name: "Main", lines_count: 12 } });

    expect(notificationDetails(count, "en", WORDS)).toBe("SC-0004 · Full count · Main · 12 lines");
  });

  it("a voucher: its in / out is not a punch direction", () => {
    const voucher = n({
      ...base,
      type: "inventory.voucher_pending",
      params: { voucher_number: "SV-00012", direction: "in", voucher_type_name: "Purchase", warehouse_name: "Main", lines_count: 3 },
    });

    expect(notificationDetails(voucher, "en", WORDS)).toBe("SV-00012 · Purchase · Stock in · Main · 3 lines");
  });

  it("an item low on stock, with its unit; codes stay hidden", () => {
    const low = n({ ...base, type: "inventory.reorder_needed", category: "inventory", params: { item_name: "Olive oil", sku: "OIL-1", current_qty: "23.00", reorder_level: "100.00", uom_code: "L" } });

    expect(notificationDetails(low, "en", WORDS)).toBe("Olive oil · 23 L left (reorder at 100)");

    const frozen = n({ ...base, type: "inventory.warehouse_frozen", category: "inventory", params: { warehouse_name: "Main", warehouse_code: "WH-1", source: "stock_count", reason: "SC-0004" } });

    expect(notificationDetails(frozen, "en", WORDS)).toBe("Main · Frozen for a count · Reason: SC-0004");
  });

  it("a transfer says where from and where to", () => {
    const transfer = n({
      ...base,
      type: "transfer.rejected",
      category: "transfers",
      entity: { kind: "transfer", id: "t1", label: "TR-0009" },
      params: { transfer_number: "TR-0009", source_warehouse_name: "Main", destination_warehouse_name: "Khalda", reason: "No stock" },
    });

    expect(notificationDetails(transfer, "en", WORDS)).toBe("TR-0009 · From Main to Khalda · Reason: No stock");
  });

  it("a journal entry and a closed period (written as its month)", () => {
    const entry = n({ ...base, type: "journal_entry.pending", params: { entry_number: "JE-0101", entry_date: "2026-10-12", total: "1250.00", description: "Kitchen gas" } });

    expect(notificationDetails(entry, "en", WORDS)).toBe("JE-0101 · Oct 12 · 1,250 · Kitchen gas");

    const period = n({
      ...base,
      type: "accounting.period_closed",
      category: "accounting",
      entity: { kind: "accounting_period", id: "p1", label: "2026-10" },
      params: { fiscal_year: 2026, period_number: 10, start_date: "2026-10-01", end_date: "2026-10-31" },
    });

    expect(notificationDetails(period, "en", WORDS)).toBe("October 2026");

    const mapping = n({ ...base, type: "accounting.mapping_missing", category: "accounting", entity: { kind: "account_mapping", id: "inventory" }, params: { mapping_key: "inventory", mapping_label: "Inventory" } });

    expect(notificationDetails(mapping, "en", WORDS)).toBe("Inventory");
  });

  it("security: the address, how a password changed, who got locked and until when", () => {
    expect(notificationDetails(n({ ...base, type: "security.new_login", category: "security", params: { ip_address: "82.212.1.1", device_id: "dev-9" } }), "en", WORDS)).toBe("82.212.1.1");
    expect(notificationDetails(n({ ...base, type: "security.password_changed", category: "security", params: { method: "reset" } }), "en", WORDS)).toBe("Reset by email");

    const locked = n({
      ...base,
      type: "security.account_locked",
      category: "security",
      params: { username: "sara_nabil", full_name: "Sara Nabil", factor: "password", locked_until: "2026-10-14T12:30:00Z" },
    });

    expect(notificationDetails(locked, "en", WORDS)).toMatch(/^Sara Nabil · Wrong passwords · Until /);
  });

  it("a role: its name and where it applies", () => {
    const tenant = n({ ...base, type: "security.role_assigned", category: "security", params: { role_name: "Cashier", role_code: "cashier", scope_type: "tenant" } });

    expect(notificationDetails(tenant, "en", WORDS)).toBe("Cashier · Whole restaurant");

    const some = n({ ...base, type: "security.role_assigned", category: "security", params: { role_name: "Cashier", scope_type: "branch", branch_count: 3 } });

    expect(notificationDetails(some, "en", WORDS)).toBe("Cashier · 3 branches");

    const changed = n({ ...base, type: "security.role_changed", category: "security", params: { role_name: "Cashier", change: "permissions" } });

    expect(notificationDetails(changed, "en", WORDS)).toBe("Cashier · Permissions changed");

    const created = n({ ...base, type: "security.user_created", category: "security", params: { username: "omar_h", full_name: "Omar Haddad", email: "omar@onsetway.test" } });

    expect(notificationDetails(created, "en", WORDS)).toBe("Omar Haddad · omar@onsetway.test");
  });
});

describe("where an N-3 notification opens", () => {
  it("lists with nothing to open keep only the branch", () => {
    expect(notificationHref(n({ type: "inventory.reorder_needed", entity: { kind: "reorder_alert", id: "ra1" } }))).toBe("/apps/restaurant/inventory/reorder-alerts?branch=b1");
    expect(notificationHref(n({ type: "accounting.mapping_missing", branch: null, entity: { kind: "account_mapping", id: "inventory" } }))).toBe("/apps/restaurant/accounting/mappings");
    expect(notificationHref(n({ type: "accounting.period_closed", branch: null, entity: { kind: "accounting_period", id: "p1" } }))).toBe("/apps/restaurant/accounting/periods");
  });

  it("transfers and entries open the item; several shipments open the goods in transit", () => {
    expect(notificationHref(n({ type: "transfer.approved", entity: { kind: "transfer", id: "t1" } }))).toBe("/apps/restaurant/inventory/transfers/t1");
    expect(notificationHref(n({ type: "journal_entry.rejected", entity: { kind: "journal_entry", id: "j1" } }))).toBe("/apps/restaurant/accounting/journal-entries/j1");
    expect(notificationHref(n({ type: "transfer.shipped_to_me", entity: { kind: "transfer", id: "t2" } }))).toBe("/apps/restaurant/inventory/transfers/t2");
    expect(notificationHref(n({ type: "transfer.shipped_to_me", group: { key: "k", count: 3 } }))).toBe("/apps/restaurant/inventory/transfers/in-transit?branch=b1");
    expect(NOTIFICATION_CATALOG["transfer.shipped_to_me"].groups).toBe(true);
  });

  it("a locked account: my own security page for me, the user for the admins", () => {
    const locked = n({ type: "security.account_locked", category: "security", entity: { kind: "user", id: "u7" } });

    expect(notificationHref(locked, "u7")).toBe("/account/security");
    expect(notificationHref(locked, "admin-1")).toBe("/apps/restaurant/security/users/u7");
    expect(notificationHref(locked)).toBe("/apps/restaurant/security/users/u7");
  });
});

describe("live updates (contract N-4)", () => {
  it("an updated notification is patched in every cached list; an archived one leaves", () => {
    const client = new QueryClient();
    const first = n({ id: "a" });
    const second = n({ id: "b" });
    const key = ["notifications", "list", { status: "all" }, 20];

    client.setQueryData(key, { pages: [{ items: [first, second], nextCursor: null }], pageParams: [null] });

    patchNotificationLists(client, { ...first, read: true }, false);

    const read = client.getQueryData<{ pages: { items: AppNotification[] }[] }>(key);

    expect(read?.pages[0].items.map((item) => [item.id, item.read])).toEqual([
      ["a", true],
      ["b", false],
    ]);

    patchNotificationLists(client, second, true);

    expect(client.getQueryData<{ pages: { items: AppNotification[] }[] }>(key)?.pages[0].items.map((item) => item.id)).toEqual(["a"]);
  });

  it("quiet hours: same day and across midnight", () => {
    const at = (h: number, m = 0) => new Date(2026, 9, 14, h, m);
    const night = { enabled: true, from: "22:00", to: "07:00" };

    expect(isQuietNow(night, at(23))).toBe(true);
    expect(isQuietNow(night, at(6, 59))).toBe(true);
    expect(isQuietNow(night, at(7))).toBe(false);
    expect(isQuietNow(night, at(12))).toBe(false);
    expect(isQuietNow({ enabled: true, from: "13:00", to: "15:00" }, at(14))).toBe(true);
    expect(isQuietNow({ ...night, enabled: false }, at(23))).toBe(false);
    expect(isQuietNow({ enabled: true, from: null, to: null }, at(23))).toBe(false);
  });
});

describe("reminders and announcements (contract N-5)", () => {
  const base = { branch: null, entity: null, actor: null } as const;

  it("a document: the employee, its kind, the date and how far it is", () => {
    const soon = n({
      ...base,
      type: "documents.expiring",
      category: "documents",
      params: { employee_name: "Sara Nabil", document_type: "Passport", document_number: "N123", expiry_date: "2026-10-26", days_left: 12 },
    });

    expect(notificationDetails(soon, "en", WORDS)).toBe("Sara Nabil · Passport · Oct 26 · In 12 days");

    const gone = n({ ...base, type: "documents.expired", category: "documents", params: { employee_name: "Sara", document_type: "Visa", expiry_date: "2026-10-11", days_left: -3 } });

    expect(notificationDetails(gone, "en", WORDS)).toBe("Sara · Visa · Oct 11 · 3 days ago");

    const mine = n({ ...base, type: "documents.my_expiring", category: "documents", params: { employee_name: "Me", document_type: "Passport", days_left: 0 } });

    expect(notificationDetails(mine, "en", WORDS)).toBe("Passport · Today");
  });

  it("a contract ending, a batch expiring, a period closing", () => {
    const contract = n({ ...base, type: "documents.contract_ending", category: "documents", params: { employee_name: "Omar", end_date: "2026-11-13", days_left: 30 } });

    expect(notificationDetails(contract, "en", WORDS)).toBe("Omar · Nov 13 · In 30 days");

    const batch = n({
      ...base,
      type: "inventory.batch_expiring",
      category: "inventory",
      params: { item_name: "Milk", sku: "MLK", batch_no: "B-77", expiry_date: "2026-10-17", days_left: 3, qty: "12.50", uom_code: "L" },
    });

    expect(notificationDetails(batch, "en", WORDS)).toBe("Milk · B-77 · Oct 17 · In 3 days · 12.5 L");

    const closing = n({
      ...base,
      type: "accounting.period_closing",
      category: "accounting",
      entity: { kind: "accounting_period", id: "p10", label: "2026-10" },
      params: { start_date: "2026-10-01", end_date: "2026-10-31", days_left: 3 },
    });

    expect(notificationDetails(closing, "en", WORDS)).toBe("October 2026 · In 3 days");
  });

  it("shift reminders are mine; the manager sees who is absent", () => {
    const starting = n({ ...base, type: "attendance.shift_starting", category: "attendance", params: { employee_name: "Me", date: "2026-10-14", start: "16:00", end: "23:00", shift_name: "Evening" } });

    expect(notificationDetails(starting, "en-GB", WORDS)).toBe("Evening · 14 Oct · 16:00 –⁠ 23:00");

    const absent = n({
      ...base,
      type: "attendance.absent_today",
      category: "attendance",
      branch: { id: "b1", name: "Khalda" },
      entity: { kind: "shift_assignment", id: "s1", label: "Ahmad Saleh" },
      params: { employee_name: "Ahmad Saleh", date: "2026-10-14", start: "16:00", end: "23:00", shift_name: "Evening" },
    });

    expect(notificationDetails(absent, "en-GB", WORDS)).toBe("Ahmad Saleh · Evening · 14 Oct · 16:00 –⁠ 23:00 · Khalda");
    expect(notificationHref(absent)).toBe("/apps/restaurant/attendance/daily?branch=b1&from=2026-10-14&to=2026-10-14");
    expect(NOTIFICATION_CATALOG["attendance.absent_today"].groups).toBe(true);
  });

  it("the approvals summary counts from its param and says how long", () => {
    const digest = n({ ...base, type: "approvals.overdue_digest", category: "approvals", params: { count: 5, oldest_at: "2026-10-13T06:00:00Z", hours: 30 } });

    expect(notificationCount(digest)).toBe(5);
    expect(notificationDetails(digest, "en", WORDS)).toBe("Oldest waiting 30 hours");
    expect(notificationHref(digest)).toBe("/account/notifications?tab=waiting");
  });

  it("HR alerts open the right tab for the branch", () => {
    expect(notificationHref(n({ type: "documents.expiring" }))).toBe("/apps/restaurant/hr/alerts?branch=b1");
    expect(notificationHref(n({ type: "hr.probation_ending" }))).toBe("/apps/restaurant/hr/alerts?tab=contracts&branch=b1");
  });

  it("an announcement shows its own title and its text", () => {
    const note = n({
      ...base,
      type: "announcement.published",
      category: "announcements",
      params: { title: "Staff meeting", body: "At 5 pm\nin Khalda" },
      entity: { kind: "announcement", id: "an1" },
    });

    expect(announcementText(note)).toEqual({ title: "Staff meeting", body: "At 5 pm\nin Khalda" });
    expect(notificationDetails(note, "en", WORDS)).toBe("At 5 pm in Khalda");
    expect(announcementText(n({ ...base, type: "announcement.published", params: {} }))).toBeNull();
    expect(announcementText(n())).toBeNull();

    const long = n({ ...base, type: "announcement.published", params: { title: "T", body: "x".repeat(300) } });

    expect(notificationDetails(long, "en", WORDS).length).toBe(140);
  });
});

describe("counts", () => {
  it("monthly sheets count from their param; others from the group", () => {
    expect(notificationCount(n({ type: "monthly_sheet.pending", params: { count: 3 } }))).toBe(3);
    expect(notificationCount(n({ type: "monthly_sheet.pending", params: { count: "x" }, group: { key: "k", count: 2 } }))).toBe(2);
    expect(notificationCount(n({ group: { key: "k", count: 4 } }))).toBe(4);
    expect(NOTIFICATION_CATALOG["attendance.shift_assigned"].groups).toBe(true);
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

      const details = (words as unknown as { details: Record<string, Record<string, string>> }).details;

      for (const [group, values] of Object.entries({
        direction: ["check_in", "check_out", "break_start", "break_end"],
        swapKind: ["cover", "exchange"],
        discipline: ["warning", "written_warning", "deduction", "bonus"],
        countType: ["full", "spot"],
        voucherDirection: ["in", "out"],
        freezeSource: ["manual", "stock_count"],
        passwordMethod: ["change", "reset"],
        lockFactor: ["password", "mfa"],
        scope: ["tenant", "branch"],
        roleChange: ["permissions", "parent"],
      })) {
        for (const value of values) {
          expect(details[group]?.[value], `${lang} details.${group}.${value}`).toBeTruthy();
        }
      }

      for (const category of NOTIFICATION_CATEGORIES) {
        expect(words.categories[category]?.label, `${lang} ${category}`).toBeTruthy();
        expect(words.categories[category]?.fallback, `${lang} ${category}`).toBeTruthy();
      }
    }
  });
});
