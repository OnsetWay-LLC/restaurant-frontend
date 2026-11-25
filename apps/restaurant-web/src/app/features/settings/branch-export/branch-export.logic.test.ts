import {
  describe,
  expect,
  it,
} from "vitest";

import {
  activeJob,
  emptyExportForm,
  exportBody,
  exportProblems,
  formatCount,
  isActive,
  manifestTables,
  progressPercent,
  statusTone,
  toggleFormat,
  toPage,
  type BranchExportJob,
  plainText,
} from "./branch-export-logic";

const job = (over: Partial<BranchExportJob> = {}): BranchExportJob => ({
  id: "j1",
  branch_id: "b1",
  formats: ["xlsx"],
  include_archived: true,
  include_reference_rows: true,
  date_from: null,
  date_to: null,
  note: null,
  status: "completed",
  progress: null,
  ...over,
});

describe("branch export (X1)", () => {
  it("finds the job still waiting or running (409 BRANCH_EXPORT_BUSY)", () => {
    expect(isActive(job({ status: "queued" }))).toBe(true);
    expect(isActive(job({ status: "failed" }))).toBe(false);
    expect(activeJob([job(), job({ id: "j2", status: "running" })])?.id).toBe("j2");
    expect(activeJob([job()])).toBeNull();
  });

  it("turns done/total into a percent", () => {
    expect(progressPercent({ phase: "tables", done: 40, total: 120 })).toBe(33);
    expect(progressPercent({ phase: "schema", done: 0, total: 0 })).toBeNull();
    expect(progressPercent(null)).toBeNull();
    expect(progressPercent({ phase: "tables", done: 130, total: 120 })).toBe(100);
  });

  it("formats bigint counts without losing digits", () => {
    expect(formatCount("53211", "en")).toBe("53,211");
    expect(formatCount("9007199254740993", "en")).toBe("9,007,199,254,740,993");
    expect(formatCount(null, "en")).toBe("—");
  });

  it("validates the start form", () => {
    expect(exportProblems(emptyExportForm())).toEqual({ branch: "branchRequired" });
    expect(exportProblems({ ...emptyExportForm("b1"), formats: [] })).toEqual({ formats: "formatsRequired" });
    expect(exportProblems({ ...emptyExportForm("b1"), dateFrom: "2026-12-31", dateTo: "2026-01-01" })).toEqual({ dateTo: "dateRange" });
    expect(exportProblems({ ...emptyExportForm("b1"), note: "x".repeat(501) })).toEqual({ note: "noteTooLong" });
  });

  it("keeps formats in the contract's order, no repeats", () => {
    expect(toggleFormat(["dat"], "xlsx", true)).toEqual(["xlsx", "dat"]);
    expect(toggleFormat(["xlsx", "csv"], "csv", false)).toEqual(["xlsx"]);
    expect(toggleFormat(["csv"], "csv", true)).toEqual(["csv"]);
  });

  it("sends only what was filled", () => {
    expect(exportBody({ ...emptyExportForm("b1"), formats: ["dat", "xlsx"], note: "  before archive " })).toEqual({
      branch_id: "b1",
      formats: ["xlsx", "dat"],
      include_archived: true,
      include_reference_rows: true,
      note: "before archive",
    });
    expect(exportBody({ ...emptyExportForm("b1"), includeArchived: false, dateFrom: "2026-01-01", dateTo: "2026-12-31" })).toMatchObject({ include_archived: false, date_from: "2026-01-01", date_to: "2026-12-31" });
  });

  it("reads a page or a plain list, and the manifest's tables by title", () => {
    expect(toPage([job()]).total).toBe(1);
    expect(toPage({ items: [job()], total: 7 }).total).toBe(7);
    expect(toPage(null)).toEqual({ items: [], total: 0 });
    expect(
      manifestTables({ tables: [{ name: "pos_orders", title_ar: "الطلبات", title: "Orders", group: "branch", rows: 10 }, { name: "users", group: "reference", row_count: "2" }] }, true),
    ).toEqual([
      { key: "branch:pos_orders", title: "الطلبات", reference: false, rows: 10 },
      { key: "reference:users", title: "users", reference: true, rows: "2" },
    ]);
  });

  it("gives each status a badge tone", () => {
    expect(statusTone("running")).toBe("info");
    expect(statusTone("failed")).toBe("error");
    expect(statusTone("expired")).toBe("inactive");
  });
});

describe("details survive any server shape", () => {
  it("turns objects into text instead of crashing the page", () => {
    expect(plainText("1736_init")).toBe("1736_init");
    expect(plainText(42)).toBe("42");
    expect(plainText({ name: "20261110_branch", run_on: "2026-11-10" })).toBe("20261110_branch");
    expect(plainText({ code: "SECRET_COLUMNS", message: "3 columns hidden" })).toBe("3 columns hidden");
    expect(plainText([{ title: "a" }, "b"])).toBe("a, b");
    expect(plainText({})).toBeNull();
    expect(plainText(null)).toBeNull();
  });
});
