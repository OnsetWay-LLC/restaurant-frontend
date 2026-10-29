import type {
  AppNotification,
  NotificationCategory,
} from "./notifications.types";

/*
 * ==========================================
 * NOTIFICATION CATALOG
 * ==========================================
 *
 * Every type the Backend may send (contract
 * N-1 §4 + the catalog agreed for N-2…N-5):
 * its look (icon, tone), whether it groups
 * ("3 leave requests…") and where it opens.
 * The words live in the notifications
 * namespace under types.<type>.
 *
 * Links are full paths from the site root:
 * /apps/restaurant/… (restaurant app) or
 * /account/… («My account»); each app decides
 * whether that is a route of its own or a
 * page load.
 *
 * An unknown type still shows (its category's
 * words and icon) and opens the centre.
 */
const RESTAURANT = "/apps/restaurant";

const ACCOUNT = "/account";

export const NOTIFICATIONS_HREF = `${ACCOUNT}/notifications`;

export type NotificationIcon =
  | "approval"
  | "leave"
  | "leaveDone"
  | "leaveRejected"
  | "shortLeave"
  | "correction"
  | "overtime"
  | "swap"
  | "advance"
  | "discipline"
  | "incentive"
  | "payslip"
  | "payroll"
  | "payrollProblem"
  | "review"
  | "attendance"
  | "absence"
  | "shift"
  | "sheet"
  | "document"
  | "contract"
  | "inventory"
  | "outOfStock"
  | "batch"
  | "warehouse"
  | "count"
  | "voucher"
  | "transfer"
  | "accounting"
  | "security"
  | "login"
  | "role"
  | "user"
  | "announcement"
  | "digest";

export type NotificationToneName = "brand" | "info" | "success" | "warning" | "danger" | "neutral";

export interface CatalogEntry {
  category: NotificationCategory;
  icon: NotificationIcon;
  tone: NotificationToneName;
  /*
   * Same type for the same person within an
   * hour = one line with a count.
   */
  groups?: boolean;
  /*
   * About my own thing (my leave, my payslip):
   * the employee in the params is me, so the
   * details don't name them. Default: from the
   * category (my requests, pay, reviews,
   * security).
   */
  self?: boolean;
  /*
   * Who the details name, when it isn't the
   * usual employee: e.g. the colleague asking
   * to swap, or both sides of a swap.
   */
  people?: readonly string[];
  /*
   * The count is in this param (one
   * notification standing for several things,
   * e.g. 3 monthly sheets), not in group.count.
   */
  countParam?: string;
  /*
   * Where it opens. `viewerId` is the signed-in
   * user (one type goes both to the person it
   * is about and to the admins).
   */
  href: (n: AppNotification, viewerId?: string | null) => string;
}

/*
 * ?a=1&b=2 without the empty ones.
 */
export function withQuery(path: string, query: Record<string, string | null | undefined>): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }

  const text = params.toString();

  return text ? `${path}?${text}` : path;
}

/*
 * One item (not a group) → its id, to open it.
 */
const single = (n: AppNotification) => (n.groupCount <= 1 ? n.entity?.id ?? null : null);

const restaurantList = (path: string, extra: Record<string, string | null | undefined> = {}) => (n: AppNotification) =>
  withQuery(`${RESTAURANT}/${path}`, { ...extra, branch: n.branch?.id, open: single(n) });

const restaurantItem = (list: string) => (n: AppNotification) => {
  const id = single(n);

  return id ? `${RESTAURANT}/${list}/${id}` : `${RESTAURANT}/${list}`;
};

/*
 * A list that has no item to open (reorder
 * alerts, periods, mappings): only the branch.
 */
const restaurantPage = (path: string) => (n: AppNotification) => withQuery(`${RESTAURANT}/${path}`, { branch: n.branch?.id });

/*
 * HR alerts on the documents or contracts tab,
 * for the branch.
 */
const hrAlerts = (tab: "documents" | "contracts") => (n: AppNotification) =>
  withQuery(`${RESTAURANT}/hr/alerts`, { tab: tab === "contracts" ? "contracts" : null, branch: n.branch?.id });

const account = (path = "", query: Record<string, string> = {}) => () => withQuery(`${ACCOUNT}${path ? `/${path}` : ""}`, query);

const center = (query: Record<string, string> = {}) => () => withQuery(NOTIFICATIONS_HREF, query);

const e = (
  category: NotificationCategory,
  icon: NotificationIcon,
  tone: NotificationToneName,
  href: CatalogEntry["href"],
  groups = false,
  extra: Pick<CatalogEntry, "self" | "people" | "countParam"> = {},
): CatalogEntry => ({ category, icon, tone, href, groups, ...extra });

const param = (n: AppNotification, key: string): string | null => {
  const value = n.params[key];

  return typeof value === "string" && value ? value : null;
};

/*
 * A step-based approval (step = hr / manager)
 * opens the list on that stage's tab.
 */
const stageStatus = (n: AppNotification) => (param(n, "step") === "manager" ? "pending_manager" : "pending_hr");

/*
 * monthly_sheet.pending stands for every sheet
 * of a branch and month at one step (entity id
 * "branch:period:step"): the branch's sheets
 * for that month, on the step's tab.
 */
const monthlySheets = (n: AppNotification) => {
  const [branchFromId] = (n.entity?.id ?? "").split(":");

  return withQuery(`${RESTAURANT}/attendance/monthly-sheets`, {
    period: param(n, "period"),
    branch: n.branch?.id ?? (branchFromId || null),
    tab: param(n, "step") === "hr" ? "manager_approved" : "draft",
  });
};

export const NOTIFICATION_CATALOG: Record<string, CatalogEntry> = {
  // ---------- leaves (N-1, live) ----------
  "leave.pending_hr": e("approvals", "leave", "warning", restaurantList("attendance/leave-requests", { status: "pending_hr" }), true),
  "leave.pending_manager": e("approvals", "leave", "warning", restaurantList("attendance/leave-requests", { status: "pending_manager" }), true),
  "leave.approved": e("my_requests", "leaveDone", "success", account("requests", { view: "leaves" })),
  "leave.rejected": e("my_requests", "leaveRejected", "danger", account("requests", { view: "leaves" })),
  "leave.converted_to_deduction": e("my_requests", "leave", "warning", account("requests", { view: "leaves" })),

  // ---------- my requests (N-2) ----------
  "short_leave.approved": e("my_requests", "shortLeave", "success", account("requests", { view: "short" })),
  "short_leave.rejected": e("my_requests", "shortLeave", "danger", account("requests", { view: "short" })),
  "correction.approved": e("my_requests", "correction", "success", account("attendance", { view: "corrections" })),
  "correction.rejected": e("my_requests", "correction", "danger", account("attendance", { view: "corrections" })),
  "swap.requested_to_me": e("my_requests", "swap", "warning", account("requests", { view: "swaps" }), false, { people: ["requester_name"] }),
  "swap.peer_accepted": e("my_requests", "swap", "success", account("requests", { view: "swaps" }), false, { people: ["target_name"] }),
  "swap.peer_rejected": e("my_requests", "swap", "danger", account("requests", { view: "swaps" }), false, { people: ["target_name"] }),
  "swap.approved": e("my_requests", "swap", "success", account("requests", { view: "swaps" })),
  "swap.rejected": e("my_requests", "swap", "danger", account("requests", { view: "swaps" })),
  "swap.cancelled": e("my_requests", "swap", "neutral", account("requests", { view: "swaps" }), false, { people: ["requester_name"] }),
  "advance.approved": e("my_requests", "advance", "success", account("advances")),
  "advance.rejected": e("my_requests", "advance", "danger", account("advances")),
  "advance.disbursed": e("my_requests", "advance", "success", account("advances")),

  // ---------- pay (N-2) ----------
  "advance.installment_deducted": e("payroll", "advance", "info", account("advances")),
  "discipline.penalty_applied": e("payroll", "discipline", "danger", account("requests", { view: "discipline" })),
  "discipline.incentive_added": e("payroll", "incentive", "success", account("requests", { view: "discipline" })),
  "payroll.payslip_ready": e("payroll", "payslip", "success", account("payslips")),
  "payroll.pending_approval": e("approvals", "payroll", "warning", restaurantItem("hr/payroll"), true),
  "payroll.returned": e("payroll", "payroll", "warning", restaurantItem("hr/payroll")),
  "payroll.approved": e("payroll", "payroll", "success", restaurantItem("hr/payroll")),
  "payroll.calculation_problem": e("payroll", "payrollProblem", "danger", restaurantItem("hr/payroll")),
  "payroll.bank_file_ready": e("payroll", "payroll", "info", restaurantItem("hr/payroll")),

  // ---------- reviews (N-2) ----------
  "performance.review_received": e("performance", "review", "warning", account("requests", { view: "reviews" }), false, { people: ["reviewer_name"] }),
  // To the reviewer: names the employee who read it.
  "performance.acknowledged": e("performance", "review", "success", restaurantItem("hr/performance-reviews"), false, { self: false }),

  // ---------- attendance (N-2 / N-5) ----------
  "attendance.absence_recorded": e("attendance", "absence", "warning", account("attendance")),
  "attendance.late_today": e("attendance", "attendance", "info", account("attendance")),
  "attendance.monthly_sheet_ready": e("attendance", "sheet", "info", (n) => withQuery(`${ACCOUNT}/attendance`, { view: "monthly", period: param(n, "period") })),
  "attendance.shift_changed": e("attendance", "shift", "info", account("schedule")),
  "attendance.shift_assigned": e("attendance", "shift", "info", account("schedule"), true),
  // To the employee: the shift and the punch are theirs.
  "attendance.shift_starting": e("attendance", "shift", "warning", account(), false, { self: true }),
  "attendance.missing_checkout": e("attendance", "attendance", "warning", account("attendance"), false, { self: true }),
  // To the branch manager, grouped per branch and day: that day's attendance.
  "attendance.absent_today": e(
    "attendance",
    "absence",
    "warning",
    (n) => withQuery(`${RESTAURANT}/attendance/daily`, { branch: n.branch?.id, from: param(n, "date"), to: param(n, "date") }),
    true,
  ),

  // ---------- approvals (N-2 / N-3) ----------
  "short_leave.pending": e("approvals", "shortLeave", "warning", (n) => restaurantList("attendance/short-leaves", { status: stageStatus(n) })(n), true),
  "correction.pending": e("approvals", "correction", "warning", restaurantList("attendance/corrections"), true),
  "overtime.pending": e("approvals", "overtime", "warning", restaurantList("attendance/overtime"), true),
  "swap.pending_manager": e("approvals", "swap", "warning", restaurantList("attendance/shift-swaps"), true, { people: ["requester_name", "target_name"] }),
  "advance.pending_manager": e("approvals", "advance", "warning", restaurantItem("hr/advances"), true),
  "advance.pending_hr": e("approvals", "advance", "warning", restaurantItem("hr/advances"), true),
  "advance.pending_disbursement": e("approvals", "advance", "warning", restaurantItem("hr/advances"), true),
  "discipline.pending": e("approvals", "discipline", "warning", restaurantList("hr/disciplinary-actions"), true),
  "monthly_sheet.pending": e("approvals", "sheet", "warning", monthlySheets, true, { countParam: "count" }),
  "journal_entry.pending": e("approvals", "accounting", "warning", restaurantItem("accounting/journal-entries"), true),
  "journal_entry.approved": e("accounting", "accounting", "success", restaurantItem("accounting/journal-entries")),
  "journal_entry.rejected": e("accounting", "accounting", "danger", restaurantItem("accounting/journal-entries")),
  "inventory.count_pending": e("approvals", "count", "warning", restaurantItem("inventory/counts"), true),
  "inventory.voucher_pending": e("approvals", "voucher", "warning", restaurantItem("inventory/vouchers"), true),
  // APR §5: the one who sent it hears it came back (it's editable again)
  "inventory.voucher_rejected": e("my_requests", "voucher", "danger", restaurantItem("inventory/vouchers")),
  "inventory.count_rejected": e("my_requests", "count", "danger", restaurantItem("inventory/counts")),
  "transfer.pending_approval": e("approvals", "transfer", "warning", restaurantItem("inventory/transfers"), true),
  // TAX v2.1 §14: a tax-free invoice to decide; the requester hears back
  "tax.exemption_pending": e("approvals", "approval", "warning", restaurantList("tax/exemptions", { status: "pending_approval" }), true),
  "tax.exemption_approved": e("my_requests", "approval", "success", restaurantList("tax/exemptions")),
  "tax.exemption_rejected": e("my_requests", "approval", "danger", restaurantList("tax/exemptions")),
  "approvals.overdue_digest": e("approvals", "digest", "warning", center({ tab: "waiting" }), false, { countParam: "count" }),

  // ---------- documents & HR (N-2 / N-5) ----------
  "documents.my_expiring": e("documents", "document", "warning", account(), false, { self: true }),
  "documents.expiring": e("documents", "document", "warning", hrAlerts("documents"), true),
  "documents.expired": e("documents", "document", "danger", hrAlerts("documents"), true),
  "documents.contract_ending": e("documents", "contract", "warning", hrAlerts("contracts"), true),
  "hr.probation_ending": e("documents", "contract", "warning", hrAlerts("contracts"), true),
  "hr.user_not_linked": e("documents", "user", "info", restaurantItem("hr/employees")),

  // ---------- inventory & transfers (N-3) ----------
  "inventory.reorder_needed": e("inventory", "inventory", "warning", restaurantPage("inventory/reorder-alerts"), true),
  "inventory.out_of_stock": e("inventory", "outOfStock", "danger", restaurantPage("inventory/reorder-alerts"), true),
  "inventory.batch_expiring": e("inventory", "batch", "warning", restaurantItem("inventory/batches"), true),
  "inventory.batch_expired": e("inventory", "batch", "danger", restaurantItem("inventory/batches"), true),
  "inventory.warehouse_frozen": e("inventory", "warehouse", "info", restaurantItem("inventory/warehouses")),
  // Several on their way → the goods in transit.
  "transfer.shipped_to_me": e(
    "transfers",
    "transfer",
    "warning",
    (n) => (n.groupCount > 1 ? withQuery(`${RESTAURANT}/inventory/transfers/in-transit`, { branch: n.branch?.id }) : restaurantItem("inventory/transfers")(n)),
    true,
  ),
  "transfer.approved": e("transfers", "transfer", "success", restaurantItem("inventory/transfers")),
  "transfer.rejected": e("transfers", "transfer", "danger", restaurantItem("inventory/transfers")),
  "transfer.received": e("transfers", "transfer", "success", restaurantItem("inventory/transfers")),
  "transfer.variance_to_classify": e("transfers", "transfer", "warning", restaurantItem("inventory/transfers")),
  "transfer.recalled": e("transfers", "transfer", "neutral", restaurantItem("inventory/transfers")),
  "transfer.reversed": e("transfers", "transfer", "neutral", restaurantItem("inventory/transfers")),

  // ---------- accounting (N-3 / N-5) ----------
  "accounting.period_closing": e("accounting", "accounting", "info", restaurantPage("accounting/periods")),
  "accounting.period_closed": e("accounting", "accounting", "info", restaurantPage("accounting/periods")),
  // ACC-FX §5: rates couldn't be fetched / a currency has no rate today
  "accounting.fx_fetch_failed": e("accounting", "accounting", "danger", restaurantPage("accounting/exchange-rates")),
  "accounting.fx_rate_missing": e("accounting", "accounting", "warning", restaurantPage("accounting/exchange-rates")),
  "accounting.mapping_missing": e("accounting", "accounting", "danger", restaurantPage("accounting/mappings")),

  // ---------- security (N-3) ----------
  "security.new_login": e("security", "login", "danger", account("security")),
  "security.password_changed": e("security", "security", "danger", account("security")),
  "security.mfa_enabled": e("security", "security", "success", account("security")),
  "security.mfa_disabled": e("security", "security", "danger", account("security")),
  "security.role_assigned": e("security", "role", "info", () => "/apps"),
  "security.role_revoked": e("security", "role", "neutral", () => "/apps"),
  // To the locked user (their own security page) and to the admins (the user).
  "security.account_locked": e(
    "security",
    "user",
    "danger",
    (n, viewerId) => (viewerId && n.entity?.id === viewerId ? `${ACCOUNT}/security` : restaurantItem("security/users")(n)),
    false,
    { people: ["full_name"] },
  ),
  "security.user_created": e("security", "user", "info", restaurantItem("security/users"), false, { people: ["full_name"] }),
  "security.role_changed": e("security", "role", "info", restaurantItem("security/roles")),

  // ---------- announcements (N-5) ----------
  "announcement.published": e("announcements", "announcement", "brand", center()),
};

export const NOTIFICATION_TYPES = Object.keys(NOTIFICATION_CATALOG);

/*
 * The look of each category, for unknown
 * types and the filter / settings rows.
 */
export const CATEGORY_LOOK: Record<NotificationCategory, { icon: NotificationIcon; tone: NotificationToneName }> = {
  approvals: { icon: "approval", tone: "warning" },
  my_requests: { icon: "leave", tone: "brand" },
  attendance: { icon: "attendance", tone: "info" },
  payroll: { icon: "payslip", tone: "success" },
  performance: { icon: "review", tone: "brand" },
  documents: { icon: "document", tone: "warning" },
  inventory: { icon: "inventory", tone: "info" },
  transfers: { icon: "transfer", tone: "info" },
  accounting: { icon: "accounting", tone: "neutral" },
  security: { icon: "security", tone: "danger" },
  announcements: { icon: "announcement", tone: "brand" },
};

export function catalogEntry(type: string): CatalogEntry | null {
  return NOTIFICATION_CATALOG[type] ?? null;
}

/*
 * Where the notification opens. Unknown types
 * open the notification centre.
 */
export function notificationHref(n: AppNotification, viewerId?: string | null): string {
  return catalogEntry(n.type)?.href(n, viewerId) ?? NOTIFICATIONS_HREF;
}

/*
 * How many things the notification stands for:
 * its own count param (monthly sheets) or the
 * group's count.
 */
export function notificationCount(n: Pick<AppNotification, "type" | "params" | "groupCount">): number {
  const key = catalogEntry(n.type)?.countParam;
  const value = key ? Number(n.params[key]) : Number.NaN;

  return Number.isInteger(value) && value >= 1 ? value : n.groupCount;
}

const SELF_CATEGORIES: readonly NotificationCategory[] = ["my_requests", "payroll", "performance", "security"];

/*
 * About my own thing, so the employee named in
 * the params is me (see CatalogEntry.self).
 */
export function isAboutMe(n: Pick<AppNotification, "type" | "category">): boolean {
  return catalogEntry(n.type)?.self ?? SELF_CATEGORIES.includes(n.category);
}

export function notificationLook(n: Pick<AppNotification, "type" | "category" | "priority" | "resolved">): {
  icon: NotificationIcon;
  tone: NotificationToneName;
} {
  const entry = catalogEntry(n.type);
  const look = entry ?? CATEGORY_LOOK[n.category] ?? CATEGORY_LOOK.announcements;

  if (n.resolved) {
    return { icon: look.icon, tone: "neutral" };
  }

  return {
    icon: look.icon,
    tone: n.priority === "urgent" ? "danger" : look.tone,
  };
}

/*
 * "leave.pending_hr" → the i18n key base
 * "types.leave.pending_hr".
 */
export function typeKey(type: string): string {
  return `types.${type}`;
}
