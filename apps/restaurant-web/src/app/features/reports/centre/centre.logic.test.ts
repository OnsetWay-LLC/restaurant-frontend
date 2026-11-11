import {
  describe,
  expect,
  it,
} from "vitest";

import {
  buildParams,
  canImport,
  cellText,
  dayDiff,
  duplicateModes,
  enumChoices,
  exportJobProblems,
  filterCatalog,
  importProblems,
  isFullExport,
  isPickable,
  logoProblem,
  normalizeTable,
  offeredFormats,
  paramInput,
  paramProblems,
  runIsDone,
} from "./centre-logic";

import {
  hubDates,
  hubRequest,
  indentOf,
} from "./financial-hub-logic";

import {
  draftOf,
  holdMinutesProblem,
  numberingChanges,
  numberingProblems,
  numberingYearScope,
  previewNumber,
  timeoutProblem,
  yearScopedChanges,
  counterValue,
} from "./numbering-glue-logic";

import {
  inventoryOutputCode,
  inventoryProblems,
  salesParams,
} from "./operations-logic";

describe("reports centre — formats and catalogue", () => {
  it("keeps the house order and the enabled formats only", () => {
    expect(offeredFormats(["csv", "pdf", "xlsx"], ["pdf", "csv"])).toEqual(["pdf", "csv"]);
    expect(offeredFormats(null, null)).toEqual(["pdf", "xlsx", "docx", "csv", "html"]);
  });

  it("filters the catalogue by text and group, in the user's language", () => {
    const data = { groups: [{ group: "sales", reports: [{ code: "a", title: "Sales by item", title_ar: "المبيعات حسب الصنف" }] }, { group: "hr", reports: [{ code: "b", title: "Headcount" }] }] };

    expect(filterCatalog(data, "item", "", "en").map((g) => g.group)).toEqual(["sales"]);
    expect(filterCatalog(data, "الصنف", "", "ar")).toHaveLength(1);
    expect(filterCatalog(data, "", "hr", "en")[0]?.reports[0]?.code).toBe("b");
    expect(filterCatalog([{ code: "x", group: "inv" }], "", "", "en")[0]?.group).toBe("inv");
  });

  it("picks an input per parameter and hides id parameters", () => {
    expect(paramInput({ name: "branch_id" })).toBe("branch");
    expect(paramInput({ name: "date_from", type: "date" })).toBe("date");
    expect(paramInput({ name: "channel", values: ["dine_in"] })).toBe("select");
    expect(paramInput({ name: "hide_zero", type: "boolean" })).toBe("boolean");
    expect(isPickable({ name: "customer_id" })).toBe(false);
    expect(isPickable({ name: "shiftId" })).toBe(false);
    expect(isPickable({ name: "date_to" })).toBe(true);
  });

  it("checks required filters and the 366-day range", () => {
    const params = [{ name: "date_from", required: true }, { name: "date_to" }];

    expect(paramProblems(params, {}).missing).toEqual(["date_from"]);
    expect(paramProblems(params, { date_from: "2026-01-10", date_to: "2026-01-01" }).range).toBe("order");
    expect(paramProblems(params, { date_from: "2025-01-01", date_to: "2026-06-01" }).range).toBe("tooLong");
    expect(dayDiff("2026-01-01", "2026-01-31")).toBe(30);
  });

  it("types the params and drops empties", () => {
    expect(buildParams([{ name: "hide_zero", type: "boolean" }, { name: "days", type: "integer" }, { name: "x" }], { hide_zero: "true", days: "30", x: "" })).toEqual({ hide_zero: true, days: 30 });
  });

  it("knows when a run is over", () => {
    expect(runIsDone("queued")).toBe(false);
    expect(runIsDone("completed")).toBe(true);
    expect(runIsDone("cancelled")).toBe(true);
  });
});

describe("reports centre — tables", () => {
  it("reads inventory hub, sales doc and run shapes", () => {
    const inv = normalizeTable({ title: "Stock", title_ar: "المخزون", columns: [{ key: "qty", label: "الكمية", label_en: "Qty", type: "number" }], rows: [{ qty: "1.0000" }], totals: { qty: "1.0000" } }, "en");

    expect(inv.columns[0]?.label).toBe("Qty");
    expect(inv.title).toBe("Stock");
    expect(normalizeTable({ doc: { title: "Aging", columns: [{ key: "a", label: "A" }], rows: [], totals: null, note: "n" } }, "ar").note).toBe("n");
    expect(normalizeTable({ rows: [{ id: "x", name: "N" }] }, "en").columns.map((c) => c.key)).toEqual(["name"]);
  });

  it("formats cells without parsing document numbers", () => {
    expect(cellText("1234.5000", "money", "en")).toBe("1,234.50");
    expect(cellText("JE-2026-000346", "text", "en")).toBe("JE-2026-000346");
    expect(cellText(null, "money", "en")).toBe("—");
    expect(cellText("12.5", "percent", "en")).toBe("12.50%");
  });
});

describe("reports centre — data import/export", () => {
  it("knows which entities import and how duplicates are handled", () => {
    expect(canImport({ key: "a", supports_import: true })).toBe(true);
    expect(canImport({ key: "b", import_blocked_reason: { en: "Export only" } })).toBe(false);
    expect(canImport({ key: "c", available: false })).toBe(false);
    expect(duplicateModes({ key: "a", supports_upsert: false })).toEqual(["insert_only", "skip"]);
  });

  it("collects errors and failed rows in row order", () => {
    expect(importProblems({ errors: [{ row: 5, column: "sku", message: "x" }], results: [{ row: 2, status: "failed", message: "dup" }, { row: 3, status: "created" }] }).map((p) => p.row)).toEqual([2, 5]);
  });

  it("detects a full export and asks reason + password", () => {
    const entities = [{ key: "a", is_sensitive: true }, { key: "b", is_sensitive: true }, { key: "c" }];

    expect(isFullExport(["a", "c"], entities, false)).toBe(false);
    expect(isFullExport(["a", "b"], entities, false)).toBe(true);
    expect(isFullExport(["1", "2", "3", "4", "5", "6", "7", "8"], [], false)).toBe(true);
    expect(exportJobProblems(["a"], true, "short", "")).toEqual({ reason: true, password: true });
    expect(exportJobProblems([], false, "", "")).toEqual({ keys: true });
  });

  it("reads enum choices from the export filter description", () => {
    expect(enumChoices({ name: "status", type: "enum", description: "active | inactive | blacklisted." })).toEqual(["active", "inactive", "blacklisted"]);
    expect(enumChoices({ name: "search", type: "string", description: "Code" })).toEqual([]);
  });

  it("checks the letterhead logo", () => {
    expect(logoProblem({ size: 10, type: "image/gif" })).toBe("type");
    expect(logoProblem({ size: 2 * 1024 * 1024, type: "image/png" })).toBe("size");
    expect(logoProblem({ size: 10, type: "image/webp" })).toBeNull();
  });
});

describe("financial hub", () => {
  it("asks the right dates and builds the request", () => {
    expect(hubDates("postClosing")).toBe("asOf");
    expect(hubDates("yoy")).toBe("required");

    const inputs = { bookId: "b1", branch: "", from: "", to: "", asOf: "2025-12-31", depth: 9, hideZero: true, form: "JO_GST" };

    expect(hubRequest("yoy", inputs).ready).toBe(false);
    expect(hubRequest("levels", inputs).params).toMatchObject({ book_branch_id: "b1", depth: 4, hide_zero: true });
    expect(hubRequest("postClosing", inputs).params.as_of).toBe("2025-12-31");
    expect(hubRequest("declaration", { ...inputs, from: "2026-01-01", to: "2026-02-28" })).toMatchObject({ ready: true, exportPath: "/accounting/report-hub/tax/declaration-summary/export" });
    expect(indentOf(3)).toBe(2.5);
  });
});

describe("document numbering and glue", () => {
  const setting = { doc_type: "sal_invoice", prefix: "INV", digits: 6, next_number: 12, last_number: 11, used: true, year: 2026, reset_frequency: "yearly" };

  it("validates like the server", () => {
    expect(numberingProblems({ prefix: "inv", digits: "6", next_number: "12" }, setting)).toEqual({});
    expect(numberingProblems({ prefix: "TOOLONG1", digits: "2", next_number: "5" }, setting)).toEqual({ prefix: "prefix", digits: "digits", next_number: "belowUsed" });
    expect(numberingProblems({ prefix: "A", digits: "3", next_number: "12345" }, setting).next_number).toBe("tooLarge");
  });

  it("sends only what changed", () => {
    expect(numberingChanges(draftOf(setting), setting)).toBeNull();
    expect(numberingChanges({ ...draftOf(setting), prefix: "fa" }, setting)).toEqual({ prefix: "FA" });
  });

  it("scopes another year to its next number only (P3 §2)", () => {
    expect(numberingYearScope(setting, 2025, 2026)).toBe(2025);
    expect(numberingYearScope(setting, 2026, 2026)).toBeNull();
    expect(numberingYearScope({ ...setting, reset_frequency: "never" }, 2025, 2026)).toBeNull();
    expect(yearScopedChanges({ prefix: "FA", next_number: 50 })).toEqual({ next_number: 50 });
    expect(yearScopedChanges({ prefix: "FA" })).toBeNull();
    expect(yearScopedChanges(null)).toBeNull();
  });

  it("previews a number", () => {
    expect(previewNumber("in", 2026, 6, 5, true)).toBe("IN-2026-000005");
    expect(previewNumber("JE", 2026, 6, 5, false)).toBe("JE-000005");
  });

  it("checks glue limits and hides missing tables", () => {
    expect(timeoutProblem("4")).toBe(true);
    expect(timeoutProblem("30")).toBe(false);
    expect(holdMinutesProblem("241")).toBe(true);
    expect(holdMinutesProblem("60")).toBe(false);
    expect(counterValue(-1)).toBeNull();
    expect(counterValue(3)).toBe(3);
  });
});

describe("operations hubs", () => {
  it("keeps only the filters each report takes", () => {
    expect(salesParams("dormant-customers", { min_days: "90", branch_id: "b" })).toEqual({ min_days: "90" });
    expect(inventoryOutputCode("dead-stock")).toBe("inv.hub_dead_stock");
    expect(inventoryProblems("movement-summary", { from: "2026-01-01" })).toEqual(["to"]);
    expect(inventoryProblems("stock-balances", {})).toEqual([]);
  });
});
