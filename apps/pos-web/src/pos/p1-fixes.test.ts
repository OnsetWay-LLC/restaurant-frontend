import { describe, expect, it } from "vitest";

import { attemptsLeft, stockItemName } from "./pos-errors";

import { discountProblem, lineBlocksMove } from "./pos-logic";

import type { Invoice, OrderDiscount } from "./pos-types";

import { invoiceHtml, sellerBlock, type InvoiceLabels } from "./print";

import { cashRefundAllowed, paidByMany, returnResultFrom, returnTotal, type ReturnablePayment } from "./returns";

const pay = (method: string, amount = "5.000"): ReturnablePayment => ({ id: method, method, amount, restored_amount: "0" });

describe("P1 §2 manual discount pre-check", () => {
  it("flags a bad value, a percent above 100 and an amount above the items", () => {
    expect(discountProblem("percent", null, null)).toBe("invalid");
    expect(discountProblem("amount", 0n, "10.000")).toBe("invalid");
    expect(discountProblem("percent", 100_000n, null)).toBeNull();
    expect(discountProblem("percent", 100_001n, null)).toBe("percentOver");
    expect(discountProblem("amount", 10_000n, "10.000")).toBeNull();
    expect(discountProblem("amount", 10_001n, "10.000")).toBe("amountOver");
  });

  it("leaves the amount to the server when the base is unknown", () => {
    expect(discountProblem("amount", 99_000_000n, null)).toBeNull();
  });
});

describe("P1 §3 move lines", () => {
  const discount = (source: OrderDiscount["source"], status: OrderDiscount["status"] = "active", lineId: string | null = "l1"): OrderDiscount => ({
    id: `${source}-${status}`,
    order_id: "o",
    line_id: lineId,
    source,
    kind: "amount",
    value: "1",
    amount: "1",
    reason_code: null,
    reason: null,
    status,
    created_at: "",
  });

  it("only a manual discount or comp on the line blocks it", () => {
    expect(lineBlocksMove({ discounts: [discount("promotion"), discount("vip_auto")] }, "l1")).toBe(false);
    expect(lineBlocksMove({ discounts: [discount("manual")] }, "l1")).toBe(true);
    expect(lineBlocksMove({ discounts: [discount("comp")] }, "l1")).toBe(true);
    expect(lineBlocksMove({ discounts: [discount("manual", "removed")] }, "l1")).toBe(false);
    expect(lineBlocksMove({ discounts: [discount("manual", "active", null)] }, "l1")).toBe(false);
  });
});

describe("P1 §1 / §4 error details", () => {
  it("names the short item", () => {
    expect(stockItemName({ item_name: " Flour " })).toBe("Flour");
    expect(stockItemName({ menu_item: { name: "Burger" } })).toBe("Burger");
    expect(stockItemName({ details: { item_name: "Beef" } })).toBe("Beef");
    expect(stockItemName({})).toBeNull();
  });

  it("reads attempts_left", () => {
    expect(attemptsLeft({ attempts_left: 2 })).toBe(2);
    expect(attemptsLeft({ attempts_left: "1" })).toBe(1);
    expect(attemptsLeft({ attempts_left: 0 })).toBe(0);
    expect(attemptsLeft({})).toBeNull();
  });
});

describe("P1 §5–§6 returns", () => {
  it("allows a cash refund only with a cash or cheque payment", () => {
    expect(cashRefundAllowed([])).toBe(true);
    expect(cashRefundAllowed([pay("card")])).toBe(false);
    expect(cashRefundAllowed([pay("card"), pay("cash")])).toBe(true);
    expect(cashRefundAllowed([pay("cheque")])).toBe(true);
  });

  it("knows a bill paid by several methods", () => {
    expect(paidByMany([pay("cash"), pay("cash")])).toBe(false);
    expect(paidByMany([pay("cash"), pay("loyalty_points")])).toBe(true);
  });

  it("reads the split result and sums it", () => {
    const result = returnResultFrom({
      refund_method: "split",
      amount: "2.683",
      split_refunds: [
        { id: "a", refund_no: "RF-1", method: "loyalty_points", amount: "2.683" },
        { id: "b", refund_no: "RF-2", method: "cash", amount: "8.657" },
      ],
      tender_restore: { method: "loyalty_points", restored_points: 268 },
    });

    expect(result.splits).toEqual([
      { refundNo: "RF-1", method: "loyalty_points", amount: "2.683" },
      { refundNo: "RF-2", method: "cash", amount: "8.657" },
    ]);
    expect(result.restoredPoints).toBe("268");
    expect(returnTotal("2.683", result)).toBe("11.340");
  });

  it("an older answer keeps the main amount", () => {
    const result = returnResultFrom({ amount: "4.000" });

    expect(result).toEqual({ splits: [], restoredPoints: null });
    expect(returnTotal("4.000", result)).toBe("4.000");
  });
});

describe("O1 §4 / X5 receipt", () => {
  const labels = { title: "T", invoiceNo: "N", order: "O", date: "D", subtotal: "S", discount: "Di", service: "Se", specialTax: "SPECIAL", tax: "Tx", tip: "Ti", total: "To", payments: "P", method: (method: string) => method, thanks: "Th", taxNumber: "TaxNo", commercialRegister: "CR" } satisfies InvoiceLabels;
  const invoice = (extra: Partial<Invoice>) =>
    ({
      id: "i",
      order_id: "o",
      invoice_no: "INV-1",
      business_date: "2026-11-11",
      issued_at: "2026-11-11T10:00:00Z",
      currency_code: "JOD",
      subtotal: "60",
      discount_total: "0",
      service_charge: "0",
      sales_tax: "16.64",
      tip_total: "0",
      grand_total: "120.64",
      status: "issued",
      snapshot: { order: { id: "o", daily_no: 1, order_type: "takeaway", table_id: null, customer_id: null }, lines: [], payments: [] },
      ...extra,
    }) as Invoice;

  it("prints the seller when there is one", () => {
    const block = sellerBlock({ legal_name: "S Co <x>", tax_number: "123", commercial_register: "987", source: "branch_tax_identity" }, labels);

    expect(block).toContain("S Co &lt;x&gt;");
    expect(block).toContain("TaxNo: <bdi>123</bdi>");
    expect(block).toContain("CR: <bdi>987</bdi>");
    expect(sellerBlock({ legal_name: "X", tax_number: null, commercial_register: null, source: "missing" }, labels)).toBe("");
    expect(sellerBlock(null, labels)).toBe("");
    expect(sellerBlock({ legal_name: " ", tax_number: null, commercial_register: null }, labels)).toBe("");
  });

  it("shows the special tax row only when not zero", () => {
    expect(invoiceHtml(invoice({ special_tax: "44.000" }), labels, "en", "ltr")).toContain("SPECIAL");
    expect(invoiceHtml(invoice({ special_tax: "0.000" }), labels, "en", "ltr")).not.toContain("SPECIAL");
    expect(invoiceHtml(invoice({}), labels, "en", "ltr")).not.toContain("SPECIAL");
  });
});
