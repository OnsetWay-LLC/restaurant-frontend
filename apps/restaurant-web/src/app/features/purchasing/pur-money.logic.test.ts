import {
  describe,
  expect,
  it,
} from "vitest";

import {
  invoiceActions,
  invoiceBody,
  invoiceProblem,
  moneyString,
  paymentBody,
  priceVariance,
  type InvoiceLineValues,
  type InvoiceValues,
} from "./docs/invoices";

import {
  debitNoteBody,
  landedBody,
  linkedReturnBody,
  returnActions,
  unlinkedReturnBody,
  type UnlinkedValues,
} from "./docs/returns";

import {
  diffReasonKey,
  parseStatementCsv,
  reportRows,
  REPORTS,
  statementBody,
} from "./docs/statements";

const goods = (patch: Partial<InvoiceLineValues> = {}): InvoiceLineValues => ({ key: "k", receipt_line_id: "rl1", label: "", max: 10, expense_account_id: "", description: "", qty: "5", unit_price: "", tax_group_code: "", ...patch });

const invoice: InvoiceValues = { supplier_id: "s1", supplier_invoice_no: "INV-1", invoice_date: "2026-11-01", due_date: "", declared_total: "", notes: "", lines: [goods()] };

describe("invoices (§8)", () => {
  it("checks the header and lines", () => {
    expect(invoiceProblem(invoice)).toBeNull();
    expect(invoiceProblem({ ...invoice, supplier_invoice_no: " " })).toBe("invoices.errors.number");
    expect(invoiceProblem({ ...invoice, lines: [] })).toBe("docs.errors.noLines");
    expect(invoiceProblem({ ...invoice, lines: [goods({ qty: "11" })] })).toBe("invoices.errors.tooMuch");
  });

  it("a service needs an account and a description", () => {
    const service = goods({ receipt_line_id: "", max: null });

    expect(invoiceProblem({ ...invoice, lines: [service] })).toBe("invoices.errors.account");
    expect(invoiceProblem({ ...invoice, lines: [{ ...service, expense_account_id: "a" }] })).toBe("invoices.errors.description");
    expect(invoiceProblem({ ...invoice, lines: [{ ...service, expense_account_id: "a", description: "Repair" }] })).toBeNull();
  });

  it("an empty price stays out so the receipt's cost applies", () => {
    expect(invoiceBody(invoice).lines).toEqual([{ receipt_line_id: "rl1", qty: 5 }]);
  });

  it("an edit always sends the lines and never the supplier (§8.6)", () => {
    const body = invoiceBody(invoice, true);

    expect(body).not.toHaveProperty("supplier_id");
    expect(body.lines).toHaveLength(1);
  });

  it("P2: an edited goods price is sent; a header-only edit leaves the lines out", () => {
    expect(invoiceBody({ ...invoice, lines: [goods({ unit_price: "12,5" })] }).lines).toEqual([{ receipt_line_id: "rl1", qty: 5, unit_price: 12.5 }]);

    const header = invoiceBody({ ...invoice, notes: "Paper copy", declared_total: "60" }, true, invoice);

    expect(header).not.toHaveProperty("lines");
    expect(header).toMatchObject({ notes: "Paper copy", declared_total: 60 });
    expect(invoiceBody({ ...invoice, lines: [goods({ qty: "4" })] }, true, invoice).lines).toHaveLength(1);
    expect(invoiceBody({ ...invoice, currency_code: "USD" }, true, invoice).lines).toHaveLength(1);
  });

  it("P2: the price difference from the receipt cost", () => {
    expect(priceVariance(goods({ unit_price: "11", receipt_cost: "10.0000" }))).toEqual({ diff: 1, pct: 10 });
    expect(priceVariance(goods({ unit_price: "10", receipt_cost: "10.0000" }))).toBeNull();
    expect(priceVariance(goods({ unit_price: "", receipt_cost: "10" }))).toBeNull();
    expect(priceVariance(goods({ unit_price: "1", receipt_cost: "0" }))).toEqual({ diff: 1, pct: null });
    expect(priceVariance(goods({ receipt_line_id: "", unit_price: "11", receipt_cost: "10" }))).toBeNull();
  });

  const can = { create: true, post: true, reverse: true, override: true, pay: true };

  it("with an approval policy it's submitted, without one it's posted", () => {
    expect(invoiceActions({ status: "draft", balance: "0" }, true, can)).toContain("submit");
    expect(invoiceActions({ status: "draft", balance: "0" }, true, can)).not.toContain("post");
    expect(invoiceActions({ status: "draft", balance: "0" }, false, can)).toContain("post");
  });

  it("a blocked one can post once overridden, even if its status stays blocked", () => {
    expect(invoiceActions({ status: "blocked", balance: "0", match_status: "overridden" }, false, can)).toContain("post");
    expect(invoiceActions({ status: "blocked", balance: "0", match_status: "blocked" }, false, can)).not.toContain("post");
  });

  it("a blocked one can't be posted; a paid one can't be paid", () => {
    expect(invoiceActions({ status: "blocked", balance: "0" }, false, can)).toEqual(["edit", "match", "override", "cancel"]);
    expect(invoiceActions({ status: "posted", balance: "5.0000" }, false, can)).toEqual(["pay", "allocate", "reverse"]);
    expect(invoiceActions({ status: "posted", balance: "0.0000" }, false, can)).toEqual(["reverse"]);
  });
});

describe("payments (§9)", () => {
  it("sends amounts as strings", () => {
    expect(moneyString("10,5")).toBe("10.5");
    expect(moneyString("0")).toBeNull();
    expect(moneyString("1.23456")).toBeNull();
  });

  const values = { supplier_id: "s1", cash_account_id: "c1", voucher_date: "2026-11-01", payment_method: "", reference: "", amounts: { a: "10" } };
  const open = [{ id: "a", balance: "20.0000" }, { id: "b", balance: "5.0000" }];

  it("allocates only filled invoices", () => {
    expect(paymentBody(values, open)).toEqual({ supplier_id: "s1", cash_account_id: "c1", voucher_date: "2026-11-01", allocations: [{ invoice_id: "a", amount: "10" }] });
  });

  it("refuses more than due, and nothing to pay", () => {
    expect(paymentBody({ ...values, amounts: { a: "21" } }, open)).toBeNull();
    expect(paymentBody({ ...values, amounts: {} }, open)).toBeNull();
    expect(paymentBody({ ...values, cash_account_id: "" }, open)).toBeNull();
  });
});

describe("returns (§10)", () => {
  const can = { create: true, post: true, approve: true };

  it("a linked return posts from a draft", () => {
    expect(returnActions({ status: "draft", return_type: "linked" }, can)).toEqual(["edit", "post", "cancel"]);
  });

  it("an unlinked one goes through approval", () => {
    expect(returnActions({ status: "draft", return_type: "unlinked" }, can)).toEqual(["edit", "submit", "cancel"]);
    expect(returnActions({ status: "pending_approval", return_type: "unlinked" }, can)).toEqual(["approve", "reject"]);
    expect(returnActions({ status: "approved", return_type: "unlinked" }, can)).toEqual(["post"]);
  });

  it("only a posted return can be reversed, by someone who can post (P2)", () => {
    expect(returnActions({ status: "posted", return_type: "linked" }, can)).toEqual(["reverse"]);
    expect(returnActions({ status: "posted", return_type: "unlinked" }, { ...can, post: false })).toEqual([]);
    expect(returnActions({ status: "reversed", return_type: "linked" }, can)).toEqual([]);
  });

  it("linked quantities go as strings", () => {
    expect(linkedReturnBody({ return_date: "2026-11-01", reason: "Damaged", notes: "", lines: [{ receipt_line_id: "a", label: "", qty: "2,5" }, { receipt_line_id: "b", label: "", qty: "" }] })).toEqual({ return_date: "2026-11-01", reason: "Damaged", lines: [{ receipt_line_id: "a", qty: "2.5" }] });
  });

  const unlinked: UnlinkedValues = { supplier_id: "s1", warehouse_id: "w1", return_date: "2026-11-01", reason: "Found later", notes: "", lines: [{ key: "k", item_id: "i", item_name: "", uom_id: "u", qty: "2", unit_cost: "3", tax_group_code: "STD", batch_no: "" }] };

  it("unlinked quantities go as numbers, with a reason of 5+ letters and a tax group", () => {
    expect(unlinkedReturnBody(unlinked)?.lines).toEqual([{ item_id: "i", uom_id: "u", qty: 2, unit_cost: 3, tax_group_code: "STD" }]);
    expect(unlinkedReturnBody({ ...unlinked, reason: "abcd" })).toBeNull();
    expect(unlinkedReturnBody({ ...unlinked, lines: [{ ...unlinked.lines[0]!, tax_group_code: "" }] })).toBeNull();
  });
});

describe("debit notes and landed costs (§11, §12)", () => {
  it("a debit note needs everything but the invoice", () => {
    const values = { supplier_id: "s", branch_id: "b", invoice_id: "", note_date: "2026-11-01", reason: "Fix", subtotal: "10", tax_group_code: "STD", counter_account_id: "a" };

    expect(debitNoteBody(values)).toEqual({ supplier_id: "s", branch_id: "b", note_date: "2026-11-01", reason: "Fix", subtotal: 10, tax_group_code: "STD", counter_account_id: "a" });
    expect(debitNoteBody({ ...values, subtotal: "0" })).toBeNull();
    expect(debitNoteBody({ ...values, counter_account_id: "" })).toBeNull();
  });

  it("a landed cost needs receipts and a real amount", () => {
    const values = { branch_id: "b", receipt_ids: ["r"], cost_type: "freight", description: "Ship", cost_date: "2026-11-01", reference: "", counter_account_id: "a", allocation_method: "value", amount: "60" };

    expect(landedBody(values)).toMatchObject({ amount: 60, receipt_ids: ["r"] });
    expect(landedBody({ ...values, receipt_ids: [] })).toBeNull();
    expect(landedBody({ ...values, description: "ab" })).toBeNull();
  });
});

describe("statement files (§13)", () => {
  it("reads English headers and quotes", () => {
    const out = parseStatementCsv('date,reference,description,kind,amount\n2026-10-05,INV-1,"Veg, fresh",invoice,156.6\n');

    expect(out.badLines).toEqual([]);
    expect(out.rows).toEqual([{ line_date: "2026-10-05", reference: "INV-1", description: "Veg, fresh", kind: "invoice", amount: 156.6 }]);
  });

  it("reads Arabic headers, a semicolon and a BOM", () => {
    const out = parseStatementCsv("﻿التاريخ;المرجع;النوع;المبلغ\n2026-10-05;P-1;دفعة;50\n");

    expect(out.rows).toEqual([{ line_date: "2026-10-05", reference: "P-1", kind: "payment", amount: 50 }]);
  });

  it("reports bad lines by their place in the file", () => {
    const out = parseStatementCsv("kind,amount\ninvoice,10\nwhat,10\ninvoice,-5\n");

    expect(out.rows).toHaveLength(1);
    expect(out.badLines).toEqual([3, 4]);
  });

  it("never shows the server's English reason", () => {
    expect(diffReasonKey("Amount differs by 5")).toBe("statements.reasons.amount");
    expect(diffReasonKey("not recorded in the system")).toBe("statements.reasons.notRecorded");
    expect(diffReasonKey("something new")).toBe("statements.reasons.other");
    expect(diffReasonKey(null)).toBeNull();
  });

  it("needs the kind and amount columns", () => {
    expect(parseStatementCsv("date,reference\n2026-10-05,X\n").missingColumns).toBe(true);
    expect(parseStatementCsv("").missingColumns).toBe(true);
  });

  it("a closing balance can be negative; the period must make sense", () => {
    const values = { supplier_id: "s", statement_date: "2026-10-31", period_from: "", period_to: "", closing_balance: "-12.5", notes: "" };
    const rows = [{ kind: "invoice" as const, amount: 1 }];

    expect(statementBody(values, rows)).toMatchObject({ closing_balance: -12.5 });
    expect(statementBody({ ...values, period_from: "2026-10-31", period_to: "2026-10-01" }, rows)).toBeNull();
    expect(statementBody(values, [])).toBeNull();
  });
});

describe("reports (§14)", () => {
  it("has the 8 reports, without price variance (decision 0.1)", () => {
    expect(REPORTS).toHaveLength(8);
    expect(REPORTS.map((report) => report.id)).not.toContain("price-variance");
  });

  it("reads each report's rows from its own key", () => {
    const aging = REPORTS.find((report) => report.id === "ap-aging")!;

    expect(reportRows({ suppliers: [{ supplier_id: "a" }] }, aging)).toHaveLength(1);
    expect(reportRows({}, aging)).toEqual([]);
  });
});
