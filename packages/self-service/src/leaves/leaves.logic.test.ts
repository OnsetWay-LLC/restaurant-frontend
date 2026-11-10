import { describe, expect, it } from "vitest";

import {
  absenceRunSchema,
  adjustSchema,
  balancePercent,
  buildLeaveTypeBody,
  canCancelMine,
  leaveActions,
  leaveRequestSchema,
  leaveTypeSchema,
  mapLeaveRequest,
  mapShortLeave,
  minutesBetween,
  periodSchema,
  previousPeriod,
  shortLeaveSchema,
  tiersSchema,
  toLeaveRequest,
  toLeaveTypeForm,
  toShortLeaveRequest,
  toTiersRequest,
} from "./leave-logic";

import type { LeaveRequestDto, LeaveType } from "./leaves.types";

const ALL = { hrApprove: true, managerApprove: true, approveExcess: true };

const issues = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  result.success ? {} : Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join("."), issue.message]));

describe("who can do what on a request", () => {
  it("waiting for HR → only HR decides", () => {
    expect(leaveActions({ status: "pending_hr" }, ALL, "2026-10-11")).toMatchObject({ hr: true, manager: false });
    expect(leaveActions({ status: "pending_hr" }, { ...ALL, hrApprove: false }, "2026-10-11")).toMatchObject({ hr: false, manager: false });
  });

  it("waiting for the manager → only the manager decides", () => {
    expect(leaveActions({ status: "pending_manager" }, ALL, "2026-10-11")).toMatchObject({ hr: false, manager: true });
  });

  it("above the balance: the manager needs approve_excess (blocked, not hidden)", () => {
    const row = { status: "pending_manager" as const, excess: 2 };

    expect(leaveActions(row, ALL, "2026-10-11")).toMatchObject({ manager: true, excess: true, excessBlocked: false });
    expect(leaveActions(row, { ...ALL, approveExcess: false }, "2026-10-11")).toMatchObject({ manager: true, excessBlocked: true });
  });

  it("HR cancels an approved leave only before it starts", () => {
    expect(leaveActions({ status: "approved", startDate: "2026-10-20" }, ALL, "2026-10-11").cancelApproved).toBe(true);
    expect(leaveActions({ status: "approved", startDate: "2026-10-11" }, ALL, "2026-10-11").cancelApproved).toBe(false);
    expect(leaveActions({ status: "approved", startDate: "2026-10-20" }, { ...ALL, hrApprove: false }, "2026-10-11").cancelApproved).toBe(false);
  });

  it("the employee cancels only while it's waiting", () => {
    expect(canCancelMine("pending_hr")).toBe(true);
    expect(canCancelMine("pending_manager")).toBe(true);
    expect(canCancelMine("approved")).toBe(false);
    expect(canCancelMine("rejected")).toBe(false);
  });
});

describe("leave request form", () => {
  const base = { employeeId: "", typeId: "t1", startDate: "2026-10-12", endDate: "2026-10-14", reason: "" };

  it("valid range", () => {
    expect(leaveRequestSchema().safeParse(base).success).toBe(true);
  });

  it("type required, end not before start, one year only", () => {
    expect(issues(leaveRequestSchema().safeParse({ ...base, typeId: "" }))).toMatchObject({ typeId: "form.typeRequired" });
    expect(issues(leaveRequestSchema().safeParse({ ...base, endDate: "2026-10-11" }))).toMatchObject({ endDate: "form.endBeforeStart" });
    expect(issues(leaveRequestSchema().safeParse({ ...base, startDate: "2026-12-30", endDate: "2027-01-02" }))).toMatchObject({ endDate: "form.crossesYear" });
  });

  it("on behalf: the employee is required and sent", () => {
    expect(issues(leaveRequestSchema(true).safeParse(base))).toMatchObject({ employeeId: "form.employeeRequired" });
    expect(toLeaveRequest({ ...base, employeeId: "e1", reason: "  family  " })).toEqual({
      leave_type_id: "t1",
      start_date: "2026-10-12",
      end_date: "2026-10-14",
      reason: "family",
      employee_id: "e1",
    });
    expect(toLeaveRequest(base)).not.toHaveProperty("employee_id");
  });
});

describe("short leave form", () => {
  const base = { employeeId: "", date: "2026-10-12", startTime: "10:00", endTime: "12:00", reason: "" };

  it("minutes between two times", () => {
    expect(minutesBetween("10:00", "12:30")).toBe(150);
    expect(minutesBetween("12:00", "10:00")).toBe(-120);
    expect(minutesBetween("bad", "10:00")).toBe(0);
  });

  it("past dates only with the retroactive permission", () => {
    expect(issues(shortLeaveSchema("2026-10-11", false).safeParse({ ...base, date: "2026-10-10" }))).toMatchObject({ date: "form.pastDate" });
    expect(shortLeaveSchema("2026-10-11", true).safeParse({ ...base, date: "2026-10-10" }).success).toBe(true);
  });

  it("end after start, valid times", () => {
    expect(issues(shortLeaveSchema("2026-10-11", false).safeParse({ ...base, endTime: "09:00" }))).toMatchObject({ endTime: "form.endBeforeStartTime" });
    expect(issues(shortLeaveSchema("2026-10-11", false).safeParse({ ...base, startTime: "25:00" }))).toMatchObject({ startTime: "form.timeInvalid" });
    expect(toShortLeaveRequest(base)).toEqual({ request_date: "2026-10-12", start_time: "10:00", end_time: "12:00" });
  });
});

describe("leave types", () => {
  const type: LeaveType = {
    id: "t1", code: "ANNUAL", name: "Annual", paid: true, annualDays: 14, maxConsecutiveDays: null,
    allowExcess: true, conversionTarget: true, countsWeeklyOff: false, system: true, active: true, sortOrder: 10,
    carryOver: { enabled: false, maxDays: null, expiryMonths: 3 },
  };

  it("new type: everything, never the code", () => {
    const body = buildLeaveTypeBody({ ...toLeaveTypeForm(null), name: "Study", annualDays: "5" }, null);

    expect(body).toMatchObject({ name: "Study", annual_days: 5, is_paid: true, max_consecutive_days: null });
    expect(body).not.toHaveProperty("code");
  });

  it("edit: only what changed (no NOTHING_TO_UPDATE noise)", () => {
    const form = toLeaveTypeForm(type);

    expect(buildLeaveTypeBody(form, type)).toEqual({});
    expect(buildLeaveTypeBody({ ...form, annualDays: "21", active: false }, type)).toEqual({ annual_days: 21, is_active: false });
  });

  it("rules: name, 0–365 days, whole max days", () => {
    expect(issues(leaveTypeSchema.safeParse({ ...toLeaveTypeForm(null), name: " ", annualDays: "400", maxConsecutiveDays: "1.5" }))).toMatchObject({
      name: "form.nameRequired",
      annualDays: "form.daysRange",
      maxConsecutiveDays: "form.wholeNumber",
    });
  });
});

describe("balances, absences, month jobs", () => {
  it("balance bar", () => {
    expect(balancePercent({ allocated: 14, available: 7 })).toBe(50);
    expect(balancePercent({ allocated: 0, available: 0 })).toBe(0);
    expect(balancePercent({ allocated: 14, available: -2 })).toBe(0);
  });

  it("a balance can't go below the used days, and needs a reason", () => {
    expect(issues(adjustSchema(5).safeParse({ days: "4", reason: "fix" }))).toMatchObject({ days: "form.belowUsed" });
    expect(issues(adjustSchema(5).safeParse({ days: "10", reason: "" }))).toMatchObject({ reason: "form.reasonRequired" });
  });

  it("absences: up to yesterday", () => {
    expect(issues(absenceRunSchema("2026-10-11").safeParse({ branchId: "b", from: "2026-10-01", to: "2026-10-11" }))).toMatchObject({ to: "form.beforeToday" });
    expect(absenceRunSchema("2026-10-11").safeParse({ branchId: "b", from: "2026-10-01", to: "2026-10-10" }).success).toBe(true);
  });

  it("month jobs: last month by default, never a future month", () => {
    expect(previousPeriod("2026-10-11")).toBe("2026-09");
    expect(previousPeriod("2026-01-05")).toBe("2025-12");
    expect(issues(periodSchema("2026-10-11").safeParse({ branchId: "b", period: "2026-11" }))).toMatchObject({ period: "form.periodFuture" });
  });
});

describe("lateness steps", () => {
  it("unique counts, deduction needs days, sorted when sent", () => {
    const bad = tiersSchema.safeParse({
      tiers: [
        { minOccurrences: "3", penaltyType: "warning", penaltyDays: "" },
        { minOccurrences: "3", penaltyType: "salary_deduction", penaltyDays: "" },
      ],
    });

    expect(issues(bad)).toMatchObject({ "tiers.1.minOccurrences": "form.tierDuplicate", "tiers.1.penaltyDays": "form.penaltyDaysRequired" });

    expect(
      toTiersRequest({
        tiers: [
          { minOccurrences: "7", penaltyType: "salary_deduction", penaltyDays: "1" },
          { minOccurrences: "3", penaltyType: "warning", penaltyDays: "9" },
        ],
      }),
    ).toEqual({
      tiers: [
        { min_occurrences: 3, penalty_type: "warning" },
        { min_occurrences: 7, penalty_type: "salary_deduction", penalty_days: 1 },
      ],
    });
  });
});

describe("DTO → model", () => {
  it("days come as strings", () => {
    const dto = {
      id: "r1", employee_id: "e1", employee_code: "EMP-1", employee_full_name: "Sara", branch_id: "b1",
      leave_type_id: "t1", leave_type_code: "ANNUAL", leave_type_name: "Annual", is_paid: true,
      start_date: "2026-10-12", end_date: "2026-10-16", days_count: "5.00", covered_days: "3.00", excess_days: "2.00",
      status: "pending_manager", reason: null, rejection_reason: null,
      hr_decided_by: "u", hr_decided_at: "2026-10-11T08:00:00Z", manager_decided_by: null, manager_decided_at: null,
    } satisfies LeaveRequestDto;

    expect(mapLeaveRequest(dto)).toMatchObject({ days: 5, covered: 3, excess: 2, status: "pending_manager" });
  });

  it("short leave times are HH:MM", () => {
    expect(
      mapShortLeave({ id: "s1", employee_code: "E", employee_full_name: "S", request_date: "2026-10-12", start_time: "10:00:00", end_time: "12:00:00", minutes: 120, status: "approved", converted_period: null }),
    ).toMatchObject({ startTime: "10:00", endTime: "12:00", minutes: 120, employeeId: "" });
  });
});
