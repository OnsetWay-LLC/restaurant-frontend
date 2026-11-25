import {
  describe,
  expect,
  it,
} from "vitest";

import {
  freeQtyOf,
  invoiceBody,
  invoiceProblem,
  invoiceValues,
  lineTotalQty,
  receiptPickRows,
  type InvoiceLineValues,
  type InvoiceValues,
  type PurchaseInvoice,
} from "./docs/invoices";

import {
  canRefund,
  refundableOf,
  refundBody,
  returnActions,
  returnValue,
  type RefundValues,
} from "./docs/returns";

import {
  postingError,
} from "./pur-gaps";

/*
 * Accounting & stock posting (2026-11): purchase
 * return at cost + cash refund + reverse (§D),
 * free qty on supplier invoices (§F.1).
 */
const apiError = (status: number, data: Record<string, unknown>) => ({ isAxiosError: true, response: { status, data } });

describe("purchase return at cost (§D)", () => {
  it("new returns: cost + reversed tax; older ones fall back to the total", () => {
    expect(returnValue({ total: "115.0000", cost_amount: "80.0000", tax_amount: "12.0000" })).toEqual({ legacy: false, cost: 80, tax: 12, total: 92 });
    expect(returnValue({ total: "115.0000", cost_amount: null, tax_amount: null })).toEqual({ legacy: true, cost: null, tax: null, total: 115 });
    expect(returnValue({ total: "115.0000" })).toMatchObject({ legacy: true, total: 115 });
  });

  it("cash refund only on a posted return with something left, and the voucher permission", () => {
    const posted = { status: "posted" as const, refundable_amount: "92.0000" };

    expect(canRefund(posted, true)).toBe(true);
    expect(canRefund(posted, false)).toBe(false);
    expect(canRefund({ ...posted, refundable_amount: "0.0000" }, true)).toBe(false);
    expect(canRefund({ ...posted, refundable_amount: null }, true)).toBe(false);
    expect(canRefund({ ...posted, status: "reversed" }, true)).toBe(false);
    expect(canRefund({ ...posted, status: "draft" }, true)).toBe(false);
    expect(refundableOf({ refundable_amount: undefined })).toBe(0);
  });

  it("the refund is a receipt voucher from the supplier, linked to the return", () => {
    const row = { id: "ret-1", supplier_id: "sup-1", refundable_amount: "92.0000" };
    const values: RefundValues = { book_branch_id: "b1", cash_account_id: "cash-1", voucher_date: "2026-11-17", amount: "50", payment_method: "cash", notes: " Cash back " };

    expect(refundBody(values, row)).toEqual({
      kind: "receipt",
      book_branch_id: "b1",
      voucher_date: "2026-11-17",
      cash_account_id: "cash-1",
      party_type: "supplier",
      party_id: "sup-1",
      amount: "50",
      payment_method: "cash",
      description: "Cash back",
      source_return_id: "ret-1",
    });
    expect(refundBody({ ...values, amount: "92", notes: "" }, row)).not.toHaveProperty("description");
    expect(refundBody({ ...values, amount: "92,5" }, row)).toBeNull();
    expect(refundBody({ ...values, amount: "92.01" }, row)).toBeNull();
    expect(refundBody({ ...values, amount: "0" }, row)).toBeNull();
    expect(refundBody({ ...values, cash_account_id: "" }, row)).toBeNull();
    expect(refundBody({ ...values, book_branch_id: "" }, row)).toBeNull();
    expect(refundBody({ ...values, voucher_date: "2026-02-30" }, row)).toBeNull();
  });

  it("reverse stays on a posted return; a reversed one is view only", () => {
    const can = { create: true, post: true, approve: true };

    expect(returnActions({ status: "posted", return_type: "linked" }, can)).toEqual(["reverse"]);
    expect(returnActions({ status: "reversed", return_type: "linked" }, can)).toEqual([]);
    expect(returnActions({ status: "posted", return_type: "linked", refunded_amount: "5.000" }, can)).toEqual([]);
    expect(returnActions({ status: "posted", return_type: "linked", refunded_amount: "0" }, can)).toEqual(["reverse"]);
  });

  it("server codes get a purchasing message", () => {
    expect(postingError(apiError(409, { code: "RETURN_HAS_REFUND", message: "x" }))).toEqual({ key: "returns.errors.hasRefund", values: {} });
    expect(postingError(apiError(409, { code: "RETURN_NOT_POSTED", message: "x" }))?.key).toBe("returns.errors.notPosted");
    expect(postingError(apiError(422, { code: "REFUND_EXCEEDS_CREDIT", message: "x", credit_amount: "92", refunded_amount: "50", refundable_amount: "42.0000" }))).toEqual({ key: "returns.errors.exceedsCredit", values: { amount: 42 } });
    expect(postingError(apiError(422, { code: "REFUND_EXCEEDS_CREDIT", message: "x" }))?.key).toBe("returns.errors.exceedsCreditNoAmount");
    expect(postingError(apiError(422, { code: "REFUND_SUPPLIER_MISMATCH", message: "x" }))?.key).toBe("returns.errors.supplierMismatch");
    expect(postingError(apiError(422, { code: "DEBIT_NOTE_NOT_OF_RETURN", message: "x" }))?.key).toBe("returns.errors.linkInvalid");
    expect(postingError(apiError(422, { code: "REFUND_LINK_INVALID", message: "x" }))?.key).toBe("returns.errors.linkInvalid");
    expect(postingError(apiError(422, { code: "FREE_QTY_NEEDS_RECEIPT_LINE", message: "x" }))?.key).toBe("invoices.errors.freeNeedsReceipt");
    expect(postingError(apiError(422, { code: "SOMETHING_ELSE", message: "x" }))).toBeNull();
  });
});

const goods = (patch: Partial<InvoiceLineValues> = {}): InvoiceLineValues => ({ key: "k", receipt_line_id: "rl1", label: "", max: 10, expense_account_id: "", description: "", qty: "5", unit_price: "", tax_group_code: "", ...patch });

const invoice: InvoiceValues = { supplier_id: "s1", supplier_invoice_no: "INV-1", invoice_date: "2026-11-01", due_date: "", declared_total: "", notes: "", lines: [goods()] };

describe("free qty on supplier invoices (§F.1)", () => {
  it("total = paid + free; only goods lines carry free qty", () => {
    expect(lineTotalQty(goods({ qty: "5", free_qty: "2" }))).toBe(7);
    expect(lineTotalQty(goods({ qty: "5" }))).toBe(5);
    expect(freeQtyOf(goods({ receipt_line_id: "", free_qty: "2" }))).toBe(0);
    expect(freeQtyOf(goods({ free_qty: "abc" }))).toBe(0);
  });

  it("checks free qty against what's not yet invoiced, and a service line can't have it", () => {
    expect(invoiceProblem({ ...invoice, lines: [goods({ qty: "8", free_qty: "2" })] })).toBeNull();
    expect(invoiceProblem({ ...invoice, lines: [goods({ qty: "8", free_qty: "3" })] })).toBe("invoices.errors.tooMuch");
    expect(invoiceProblem({ ...invoice, lines: [goods({ free_qty: "-1" })] })).toBe("invoices.errors.freeQty");
    expect(invoiceProblem({ ...invoice, lines: [goods({ receipt_line_id: "", max: null, expense_account_id: "a", description: "Repair", free_qty: "1" })] })).toBe("invoices.errors.freeNeedsReceipt");
  });

  it("sends free_qty only when there is some", () => {
    expect(invoiceBody({ ...invoice, lines: [goods({ free_qty: "2" })] }).lines).toEqual([{ receipt_line_id: "rl1", qty: 5, free_qty: 2 }]);
    expect(invoiceBody({ ...invoice, lines: [goods({ free_qty: "0" })] }).lines).toEqual([{ receipt_line_id: "rl1", qty: 5 }]);
    expect(invoiceBody({ ...invoice, lines: [goods({ free_qty: "" })] }).lines).toEqual([{ receipt_line_id: "rl1", qty: 5 }]);
  });

  it("a free qty change resends the lines on edit", () => {
    const original = { ...invoice, lines: [goods()] };

    expect(invoiceBody({ ...invoice, lines: [goods({ free_qty: "1" })] }, true, original)).toHaveProperty("lines");
    expect(invoiceBody({ ...invoice, lines: [goods()] }, true, original)).not.toHaveProperty("lines");
  });

  it("reads free qty back into the form", () => {
    const line = { id: "l1", line_no: 1, receipt_line_id: "rl1", item_id: "i1", expense_account_id: null, description: null, uom_id: "kg", qty: "5.0000", unit_price: "2.0000", tax_group_code: null, net_amount: "10", tax_amount: "0", line_total: "10", item_name: "Rice", uom_code: "kg", expense_account_name: null, receipt_number: "GRN-1" };
    const doc = { supplier_id: "s1", supplier_invoice_no: "INV-1", invoice_date: "2026-11-01", due_date: null, declared_total: null, notes: null, lines: [{ ...line, free_qty: "2.0000", free_cost_adjustment: "-4.0000" }, { ...line, id: "l2" }] } as unknown as PurchaseInvoice;

    expect(invoiceValues(doc).lines.map((row) => row.free_qty)).toEqual(["2", ""]);
  });
});

describe("adding lines from a receipt", () => {
  const lines = [
    { id: "a", item_name: "Olive oil", uom_code: "L", qty_received: "1.0000", qty_invoiced: "1.0000" },
    { id: "b", item_name: "Rice", uom_code: "KG", qty_received: "10.0000", qty_invoiced: "4.0000" },
    { id: "c", item_name: "Salt", uom_code: "KG", qty_received: "2.0000", qty_invoiced: "0.0000" },
  ];

  it("shows every line and only lets open ones be picked", () => {
    const rows = receiptPickRows(lines, new Set(["c"]));

    expect(rows.map((row) => [row.id, row.open, row.selectable])).toEqual([
      ["a", 0, false],
      ["b", 6, true],
      ["c", 2, false],
    ]);
    expect(rows[2]?.onInvoice).toBe(true);
  });
});
