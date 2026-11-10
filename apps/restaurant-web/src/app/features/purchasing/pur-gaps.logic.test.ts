import {
  describe,
  expect,
  it,
} from "vitest";

import {
  invoiceBody,
  invoiceProblem,
  paymentBody,
  type InvoiceValues,
} from "./docs/invoices";

import {
  clampDays,
  confirmExpiredPrices,
  currencyKey,
  daysLeftTone,
  expiredPrice,
  finalTone,
  idempotencyState,
  intentKey,
  isBelowMinimum,
  isForeign,
  missingWeights,
  overlapConflict,
  overrideProblem,
  rateMissing,
  rateValue,
  recalcBody,
  rowsOf,
  weightValue,
} from "./pur-gaps";

const serverError = (status: number, data: Record<string, unknown>) => ({ isAxiosError: true, message: "x", response: { status, data } });

describe("server replies of the gaps addendum", () => {
  it("reads the overlapping agreement", () => {
    expect(overlapConflict(serverError(409, { code: "SUPPLIER_ITEM_OVERLAP", conflicting_id: "x", valid_from: "2026-01-01", valid_to: null }))).toEqual({ from: "2026-01-01", to: null });
    expect(overlapConflict(serverError(409, { code: "OTHER" }))).toBeNull();
  });

  it("reads an expired agreed price", () => {
    expect(expiredPrice(serverError(422, { code: "AGREED_PRICE_EXPIRED", line_no: 2, agreed_price: "1.5000", valid_to: "2026-10-31" }))).toEqual({ lineNo: 2, price: "1.5000", validTo: "2026-10-31" });
    expect(expiredPrice(serverError(422, { code: "BELOW_MIN_ORDER_QTY" }))).toBeNull();
    expect(isBelowMinimum(serverError(422, { code: "BELOW_MIN_ORDER_QTY" }))).toBe(true);
  });

  it("counts missing weights and reads a missing rate", () => {
    expect(missingWeights(serverError(422, { code: "ITEM_WEIGHT_MISSING", item_ids: ["a", "b"] }))).toBe(2);
    expect(missingWeights(serverError(422, { code: "X" }))).toBeNull();
    expect(rateMissing(serverError(422, { code: "FX_RATE_MISSING", from_currency: "USD", to_currency: "JOD", date: "2026-11-01" }))).toEqual({ from: "USD", to: "JOD", date: "2026-11-01" });
  });

  it("tells the two idempotency conflicts apart (Z2 §5)", () => {
    expect(idempotencyState(serverError(409, { code: "IDEMPOTENCY_IN_PROGRESS" }))).toBe("in_progress");
    expect(idempotencyState(serverError(409, { code: "IDEMPOTENCY_KEY_REUSED" }))).toBe("reused");
    expect(idempotencyState(serverError(422, { code: "VALIDATION_FAILED" }))).toBeNull();
  });
});

describe("order lines with an expired price", () => {
  it("confirms only the lines without a typed price", () => {
    const body = confirmExpiredPrices({ supplier_id: "s", lines: [{ item_id: "a", qty: 1 }, { item_id: "b", qty: 1, unit_price: 2 }] });

    expect(body.lines[0]).toEqual({ item_id: "a", qty: 1, confirm_expired_price: true });
    expect(body.lines[1]).toEqual({ item_id: "b", qty: 1, unit_price: 2 });
  });
});

describe("numbers", () => {
  it("checks weights and rates", () => {
    expect(weightValue("0,250")).toBe("0.250");
    expect(weightValue("1.1234567")).toBeNull();
    expect(weightValue("0")).toBeNull();
    expect(rateValue("0.70900000")).toBe("0.70900000");
    expect(rateValue("1.123456789")).toBeNull();
  });

  it("checks an override", () => {
    expect(overrideProblem("101", "Good reason")).toBe("score");
    expect(overrideProblem("75", "bad")).toBe("reason");
    expect(overrideProblem("75.5", "Late but fixed")).toBeNull();
  });

  it("tones and ranges", () => {
    expect(finalTone("59.9")).toBe("danger");
    expect(finalTone("60")).toBe("warning");
    expect(finalTone(null)).toBe("neutral");
    expect(recalcBody("", "")).toEqual({});
    expect(recalcBody("2026-10-01", "")).toBeNull();
    expect(recalcBody("2026-10-01", "2026-10-31")).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(clampDays("400")).toBe(30);
    expect(clampDays("14")).toBe(14);
    expect(daysLeftTone(3)).toBe("danger");
    expect(daysLeftTone(10)).toBe("warning");
    expect(daysLeftTone(20)).toBe("info");
  });

  it("reads bare and wrapped lists", () => {
    expect(rowsOf([1])).toEqual([1]);
    expect(rowsOf({ items: [2] })).toEqual([2]);
    expect(rowsOf(null)).toEqual([]);
  });

  it("keeps one key per intent", () => {
    const keys = new Map<string, string>();
    let n = 0;
    const make = () => `k${++n}`;

    expect(intentKey(keys, "v1", make)).toBe("k1");
    expect(intentKey(keys, "v1", make)).toBe("k1");
    expect(intentKey(keys, "v2", make)).toBe("k2");
  });
});

describe("foreign invoices (BR-PUR-13)", () => {
  const values: InvoiceValues = { supplier_id: "s", supplier_invoice_no: "A1", invoice_date: "2026-11-01", due_date: "", declared_total: "", notes: "", lines: [{ key: "1", receipt_line_id: "r", label: "x", max: null, expense_account_id: "", description: "", qty: "1", unit_price: "", tax_group_code: "" }] };

  it("knows a foreign invoice", () => {
    expect(isForeign({ currency_code: "USD", exchange_rate: "0.709" })).toBe(true);
    expect(isForeign({ currency_code: "JOD", exchange_rate: "1" })).toBe(false);
    expect(isForeign({ currency_code: null, exchange_rate: null })).toBe(false);
    expect(currencyKey({ currency_code: "usd", exchange_rate: "0.7" })).toBe("USD");
    expect(currencyKey({})).toBe("");
  });

  it("sends the currency and rate", () => {
    expect(invoiceBody({ ...values, currency_code: "usd", exchange_rate: "0,709" })).toMatchObject({ currency_code: "USD", exchange_rate: "0.709" });
    expect(invoiceBody(values)).not.toHaveProperty("currency_code");
  });

  it("refuses a rate without a currency", () => {
    expect(invoiceProblem({ ...values, exchange_rate: "1.2" })).toBe("gaps.fx.badRate");
    expect(invoiceProblem({ ...values, currency_code: "US" })).toBe("gaps.fx.badCurrency");
    expect(invoiceProblem({ ...values, currency_code: "USD", exchange_rate: "0.7" })).toBeNull();
  });

  it("pays one currency at a time", () => {
    const base = { supplier_id: "s", cash_account_id: "c", voucher_date: "2026-11-01", payment_method: "", reference: "" };
    const open = [
      { id: "a", balance: "10", currency_code: "USD", exchange_rate: "0.7" },
      { id: "b", balance: "10", currency_code: null, exchange_rate: null },
    ];

    expect(paymentBody({ ...base, amounts: { a: "5", b: "5" } }, open)).toBeNull();
    expect(paymentBody({ ...base, amounts: { a: "5" }, settlement_rate: "0.71" }, open)).toMatchObject({ settlement_rate: "0.71" });
    expect(paymentBody({ ...base, amounts: { b: "5" }, settlement_rate: "0.71" }, open)).toBeNull();
    expect(paymentBody({ ...base, amounts: { b: "5" } }, open)).toMatchObject({ allocations: [{ invoice_id: "b", amount: "5" }] });
  });
});
