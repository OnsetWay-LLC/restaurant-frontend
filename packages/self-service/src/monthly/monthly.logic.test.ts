import { describe, expect, it } from "vitest";

import {
  attendancePercent,
  countByTab,
  lastDayOf,
  mapSheet,
  myPendingItems,
  periodEnded,
  sheetActions,
  sheetBlockers,
  sheetTab,
} from "./monthly-logic";
import type { MonthlySheetDto } from "./monthly.types";

const dto: MonthlySheetDto = {
  id: "s1",
  employee_id: "e1",
  employee_code: "EMP-00002",
  employee_full_name: "Ahmad Saleh",
  branch_id: "b1",
  period_month: "2026-09-01",
  status: "draft",
  scheduled_days: 26,
  worked_days: 24,
  net_minutes: 11520,
  late_days: 2,
  late_minutes: 25,
  early_leave_minutes: 0,
  approved_overtime_minutes: 120,
  approved_overtime_weighted_minutes: "180.00",
  absence_days: 1,
  paid_leave_days: "1.00",
  unpaid_leave_days: "0.00",
  short_leave_minutes: 0,
  incomplete_days: 2,
  manager_approved_by: null,
  hr_approved_by: null,
  rejection_reason: null,
  pending: { corrections: 1, overtime: 0, leaves: 2, short_leaves: 0 },
};

describe("mapSheet", () => {
  it("numbers, the month as YYYY-MM, who approved", () => {
    const sheet = mapSheet(dto);

    expect(sheet.period).toBe("2026-09");
    expect(sheet.overtimeWeighted).toBe(180);
    expect(sheet.paidLeaveDays).toBe(1);
    expect(sheet.managerApproved).toBe(false);
    expect(sheet.pending).toEqual({ corrections: 1, overtime: 0, leaves: 2, shortLeaves: 0 });
    expect(sheet.days).toEqual([]);
  });

  it("the list has no 'pending'", () => {
    expect(mapSheet({ ...dto, pending: undefined }).pending).toBeNull();
  });
});

describe("tabs", () => {
  it("a draft HR sent back is 'returned'", () => {
    expect(sheetTab({ status: "draft", rejectionReason: null })).toBe("draft");
    expect(sheetTab({ status: "draft", rejectionReason: "Wrong overtime" })).toBe("returned");
    expect(sheetTab({ status: "manager_approved", rejectionReason: null })).toBe("manager_approved");
    expect(sheetTab({ status: "approved", rejectionReason: null })).toBe("approved");
  });

  it("counts each tab", () => {
    expect(
      countByTab([
        { status: "draft", rejectionReason: null },
        { status: "draft", rejectionReason: "x" },
        { status: "manager_approved", rejectionReason: null },
        { status: "approved", rejectionReason: null },
        { status: "approved", rejectionReason: null },
      ]),
    ).toEqual({ draft: 1, returned: 1, manager_approved: 1, approved: 2 });
  });
});

describe("sheetActions", () => {
  const all = { approve: true, hrApprove: true };

  it("draft → the manager approves", () => {
    expect(sheetActions({ status: "draft" }, all)).toEqual({ managerApprove: true, hrApprove: false, reject: false });
    expect(sheetActions({ status: "draft" }, { approve: false, hrApprove: true }).managerApprove).toBe(false);
  });

  it("manager approved → HR approves (locks) or sends back", () => {
    expect(sheetActions({ status: "manager_approved" }, all)).toEqual({ managerApprove: false, hrApprove: true, reject: true });
    expect(sheetActions({ status: "manager_approved" }, { approve: true, hrApprove: false })).toEqual({ managerApprove: false, hrApprove: false, reject: false });
  });

  it("approved → locked, nothing to do", () => {
    expect(sheetActions({ status: "approved" }, all)).toEqual({ managerApprove: false, hrApprove: false, reject: false });
  });
});

describe("periodEnded", () => {
  it("only after the month's last day", () => {
    expect(periodEnded("2026-09", "2026-09-30")).toBe(false);
    expect(periodEnded("2026-09", "2026-10-01")).toBe(true);
    expect(periodEnded("2025-12", "2026-01-01")).toBe(true);
  });
});

describe("lastDayOf", () => {
  it("knows month lengths and leap years", () => {
    expect(lastDayOf("2026-09")).toBe("2026-09-30");
    expect(lastDayOf("2026-02")).toBe("2026-02-28");
    expect(lastDayOf("2028-02")).toBe("2028-02-29");
    expect(lastDayOf("2026-12")).toBe("2026-12-31");
  });
});

describe("sheetBlockers", () => {
  it("each pending kind with its screen, then the incomplete days on the daily screen", () => {
    const blockers = sheetBlockers(mapSheet(dto), "2026-09-30");

    expect(blockers.map((b) => [b.key, b.count])).toEqual([
      ["corrections", 1],
      ["leaves", 2],
      ["incomplete", 2],
    ]);
    expect(blockers[0]?.href).toBe("/attendance/corrections");
    expect(blockers[2]?.href).toBe("/attendance/daily?from=2026-09-01&to=2026-09-30&review=1&employee=e1");
  });

  it("nothing in the way → empty", () => {
    expect(sheetBlockers({ ...mapSheet(dto), incompleteDays: 0, pending: { corrections: 0, overtime: 0, leaves: 0, shortLeaves: 0 } }, "2026-09-30")).toEqual([]);
  });
});

describe("attendancePercent", () => {
  it("worked of scheduled, 0 without a schedule", () => {
    expect(attendancePercent({ scheduledDays: 26, workedDays: 24 })).toBe(92);
    expect(attendancePercent({ scheduledDays: 0, workedDays: 3 })).toBe(0);
  });
});

describe("myPendingItems (my own sheet)", () => {
  it("what is still open: waiting requests and days missing a punch, no links", () => {
    expect(myPendingItems(mapSheet(dto))).toEqual([
      { key: "corrections", count: 1 },
      { key: "leaves", count: 2 },
      { key: "incomplete", count: 2 },
    ]);
  });

  it("nothing open on a final (approved) sheet", () => {
    expect(myPendingItems(mapSheet({ ...dto, status: "approved" }))).toEqual([]);
  });

  it("nothing open when everything is settled", () => {
    expect(myPendingItems(mapSheet({ ...dto, incomplete_days: 0, pending: { corrections: 0, overtime: 0, leaves: 0, short_leaves: 0 } }))).toEqual([]);
  });
});
