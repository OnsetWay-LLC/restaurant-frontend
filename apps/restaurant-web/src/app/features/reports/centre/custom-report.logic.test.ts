import {
  describe,
  expect,
  it,
} from "vitest";

import {
  csvTable,
  customBody,
  customCode,
  customProblems,
  customValues,
  emptyColumn,
  hasCustomProblems,
  isActive,
  parseCsv,
  readValidation,
  runFields,
  runParams,
  runProblems,
  sourceKindOf,
  unusedFields,
  viewForPrint,
  viewTable,
  type CustomReport,
  type CustomValues,
} from "./custom-report-logic";

const report: CustomReport = {
  id: "r1",
  code: "custom_sales_ab12",
  title: "Sales by waiter",
  title_ar: "المبيعات حسب النادل",
  source: "pos-orders",
  columns: [
    { key: "waiter", label: "Waiter", label_ar: "النادل", type: "text" },
    { key: "total", label: "Total", label_ar: "الإجمالي", type: "money" },
  ],
  filters: [{ name: "status", label: "Status", label_ar: "الحالة", type: "text", required: true }],
  date_column: "closed_at",
  branch_column: "branch_id",
  is_active: true,
};

const valid = (): CustomValues => ({ ...customValues(report) });

describe("custom report definition (N3 §2)", () => {
  it("reads a saved definition into the form and back", () => {
    const values = customValues({ ...report, date_column: "waiter", branch_column: null });

    expect(values.sourceKind).toBe("export");
    expect(values.exportKey).toBe("pos-orders");
    expect(values.columns[1]).toEqual({ key: "total", label: "Total", labelAr: "الإجمالي", type: "money" });
    expect(customBody(values, report.code)).toEqual({
      code: report.code,
      title: "Sales by waiter",
      title_ar: "المبيعات حسب النادل",
      source: "pos-orders",
      columns: [
        { key: "waiter", label: "Waiter", label_ar: "النادل", type: "text" },
        { key: "total", label: "Total", label_ar: "الإجمالي", type: "money" },
      ],
      filters: [{ name: "status", label: "Status", label_ar: "الحالة", type: "text", required: true }],
      date_column: "waiter",
      branch_column: null,
    });
  });

  it("tells views from exports", () => {
    expect(sourceKindOf("rpt_v_daily")).toBe("view");
    expect(sourceKindOf("suppliers")).toBe("export");
    expect(customValues({ ...report, source: "rpt_v_daily" }).viewName).toBe("rpt_v_daily");
  });

  it("checks the form", () => {
    const empty = customValues(null);

    expect(customProblems(empty)).toMatchObject({ title: "titleRequired", source: "sourceRequired", columns: "columnsRequired" });

    const bad = { ...valid(), sourceKind: "view" as const, viewName: "orders", columns: [emptyColumn("a b"), emptyColumn("x"), emptyColumn("x")], dateColumn: "nope" };
    const problems = customProblems({ ...bad, columns: bad.columns.map((column, index) => (index ? { ...column, label: "L" } : column)) });

    expect(problems.source).toBe("viewPattern");
    expect(problems.columnRows).toEqual({ 0: "key", 2: "keyDuplicate" });
    expect(problems.dateColumn).toBe("columnMissing");
    expect(hasCustomProblems(customProblems({ ...valid(), dateColumn: "", branchColumn: "" }))).toBe(false);
  });

  it("makes a hidden code from the title", () => {
    expect(customCode("Sales by Waiter!", "x1")).toBe("custom_sales_by_waiter_x1");
    expect(customCode("تقرير", "x1")).toBe("custom_report_x1");
  });

  it("reads the validate answer of any shape", () => {
    expect(readValidation({ valid: false, errors: [{ field: "source", message: { en: "Unknown", ar: "غير معروف" } }, "Bad column"] }, "ar")).toEqual({ ok: false, messages: ["source: غير معروف", "Bad column"], fields: [] });

    const answer = readValidation({ available_columns: [{ key: "waiter", type: "text" }, { name: "total", type: "money" }, "waiter"] }, "en");

    expect(answer.ok).toBe(true);
    expect(answer.fields).toEqual([{ key: "waiter", type: "text" }, { key: "total", type: "money" }]);
    expect(unusedFields(answer.fields, valid().columns.slice(0, 1))).toEqual([{ key: "total", type: "money" }]);
  });

  it("knows whether a report is on", () => {
    expect(isActive({ is_active: false, status: "active" })).toBe(false);
    expect(isActive({ status: "active" })).toBe(true);
    expect(isActive({})).toBe(false);
  });
});

describe("custom report run", () => {
  const labels = { from: "From", to: "To", branch: "Branch" };

  it("asks for the period, branch and the report's filters", () => {
    const fields = runFields(report, "en", labels);

    expect(fields.map((field) => [field.name, field.type, field.required])).toEqual([
      ["from", "date", false],
      ["to", "date", false],
      ["branch_id", "branch", false],
      ["status", "text", true],
    ]);
    expect(runProblems(fields, { from: "2026-02-01", to: "2026-01-01" })).toEqual({ missing: ["status"], range: true });
    expect(runParams([...fields, { name: "n", label: "N", type: "number", required: false }, { name: "b", label: "B", type: "boolean", required: false }], { status: " paid ", from: "", n: "3", b: "false" })).toEqual({ status: "paid", n: 3, b: false });
  });

  it("reads the CSV preview with the definition's keys", () => {
    expect(parseCsv("﻿a,b\r\n\"x, y\",\"say \"\"hi\"\"\"\n\n1,2")).toEqual([["a", "b"], ["x, y", "say \"hi\""], ["1", "2"]]);

    const table = csvTable("Waiter,Total\nSami,10.5\nLina,4", report, "en");

    expect(table.title).toBe("Sales by waiter");
    expect(table.columns).toEqual([{ key: "waiter", label: "Waiter", type: "text" }, { key: "total", label: "Total", type: "money" }]);
    expect(table.rows[0]).toEqual({ waiter: "Sami", total: "10.5" });
  });

  it("sorts, groups with subtotals and totals the numbers", () => {
    const table = {
      columns: [{ key: "waiter", label: "Waiter", type: "text" }, { key: "total", label: "Total", type: "money" }],
      rows: [{ waiter: "Sami", total: "1" }, { waiter: "Lina", total: "4" }, { waiter: "Sami", total: "2.5" }, { waiter: "", total: "" }],
    };
    const sorted = viewTable(table, { sortKey: "total", sortDir: "desc", groupKey: "" }, (group) => `Σ ${group}`);

    expect(sorted.rows.map((row) => row.values.total)).toEqual(["4", "2.5", "1", ""]);
    expect(sorted.totals).toEqual({ total: "7.5000" });

    const grouped = viewTable(table, { sortKey: "", sortDir: "asc", groupKey: "waiter" }, (group) => `Σ ${group}`);

    expect(grouped.rows.map((row) => [row.kind, row.values.waiter, row.values.total])).toEqual([
      ["row", "Lina", "4"],
      ["subtotal", "Σ Lina", "4.0000"],
      ["row", "Sami", "1"],
      ["row", "Sami", "2.5"],
      ["subtotal", "Σ Sami", "3.5000"],
      ["row", "", ""],
      ["subtotal", "Σ ", undefined],
    ]);
    expect(viewForPrint(grouped).rows).toHaveLength(7);
  });
});
