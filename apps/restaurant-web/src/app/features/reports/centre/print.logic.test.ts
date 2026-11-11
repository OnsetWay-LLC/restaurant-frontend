import {
  describe,
  expect,
  it,
} from "vitest";

import {
  buildPrintBody,
  hubPrintTable,
  isPdfResponse,
  isPrintOrientation,
  paperCss,
  printColumnType,
  printErrorKind,
  printFilters,
  printLang,
  tableForPrint,
  withPrintPaper,
} from "./print-logic";

const label = (key: string) => `[${key}]`;

describe("printColumnType", () => {
  it("keeps the contract's types", () => {
    for (const type of ["text", "integer", "number", "money", "percent", "date", "datetime"]) expect(printColumnType(type)).toBe(type);
  });

  it("maps screen aliases and falls back to text", () => {
    expect(printColumnType("amount")).toBe("money");
    expect(printColumnType("qty")).toBe("number");
    expect(printColumnType("Quantity")).toBe("number");
    expect(printColumnType("decimal")).toBe("number");
    expect(printColumnType("count")).toBe("integer");
    expect(printColumnType("timestamp")).toBe("datetime");
    expect(printColumnType("badge")).toBe("text");
    expect(printColumnType(null)).toBe("text");
    expect(printColumnType(undefined)).toBe("text");
  });
});

describe("small helpers", () => {
  it("prints Arabic or English", () => {
    expect(printLang("ar")).toBe("ar");
    expect(printLang("ar-JO")).toBe("ar");
    expect(printLang("fr")).toBe("en");
    expect(printLang(undefined)).toBe("en");
  });

  it("drops empty filters and trims", () => {
    expect(printFilters([["From", " 2026-01-01 "], ["To", ""], ["Branch", null], ["Zero", false], ["", "x"], ["Search", "tea"]])).toEqual([
      { label: "From", value: "2026-01-01" },
      { label: "Search", value: "tea" },
    ]);
  });

  it("knows orientations, PDFs and print errors", () => {
    expect(isPrintOrientation("landscape")).toBe(true);
    expect(isPrintOrientation("square")).toBe(false);
    expect(isPdfResponse("application/pdf")).toBe(true);
    expect(isPdfResponse("text/html; charset=utf-8")).toBe(false);
    expect(isPdfResponse(undefined)).toBe(false);
    expect(printErrorKind(403, null)).toBe("forbidden");
    expect(printErrorKind(null, "PERMISSION_DENIED")).toBe("forbidden");
    expect(printErrorKind(404, "REPORT_NOT_FOUND")).toBe("server");
    expect(printErrorKind(null, null)).toBe("failed");
    expect(printErrorKind(500, null)).toBe("failed");
  });
});

describe("paper", () => {
  it("adds the orientation to the letterhead's paper", () => {
    expect(paperCss("A4", "portrait")).toContain("size:A4;");
    expect(paperCss("A4", "landscape")).toContain("size:A4 landscape;");
    expect(paperCss("Letter", "landscape")).toContain("size:letter landscape;");
  });

  it("puts the paper last in <body>, after the server's own @page", () => {
    const html = "<html><head><style>@page{size:A4}</style></head><body><p>x</p></body></html>";
    const out = withPrintPaper(html, "A5", "landscape");

    expect(out.indexOf("size:A5 landscape")).toBeGreaterThan(out.indexOf("<p>x</p>"));
    expect(out.endsWith("</style></body></html>")).toBe(true);
    expect(withPrintPaper("<p>x</p>", "A4", "portrait")).toMatch(/^<p>x<\/p><style data-ow-print-paper>/);
  });
});

describe("buildPrintBody", () => {
  const table = {
    columns: [
      { key: "name", label: "Item", type: null },
      { key: "qty", label: "Qty", type: "quantity" },
      { key: "total", label: "Total", type: "money" },
      { key: "", label: "broken", type: "text" },
    ],
    rows: [
      { id: "x1", name: "Tea", qty: "2.0000", total: "3.5000" },
      { id: "x2", name: "Coffee", qty: "", total: null },
    ],
    totals: { qty: "2.0000", total: "3.5000", id: "drop" },
    note: "Partial",
  };

  it("sends shown columns with contract types and only their cells", () => {
    const body = buildPrintBody({ title: " Sales ", filters: [{ label: "From", value: "2026-01-01" }], table, totalsLabel: "Total", language: "ar", orientation: "landscape", branchId: "b1", reportCode: "inv.hub_expiry" });

    expect(body).toEqual({
      title: "Sales",
      filters: [{ label: "From", value: "2026-01-01" }],
      columns: [
        { key: "name", label: "Item", type: "text" },
        { key: "qty", label: "Qty", type: "number" },
        { key: "total", label: "Total", type: "money" },
      ],
      rows: [
        { name: "Tea", qty: "2.0000", total: "3.5000" },
        { name: "Coffee", qty: null, total: null },
      ],
      totals: { qty: "2.0000", total: "3.5000" },
      totals_label: "Total",
      note: "Partial",
      lang: "ar",
      orientation: "landscape",
      branch_id: "b1",
      report_code: "inv.hub_expiry",
    });
    expect(body).not.toHaveProperty("autoprint");
  });

  it("leaves out empty optional parts", () => {
    const body = buildPrintBody({ title: "List", table: { columns: table.columns, rows: [], totals: { qty: "" } }, totalsLabel: "Total", description: " ", language: "en", orientation: "portrait" });

    expect(body).toEqual({ title: "List", filters: [], columns: expect.any(Array) as unknown, rows: [], lang: "en", orientation: "portrait" });
  });

  it("takes a normalised report table", () => {
    const input = tableForPrint({ title: "T", columns: [{ key: "a", label: "A" }], rows: [{ a: 1 }], totals: null, note: null, truncated: false });

    expect(buildPrintBody({ title: "T", table: input, language: "en", orientation: "portrait" }).rows).toEqual([{ a: 1 }]);
  });
});

describe("hubPrintTable", () => {
  it("levels: account text, six money columns, totals", () => {
    const out = hubPrintTable("levels", { rows: [{ code: "1100", name: "Cash", opening_debit: "5" }], totals: { opening_debit: "5" }, is_balanced: false }, label, "en");

    expect(out.columns.map((column) => column.type)).toEqual(["text", "money", "money", "money", "money", "money", "money"]);
    expect(out.columns[1]?.label).toBe("[financial.cols.opening_debit]");
    expect(out.rows[0]?.account).toBe("1100 Cash");
    expect(out.totals).toEqual({ opening_debit: "5" });
    expect(out.totalsLabel).toBe("[centre.table.total]");
    expect(out.note).toBe("[financial.notBalanced]");
  });

  it("yoy: basis translated, net result as totals", () => {
    const out = hubPrintTable("yoy", { rows: [{ code: "4", name: "Sales", basis: "closing", change_pct: 10 }], net_result: { current: "9", prior: "8", change: "1", change_pct: 12.5 } }, label, "en");

    expect(out.rows[0]?.basis).toBe("[financial.bases.closing]");
    expect(out.columns.find((column) => column.key === "change_pct")?.type).toBe("percent");
    expect(out.totals).toEqual({ current: "9", prior: "8", change: "1", change_pct: 12.5 });
    expect(out.totalsLabel).toBe("[centre.print.netResult]");
  });

  it("post-closing: debit/credit totals and warnings as note", () => {
    const out = hubPrintTable("postClosing", { rows: [], total_debit: "10", total_credit: "10", warnings: [{ code: "YEAR_NOT_CLOSED" }] }, label, "en");

    expect(out.totals).toEqual({ debit: "10", credit: "10" });
    expect(out.note).toBe("[financial.warnings.YEAR_NOT_CLOSED]");
  });

  it("sales tax: typed columns, raw rows", () => {
    const out = hubPrintTable("salesTax", { rows: [{ document_number: "S-1" }] }, label, "en");

    expect(out.columns.find((column) => column.key === "document_date")?.type).toBe("date");
    expect(out.columns.find((column) => column.key === "tax_rate")?.type).toBe("percent");
    expect(out.rows).toEqual([{ document_number: "S-1" }]);
  });

  it("declaration: box labels in the UI language, net payable", () => {
    const data = { computed: { boxes: [{ code: "B1", label: "Sales", label_ar: "المبيعات", amount: "100" }], net_payable: "16" } };
    const ar = hubPrintTable("declaration", data, label, "ar");
    const en = hubPrintTable("declaration", { ...data, notice: "Draft" }, label, "en");

    expect(ar.rows).toEqual([{ box: "المبيعات", amount: "100" }]);
    expect(ar.totals).toEqual({ amount: "16" });
    expect(ar.note).toBe("[financial.notOfficial]");
    expect(en.rows[0]?.box).toBe("Sales");
    expect(en.note).toBe("Draft");
  });
});
