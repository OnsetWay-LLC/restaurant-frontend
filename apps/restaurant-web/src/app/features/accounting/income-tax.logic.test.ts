import { describe, expect, it } from "vitest";

import {
  emptyForm,
  entryPreviewOf,
  figureRows,
  formFromView,
  formIssues,
  incomeTaxActions,
  lastYear,
  netDueKind,
  newAdjustment,
  percentText,
  rateIssue,
  sameForm,
  sortReturns,
  toIncomeTaxBody,
  toSettingsBody,
} from "./income-tax/income-tax-logic";

const period = { from: "2026-01-01", to: "2026-12-31" };

describe("income tax — the form (2026-11-23 §2)", () => {
  it("starts on last calendar year", () => {
    expect(lastYear("2026-11-24")).toEqual({ from: "2025-01-01", to: "2025-12-31" });
  });

  it("sends the contract's body: amounts as strings, empty = 0, the book when known", () => {
    const values = {
      ...emptyForm(period),
      adjustments: [
        { ...newAdjustment("add_back"), label: " غرامات غير مقبولة ضريبيًا ", amount: "500" },
        { ...newAdjustment("deduction"), label: "إيراد معفى", amount: "1500,5" },
      ],
      notes: " note ",
    };

    expect(toIncomeTaxBody(values, "book-1")).toEqual({
      book_branch_id: "book-1",
      from: "2026-01-01",
      to: "2026-12-31",
      adjustments: [
        { kind: "add_back", label: "غرامات غير مقبولة ضريبيًا", amount: "500" },
        { kind: "deduction", label: "إيراد معفى", amount: "1500.5" },
      ],
      loss_carried_forward: "0",
      advance_payments: "0",
      notes: "note",
    });
    expect(toIncomeTaxBody(emptyForm(period), null)).not.toHaveProperty("book_branch_id");
  });

  it("refuses a reversed period, a bad amount, an adjustment without a label or amount", () => {
    expect(formIssues({ ...emptyForm(period), from: "2027-01-01" }).map((issue) => issue.message)).toEqual(["incomeTax.errors.period"]);
    expect(formIssues({ ...emptyForm(period), lossCarriedForward: "-5" }).map((issue) => issue.field)).toEqual(["lossCarriedForward"]);
    expect(formIssues({ ...emptyForm(period), adjustments: [newAdjustment()] }).map((issue) => issue.field)).toEqual(["adjustmentLabel", "adjustmentAmount"]);
    expect(toIncomeTaxBody({ ...emptyForm(period), advancePayments: "abc" }, null)).toBeNull();
  });

  it("loads a saved draft back into the form and sees when nothing changed", () => {
    const view = {
      computed: { loss_carried_forward: "100.0000" },
      return: { id: "r1", status: "draft" as const, from: "2026-01-01", to: "2026-12-31", advance_payments: "250.0000", notes: "n" },
      adjustments: [{ kind: "deduction" as const, label: "إيراد معفى", amount: "1500.0000" }],
    };
    const form = formFromView(view)!;

    expect(form.lossCarriedForward).toBe("100");
    expect(form.advancePayments).toBe("250");
    expect(form.adjustments.map((item) => [item.kind, item.label, item.amount])).toEqual([["deduction", "إيراد معفى", "1500"]]);
    expect(sameForm(form, { ...form, adjustments: form.adjustments.map((item) => ({ ...item, key: "other" })) })).toBe(true);
    expect(sameForm(form, { ...form, advancePayments: "251" })).toBe(false);
  });
});

describe("income tax — reading the answer", () => {
  it("shows the steps in order and hides empty optional ones", () => {
    const rows = figureRows({
      accounting_profit: "10000.0000",
      add_backs: "500.0000",
      deductions: "1500.0000",
      profit_before_losses: "9000.0000",
      loss_used: "0.0000",
      taxable_profit: "9000.0000",
      income_tax_rate: "20.0000",
      income_tax: "1800.0000",
      national_contribution: "0.0000",
      advance_payments: "2000.0000",
      net_due: "-200.0000",
    });

    expect(rows.map((row) => row.key)).toEqual(["accountingProfit", "addBacks", "deductions", "profitBeforeLosses", "taxableProfit", "incomeTax", "advancePayments", "netDue"]);
    expect(rows.find((row) => row.key === "incomeTax")?.rate).toBe("20.0000");
    expect(netDueKind("-200.0000")).toBe("credit");
    expect(netDueKind("0")).toBe("nothing");
    expect(netDueKind("5")).toBe("due");
  });

  it("reads the entry preview as debit / credit lines, or side + amount", () => {
    expect(
      entryPreviewOf({
        entry_date: "2026-12-31",
        lines: [
          { account_code: "6901001", account_name: "مصروف ضريبة الدخل", debit: "1800.0000", credit: "0" },
          { account: { code: "2102002", name: "ضريبة دخل مستحقة" }, side: "credit", amount: "1800.0000" },
        ],
      }),
    ).toEqual({
      date: "2026-12-31",
      lines: [
        { code: "6901001", name: "مصروف ضريبة الدخل", debit: "1800.0000", credit: "0" },
        { code: "2102002", name: "ضريبة دخل مستحقة", debit: "0", credit: "1800.0000" },
      ],
    });
    expect(entryPreviewOf(null)).toBeNull();
    expect(entryPreviewOf({ lines: [] })).toBeNull();
  });

  it("newest period first", () => {
    const rows = sortReturns([
      { id: "a", from: "2024-01-01", to: "2024-12-31", created_at: "1" },
      { id: "b", from: "2025-01-01", to: "2025-12-31", created_at: "1" },
    ]);

    expect(rows.map((row) => row.from)).toEqual(["2025-01-01", "2024-01-01"]);
  });
});

describe("income tax — rates and actions", () => {
  it("a rate between 0 and 100; the national contribution is optional", () => {
    expect(rateIssue("", true)).toBe("incomeTax.errors.rateRequired");
    expect(rateIssue("101", true)).toBe("incomeTax.errors.rate");
    expect(rateIssue("20,5", true)).toBeNull();
    expect(toSettingsBody({ incomeTaxRate: "20", nationalRate: "" }, null)).toEqual({ income_tax_rate: "20" });
    expect(toSettingsBody({ incomeTaxRate: "20", nationalRate: "1" }, "b")).toEqual({ book_branch_id: "b", income_tax_rate: "20", national_contribution_rate: "1" });
    expect(percentText("20.0000")).toBe("20");
  });

  it("prepare = acc.period.update; approve / void = acc.period.approve", () => {
    const both = { prepare: true, approve: true };

    expect(incomeTaxActions(null, both)).toEqual({ edit: true, save: true, approve: false, void: false });
    expect(incomeTaxActions({ status: "draft" }, both)).toEqual({ edit: true, save: true, approve: true, void: true });
    expect(incomeTaxActions({ status: "approved" }, both)).toEqual({ edit: false, save: false, approve: false, void: true });
    expect(incomeTaxActions({ status: "voided" }, both)).toEqual({ edit: false, save: false, approve: false, void: false });
    expect(incomeTaxActions({ status: "draft" }, { prepare: false, approve: false })).toEqual({ edit: false, save: false, approve: false, void: false });
  });
});
