import { describe, expect, it } from "vitest";

import { invoiceHtml, type InvoiceLabels } from "../print";

import type { Invoice } from "../pos-types";

import { PENDING_LINE, invoiceEinvoice, pendingText, pickEinvoice, readEinvoice, shouldRefresh } from "./einvoice-logic";

describe("pos e-invoice QR", () => {
  it("prints nothing without an enabled e-invoice", () => {
    expect(readEinvoice(undefined)).toBeNull();
    expect(readEinvoice({ enabled: false, qr_payload: "X", is_placeholder: true })).toBeNull();
    expect(readEinvoice({ enabled: true, status: "accepted", qr_payload: "", is_placeholder: false })).toBeNull();
    expect(invoiceEinvoice({ id: "i" })).toBeNull();
  });

  it("prints the payload, flagging a placeholder", () => {
    expect(readEinvoice({ enabled: true, qr_payload: "PENDING-EINV|EG|INV-1|x", is_placeholder: true })).toEqual({ payload: "PENDING-EINV|EG|INV-1|x", placeholder: true });
    expect(invoiceEinvoice({ einvoice: { enabled: true, qr_payload: "https://eta", is_placeholder: false } })).toEqual({ payload: "https://eta", placeholder: false });
  });

  it("asks again only for a placeholder, and keeps the invoice's QR when the refresh says nothing", () => {
    const pending = { payload: "P", placeholder: true };

    expect(shouldRefresh(pending)).toBe(true);
    expect(shouldRefresh({ payload: "F", placeholder: false })).toBe(false);
    expect(shouldRefresh(null)).toBe(false);
    expect(pickEinvoice(pending, undefined)).toBe(pending);
    expect(pickEinvoice(pending, { enabled: true, qr_payload: "FINAL", is_placeholder: false })).toEqual({ payload: "FINAL", placeholder: false });
    expect(pickEinvoice(pending, { enabled: true, qr_payload: "", is_placeholder: false })).toBeNull();
  });

  it("always carries the contract's pending line", () => {
    expect(pendingText("")).toBe(PENDING_LINE);
    expect(pendingText(PENDING_LINE)).toBe(PENDING_LINE);
    expect(pendingText("Pending e-invoice")).toContain(PENDING_LINE);
  });

  it("puts the QR and the pending line on the receipt", () => {
    const invoice = {
      id: "i",
      order_id: "o",
      invoice_no: "INV-1",
      business_date: "2026-11-11",
      issued_at: "2026-11-11T10:00:00Z",
      currency_code: "JOD",
      subtotal: "1",
      discount_total: "0",
      service_charge: "0",
      sales_tax: "0",
      tip_total: "0",
      grand_total: "1",
      status: "issued",
      snapshot: { order: { id: "o", daily_no: 1, order_type: "takeaway", table_id: null, customer_id: null }, lines: [], payments: [] },
    } as unknown as Invoice;
    const labels = { title: "T", invoiceNo: "N", order: "O", date: "D", subtotal: "S", discount: "Di", service: "Se", specialTax: "Sp", tax: "Tx", tip: "Ti", total: "To", payments: "P", method: (method: string) => method, thanks: "Th", taxNumber: "TN", commercialRegister: "CR" } satisfies InvoiceLabels;
    const withQr = invoiceHtml(invoice, labels, "en", "ltr", undefined, undefined, { label: "E-invoice", pending: PENDING_LINE, qr: { size: 21, path: "M0 0h1v1h-1z" } });

    expect(withQr).toContain('class="einv"');
    expect(withQr).toContain(PENDING_LINE);
    expect(invoiceHtml(invoice, labels, "en", "ltr")).not.toContain('class="einv"');
  });
});
