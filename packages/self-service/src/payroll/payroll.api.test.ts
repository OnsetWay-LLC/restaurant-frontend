import { afterEach, describe, expect, it, vi } from "vitest";

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
const put = vi.hoisted(() => vi.fn());

vi.mock("@onsetway/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@onsetway/api-client")>()),
  getApiClient: () => ({ get, post, put }),
}));

import {
  addSsRate,
  calculateRun,
  createRun,
  downloadBankFile,
  getBankSummary,
  getEndOfService,
  listLines,
  listMyPayslips,
  listRuns,
  runAction,
  updatePayrollSettings,
} from "./payroll.api";

const run = { id: "r1", period_month: "2026-09-01", status: "draft", created_at: "2026-10-01T00:00:00Z" };

afterEach(() => {
  get.mockReset();
  post.mockReset();
  put.mockReset();
});

describe("payroll API — only the contract's fields (HR v1.1 §10)", () => {
  it("runs: year and status only, newest month first", async () => {
    get.mockResolvedValue({ data: [run, { ...run, id: "r2", period_month: "2026-10-01" }] });

    const rows = await listRuns({ year: 2026 });

    expect(get).toHaveBeenCalledWith("/hr/payroll-runs", { params: { year: 2026, status: undefined } });
    expect(rows.map((r) => r.id)).toEqual(["r2", "r1"]);
  });

  it("create: { period } only", async () => {
    post.mockResolvedValue({ data: run });

    await createRun("2026-09");

    expect(post).toHaveBeenCalledWith("/hr/payroll-runs", { period: "2026-09" });
  });

  it("lines: branch_id, search, page, limit — an empty search isn't sent", async () => {
    get.mockResolvedValue({ data: { items: [], total: 0, page: 1, limit: 25 } });

    await listLines("r1", { search: "", page: 2, limit: 25 });

    expect(get).toHaveBeenCalledWith("/hr/payroll-runs/r1/lines", { params: { branch_id: undefined, search: undefined, page: 2, limit: 25 } });
  });

  it("calculate returns the run, how many lines and the warnings", async () => {
    post.mockResolvedValue({ data: { run, lines_calculated: 3, warnings: [{ employee_id: "e3", employee_code: "EMP-00003", code: "MISSING_BANK_IBAN" }] } });

    const result = await calculateRun("r1");

    expect(post).toHaveBeenCalledWith("/hr/payroll-runs/r1/actions/calculate");
    expect(result.linesCalculated).toBe(3);
    expect(result.warnings).toEqual([{ employeeId: "e3", employeeCode: "EMP-00003", code: "MISSING_BANK_IBAN" }]);
  });

  it("send back carries { reason }; the other actions no body", async () => {
    post.mockResolvedValue({ data: run });

    await runAction("r1", "reject", "Wrong overtime");
    await runAction("r1", "approve");
    await runAction("r1", "submit");
    await runAction("r1", "cancel");

    expect(post.mock.calls).toEqual([
      ["/hr/payroll-runs/r1/actions/reject", { reason: "Wrong overtime" }],
      ["/hr/payroll-runs/r1/actions/approve", undefined],
      ["/hr/payroll-runs/r1/actions/submit", undefined],
      ["/hr/payroll-runs/r1/actions/cancel", undefined],
    ]);
  });

  it("bank file: summary, then the CSV as a Blob with its name", async () => {
    get.mockResolvedValueOnce({ data: { filename: "payroll-2026-09.csv", included: 1, total_amount: "674.17", exceptions: [{ employee_id: "e3", employee_code: "EMP-00003", full_name: "Omar", net_pay: "556.00" }] } });

    const summary = await getBankSummary("r1");

    expect(get).toHaveBeenLastCalledWith("/hr/payroll-runs/r1/bank-file/summary");
    expect(summary).toEqual({ filename: "payroll-2026-09.csv", included: 1, total: 674.17, exceptions: [{ employeeId: "e3", employeeCode: "EMP-00003", name: "Omar", net: 556 }] });

    const blob = new Blob(["x"]);

    get.mockResolvedValueOnce({ data: blob, headers: { "content-disposition": 'attachment; filename="payroll-2026-09.csv"' } });

    const file = await downloadBankFile("r1", "fallback.csv");

    expect(get).toHaveBeenLastCalledWith("/hr/payroll-runs/r1/bank-file", { responseType: "blob" });
    expect(file).toEqual({ blob, filename: "payroll-2026-09.csv" });
  });

  it("my payslips: year only", async () => {
    get.mockResolvedValue({ data: [] });

    await listMyPayslips(2026);

    expect(get).toHaveBeenCalledWith("/hr/me/payslips", { params: { year: 2026 } });
  });

  it("end of service: as_of only when chosen", async () => {
    get.mockResolvedValue({ data: { employee_id: "e" } });

    await getEndOfService("e1");
    await getEndOfService("e1", "2026-12-31");

    expect(get.mock.calls).toEqual([
      ["/hr/employees/e1/end-of-service", { params: { as_of: undefined } }],
      ["/hr/employees/e1/end-of-service", { params: { as_of: "2026-12-31" } }],
    ]);
  });

  it("settings PUT and a new social security rate POST", async () => {
    put.mockResolvedValue({ data: { id: 1, day_divisor: 26, hours_per_day: "8.00", updated_by: null, updated_at: null } });
    post.mockResolvedValue({ data: {} });

    await updatePayrollSettings({ day_divisor: 26 });
    await addSsRate({ effective_from: "2027-01-01", employee_rate: 7.5, employer_rate: 14.25 });

    expect(put).toHaveBeenCalledWith("/hr/payroll-settings", { day_divisor: 26 });
    expect(post).toHaveBeenCalledWith("/hr/social-security-rates", { effective_from: "2027-01-01", employee_rate: 7.5, employer_rate: 14.25 });
  });
});
