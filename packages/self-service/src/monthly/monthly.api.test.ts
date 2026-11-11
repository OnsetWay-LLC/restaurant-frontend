import { afterEach, describe, expect, it, vi } from "vitest";

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());

vi.mock("@onsetway/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@onsetway/api-client")>()),
  getApiClient: () => ({ get, post }),
}));

import { getMySheet, hrApproveSheet, listSheets, managerApproveSheet } from "./monthly.api";

const row = (name: string) => ({
  id: name,
  employee_code: "EMP-1",
  employee_full_name: name,
  period_month: "2026-09-01",
  status: "draft",
  scheduled_days: 26,
  worked_days: 24,
  net_minutes: 0,
  late_days: 0,
  late_minutes: 0,
  early_leave_minutes: 0,
  approved_overtime_minutes: 0,
  approved_overtime_weighted_minutes: "0.00",
  absence_days: 0,
  paid_leave_days: "0.00",
  unpaid_leave_days: "0.00",
  short_leave_minutes: 0,
  incomplete_days: 0,
  manager_approved_by: null,
  hr_approved_by: null,
  rejection_reason: null,
});

afterEach(() => {
  get.mockReset();
  post.mockReset();
});

describe("approve with a reason (P3 §5)", () => {
  it("sends no body normally, { reason } when asked, and reads zero_work_reason", async () => {
    post.mockResolvedValue({ data: { ...row("Sara"), worked_days: 0, zero_work_reason: "Sick all month" } });

    await managerApproveSheet("s1");
    expect(post).toHaveBeenLastCalledWith("/attendance/monthly-sheets/s1/manager-approve", undefined);

    const sheet = await hrApproveSheet("s1", "Sick all month");

    expect(post).toHaveBeenLastCalledWith("/attendance/monthly-sheets/s1/hr-approve", { reason: "Sick all month" });
    expect(sheet.zeroWorkReason).toBe("Sick all month");
  });
});

describe("listSheets (HR v1.1 §9)", () => {
  it("sends only the contract's query — no page / limit", async () => {
    get.mockResolvedValue({ data: [] });

    await listSheets({ period: "2026-09", branchId: "b1" });

    expect(get).toHaveBeenCalledWith("/attendance/monthly-sheets", {
      params: { period: "2026-09", branch_id: "b1", employee_id: undefined, status: undefined },
    });
  });

  it("reads a plain list or a page, sorted by name", async () => {
    get.mockResolvedValueOnce({ data: [row("Sara"), row("Ahmad")] });
    expect((await listSheets({ period: "2026-09" })).map((s) => s.employeeName)).toEqual(["Ahmad", "Sara"]);

    get.mockResolvedValueOnce({ data: { items: [row("Omar")], total: 1, page: 1, limit: 20 } });
    expect((await listSheets({ period: "2026-09" })).map((s) => s.employeeName)).toEqual(["Omar"]);
  });
});

describe("getMySheet (staff addendum §3)", () => {
  it("asks for my own month — only period", async () => {
    get.mockResolvedValue({ data: null });

    await getMySheet("2026-09");

    expect(get).toHaveBeenCalledWith("/attendance/me/monthly-sheets", { params: { period: "2026-09" } });
  });

  it("null while HR hasn't made the month's sheet", async () => {
    get.mockResolvedValue({ data: null });

    expect(await getMySheet("2026-09")).toBeNull();
  });

  it("the sheet with its days and what's pending", async () => {
    get.mockResolvedValue({
      data: { ...row("Ahmad"), status: "manager_approved", days: [], pending: { corrections: 1, overtime: 0, leaves: 0, short_leaves: 0 } },
    });

    const sheet = await getMySheet("2026-09");

    expect(sheet).toMatchObject({ period: "2026-09", status: "manager_approved", pending: { corrections: 1 } });
  });
});
