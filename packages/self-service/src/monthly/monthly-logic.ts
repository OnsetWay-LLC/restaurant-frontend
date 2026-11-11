import {
  mapSummary,
} from "../attendance/attendance-logic";

import type {
  MonthlySheet,
  MonthlySheetDto,
} from "./monthly.types";

export function mapSheet(dto: MonthlySheetDto): MonthlySheet {
  return {
    id: dto.id,
    employeeId: dto.employee_id ?? "",
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id ?? "",
    period: dto.period_month.slice(0, 7),
    status: dto.status,
    scheduledDays: dto.scheduled_days,
    workedDays: dto.worked_days,
    net: dto.net_minutes,
    lateDays: dto.late_days,
    late: dto.late_minutes,
    earlyLeave: dto.early_leave_minutes,
    overtime: dto.approved_overtime_minutes,
    overtimeWeighted: Number(dto.approved_overtime_weighted_minutes),
    absenceDays: dto.absence_days,
    paidLeaveDays: Number(dto.paid_leave_days),
    unpaidLeaveDays: Number(dto.unpaid_leave_days),
    shortLeave: dto.short_leave_minutes,
    incompleteDays: dto.incomplete_days,
    managerApproved: Boolean(dto.manager_approved_by),
    managerApprovedAt: dto.manager_approved_at ?? null,
    hrApproved: Boolean(dto.hr_approved_by),
    hrApprovedAt: dto.hr_approved_at ?? null,
    rejectionReason: dto.rejection_reason,
    zeroWorkReason: dto.zero_work_reason ?? null,
    days: (dto.days ?? []).map(mapSummary),
    pending: dto.pending
      ? {
          corrections: dto.pending.corrections,
          overtime: dto.pending.overtime,
          leaves: dto.pending.leaves,
          shortLeaves: dto.pending.short_leaves,
        }
      : null,
  };
}

// ---------- tabs ----------
/*
 * What the list's tabs show: a sheet HR sent
 * back is a draft with a reason, kept apart
 * so the manager sees it first.
 */
export type SheetTab = "draft" | "returned" | "manager_approved" | "approved";

export const SHEET_TABS: readonly SheetTab[] = ["draft", "returned", "manager_approved", "approved"];

export function sheetTab(sheet: Pick<MonthlySheet, "status" | "rejectionReason">): SheetTab {
  if (sheet.status === "draft" && sheet.rejectionReason) return "returned";

  return sheet.status;
}

export function countByTab(sheets: readonly Pick<MonthlySheet, "status" | "rejectionReason">[]): Record<SheetTab, number> {
  const counts: Record<SheetTab, number> = { draft: 0, returned: 0, manager_approved: 0, approved: 0 };

  for (const sheet of sheets) counts[sheetTab(sheet)] += 1;

  return counts;
}

export const SHEET_TONE: Record<SheetTab, "pending" | "info" | "success" | "error"> = {
  draft: "pending",
  returned: "error",
  manager_approved: "info",
  approved: "success",
};

// ---------- who can do what ----------
/*
 * - draft            → manager approve
 * - manager_approved → HR approve (locks
 *   the month) / HR reject (back to draft)
 * - approved         → nothing
 */
export function sheetActions(
  sheet: Pick<MonthlySheet, "status">,
  perms: { approve: boolean; hrApprove: boolean },
) {
  return {
    managerApprove: sheet.status === "draft" && perms.approve,
    hrApprove: sheet.status === "manager_approved" && perms.hrApprove,
    reject: sheet.status === "manager_approved" && perms.hrApprove,
  };
}

/*
 * Approving waits for the month's last day
 * (PERIOD_NOT_ENDED).
 */
export function periodEnded(period: string, today: string): boolean {
  return today.slice(0, 7) > period;
}

// ---------- what stops the approval ----------
export type BlockerKey = "corrections" | "overtime" | "leaves" | "shortLeaves" | "incomplete";

export interface Blocker {
  key: BlockerKey;
  count: number;
  /*
   * The screen that settles it (Restaurant
   * app paths).
   */
  href: string;
}

const BLOCKER_HREF: Record<BlockerKey, string> = {
  corrections: "/attendance/corrections",
  overtime: "/attendance/overtime",
  leaves: "/attendance/leave-requests",
  shortLeaves: "/attendance/short-leaves",
  incomplete: "/attendance/daily",
};

/*
 * Everything the server would refuse the
 * approval for (PENDING_ITEMS_PRESENT,
 * INCOMPLETE_DAYS_PRESENT), each with where
 * to fix it. Incomplete days open the daily
 * screen on this employee and month, "needs
 * review" only.
 */
export function sheetBlockers(
  sheet: Pick<MonthlySheet, "employeeId" | "period" | "incompleteDays" | "pending">,
  lastDay: string,
): Blocker[] {
  const blockers: Blocker[] = [];
  const pending = sheet.pending;

  if (pending) {
    for (const key of ["corrections", "overtime", "leaves", "shortLeaves"] as const) {
      if (pending[key] > 0) blockers.push({ key, count: pending[key], href: BLOCKER_HREF[key] });
    }
  }

  if (sheet.incompleteDays > 0) {
    const params = new URLSearchParams({ from: `${sheet.period}-01`, to: lastDay, review: "1" });

    if (sheet.employeeId) params.set("employee", sheet.employeeId);

    blockers.push({ key: "incomplete", count: sheet.incompleteDays, href: `${BLOCKER_HREF.incomplete}?${params.toString()}` });
  }

  return blockers;
}

/*
 * "2026-02" → "2026-02-28".
 */
export function lastDayOf(period: string): string {
  const [year, month] = period.split("-").map(Number);
  const day = new Date(Date.UTC(year, month, 0)).getUTCDate();

  return `${period}-${String(day).padStart(2, "0")}`;
}

/*
 * Share of scheduled days worked (0–100) for
 * the attendance bar.
 */
export function attendancePercent(sheet: Pick<MonthlySheet, "scheduledDays" | "workedDays">): number {
  if (sheet.scheduledDays <= 0) return 0;

  return Math.max(0, Math.min(100, Math.round((sheet.workedDays / sheet.scheduledDays) * 100)));
}

/*
 * The employee's own sheet: what is still
 * open in that month (requests waiting for a
 * decision, days missing a punch) — the
 * figures may still change until it's done.
 */
export function myPendingItems(sheet: Pick<MonthlySheet, "employeeId" | "period" | "incompleteDays" | "pending" | "status">): { key: BlockerKey; count: number }[] {
  if (sheet.status === "approved") return [];

  return sheetBlockers(sheet, lastDayOf(sheet.period)).map(({ key, count }) => ({ key, count }));
}
