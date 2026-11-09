import {
  describe,
  expect,
  it,
} from "vitest";

import {
  ackSecondsProblem,
  amountProblem,
  depositOptions,
  distributionBody,
  distributionProblems,
  myPinProblems,
  periodBody,
  periodEnd,
  pluCode,
  pluProblem,
  quickNoteBody,
  quickNoteProblems,
  rangeProblem,
  readinessSteps,
  settledBody,
  settledProblems,
  settlementBody,
  settlementProblems,
  sharesOf,
  tipSettingsBody,
  tipSettingsProblems,
  tipTotals,
  wasteOf,
  warningsOf,
  weightsTotal,
  branchSettingsBody,
  branchSettingsValues,
  chequeActionBody,
  chequeActionProblem,
  chequeActions,
  customerRows,
  discountRowBody,
  discountRowProblems,
  escapeHtml,
  handoverBody,
  handoverProblems,
  listOf,
  pageCount,
  pageOf,
  permissionKey,
  pinProblem,
  policyBody,
  policyProblems,
  policyValues,
  poolOf,
  receiptHtml,
  receiptLines,
  reportRows,
  riskBand,
  riskOf,
  routeBody,
  routeTarget,
  sortRoutes,
  stationCode,
  varianceTone,
  wholeProblem,
} from "./pos-logic";

import type {
  Invoice,
} from "./pos-types";

describe("defensive lists", () => {
  it("reads a plain array, { items } or { data }, else empty", () => {
    expect(listOf([1, 2])).toEqual([1, 2]);
    expect(listOf({ items: [1] })).toEqual([1]);
    expect(listOf({ data: [3] })).toEqual([3]);
    expect(listOf({ nope: 1 })).toEqual([]);
    expect(listOf(null)).toEqual([]);
  });

  it("pages keep the server's numbers when given", () => {
    expect(pageOf({ items: [1, 2], total: 9, page: 2, limit: 2 })).toEqual({ items: [1, 2], total: 9, page: 2, limit: 2 });
    expect(pageOf([1], 1, 50)).toEqual({ items: [1], total: 1, page: 1, limit: 50 });
    expect(pageCount(0, 50)).toBe(1);
    expect(pageCount(101, 50)).toBe(3);
  });

  it("customers: any name field, never a row without id", () => {
    expect(customerRows({ items: [{ id: "c1", full_name: "Ali" }, { name: "x" }, { id: "c2", first_name: "Sara", last_name: "K", phone: "079" }] })).toEqual([
      { id: "c1", name: "Ali", phone: null },
      { id: "c2", name: "Sara K", phone: "079" },
    ]);
  });
});

describe("PIN rules (§1.1)", () => {
  it("4–8 digits only", () => {
    expect(pinProblem("123")).toBe("format");
    expect(pinProblem("12a4")).toBe("format");
    expect(pinProblem("123456789")).toBe("format");
  });

  it("no repeated digit, no run up or down", () => {
    expect(pinProblem("1111")).toBe("weak");
    expect(pinProblem("1234")).toBe("weak");
    expect(pinProblem("4321")).toBe("weak");
    expect(pinProblem("2580")).toBeNull();
  });
});

describe("amounts and numbers", () => {
  it("decimals, range, required", () => {
    expect(amountProblem("")).toBe("required");
    expect(amountProblem("", { required: false })).toBeNull();
    expect(amountProblem("12.345")).toBeNull();
    expect(amountProblem("12.3456")).toBe("amount");
    expect(amountProblem("12,5")).toBeNull();
    expect(amountProblem("101", { max: 100 })).toBe("amount");
    expect(amountProblem("0", { positive: true })).toBe("amount");
  });

  it("whole numbers in a range", () => {
    expect(wholeProblem("5", 1, 30)).toBeNull();
    expect(wholeProblem("31", 1, 30)).toBe("whole");
    expect(wholeProblem("1.5", 1, 30)).toBe("whole");
  });
});

describe("branch settings (§5.4, addendum §7)", () => {
  const before = branchSettingsValues({ branch_id: "b", sales_warehouse_id: "w1", cheque_approval_threshold: "500.000", cheque_alert_days: 3, tip_mode: "individual", qr_same_price: true });

  it("reads defaults when the server leaves fields out", () => {
    expect(branchSettingsValues(undefined)).toEqual({ warehouseId: "", chequeThreshold: "500", chequeAlertDays: "3", tipMode: "individual", qrSamePrice: true });
  });

  it("sends only what changed; the warehouse only when changed", () => {
    expect(branchSettingsBody(before, before)).toEqual({});
    expect(branchSettingsBody(before, { ...before, tipMode: "shared_by_hours" })).toEqual({ tip_mode: "shared_by_hours" });
    expect(branchSettingsBody(before, { ...before, warehouseId: "" })).toEqual({ sales_warehouse_id: null });
    expect(branchSettingsBody(before, { ...before, chequeThreshold: "500.0" })).toEqual({});
    expect(branchSettingsBody(before, { ...before, chequeThreshold: "750" })).toEqual({ cheque_approval_threshold: 750 });
  });
});

describe("cash policy (§2.2)", () => {
  it("strings become numbers; bad input is caught", () => {
    const values = policyValues({ threshold_amount: "2.0000", payout_approval_threshold: "50.0000", large_cash_in_threshold: "500.0000" });

    expect(values).toEqual({ threshold: "2", payout: "50", largeCashIn: "500" });
    expect(policyBody("b", values)).toEqual({ branch_id: "b", threshold_amount: 2, payout_approval_threshold: 50, large_cash_in_threshold: 500 });
    expect(policyProblems({ ...values, payout: "x" })).toEqual({ payout: "errors.amount" });
  });
});

describe("discount policy (§4.6)", () => {
  it("empty = no limit; no branch = restaurant-wide", () => {
    expect(discountRowBody(null, { roleCode: "CASHIER", maxPercent: "", compLimit: "" })).toEqual({ role_code: "CASHIER", max_discount_percent: null, comp_daily_limit: null });
    expect(discountRowBody("b", { roleCode: "WAITER", maxPercent: "10", compLimit: "5.5" })).toEqual({ branch_id: "b", role_code: "WAITER", max_discount_percent: 10, comp_daily_limit: 5.5 });
  });

  it("percent up to 100 with 2 decimals; a role is required", () => {
    expect(discountRowProblems({ roleCode: "", maxPercent: "101", compLimit: "" })).toEqual({ roleCode: "errors.role", maxPercent: "errors.percent" });
  });
});

describe("kitchen routes (§5.4)", () => {
  it("exactly one target", () => {
    expect(routeBody("b", "s", "item", "i")).toEqual({ branch_id: "b", station_id: "s", item_id: "i" });
    expect(routeBody("b", "s", "category", "c")).toEqual({ branch_id: "b", station_id: "s", category_id: "c" });
    expect(routeBody("b", "s", "default", "")).toEqual({ branch_id: "b", station_id: "s", is_default: true });
  });

  it("default first, then categories, then items", () => {
    const routes = [{ item_id: "i", category_id: null, is_default: false }, { item_id: null, category_id: null, is_default: true }, { item_id: null, category_id: "c", is_default: false }];

    expect(sortRoutes(routes).map(routeTarget)).toEqual(["default", "category", "item"]);
  });

  it("station codes fit the server's pattern", () => {
    expect(stationCode("Grill")).toBe("GRILL");
    expect(stationCode("شواء")).toMatch(/^ST_[A-Z0-9]{6}$/);
    expect(stationCode("Grill", 1)).toMatch(/^[A-Za-z0-9_-]{1,30}$/);
  });
});

describe("cheques (§6.3)", () => {
  it("actions follow the status", () => {
    expect(chequeActions("received")).toEqual(["schedule-deposit", "deposit"]);
    expect(chequeActions("deposited")).toEqual(["clear", "bounce"]);
    expect(chequeActions("bounced")).toEqual(["replace", "write-off"]);
    expect(chequeActions("cleared")).toEqual([]);
  });

  it("replace needs the new cheque number, write-off a note", () => {
    expect(chequeActionProblem("replace", { note: "", replacement: "" })).toBe("errors.replacement");
    expect(chequeActionProblem("write-off", { note: " ", replacement: "" })).toBe("errors.note");
    expect(chequeActionProblem("deposit", { note: "", replacement: "" })).toBeNull();
    expect(chequeActionBody("replace", { note: "", replacement: " 778 " })).toEqual({ replaced_by_cheque_no: "778" });
    expect(chequeActionBody("deposit", { note: "ok", replacement: "x" })).toEqual({ note: "ok" });
  });

  it("report rows read any label / count / amount field", () => {
    expect(reportRows({ items: [{ status: "bounced", count: 2, total: "40.000" }] })).toEqual([{ key: "bounced-0", label: "bounced", count: 2, amount: "40.000" }]);
    expect(reportRows(null)).toEqual([]);
  });
});

describe("drawers and handovers (§2.4, §2.7)", () => {
  it("variance tone: zero ok, over warns, short is red", () => {
    expect(varianceTone("0.0000")).toBe("success");
    expect(varianceTone("1.5")).toBe("warning");
    expect(varianceTone("-1")).toBe("danger");
    expect(varianceTone(null)).toBe("neutral");
  });

  it("a different amount needs a reason; empty = the counted amount", () => {
    expect(handoverProblems({ receivedBy: "", amount: "", reason: "" }, "100")).toEqual({ receivedBy: "errors.receiver" });
    expect(handoverProblems({ receivedBy: "u", amount: "90", reason: "" }, "100.0000")).toEqual({ reason: "errors.differenceReason" });
    expect(handoverProblems({ receivedBy: "u", amount: "100", reason: "" }, "100.0000")).toEqual({});
    expect(handoverBody({ cashSessionId: "s" }, { receivedBy: "u", amount: "", reason: "" }, "100")).toEqual({ cash_session_id: "s", received_by: "u" });
    expect(handoverBody({ businessDayId: "d" }, { receivedBy: "u", amount: "90", reason: "short" }, "100")).toEqual({ business_day_id: "d", received_by: "u", amount: 90, difference_reason: "short" });
  });
});

describe("remote approval, risk, tips pool", () => {
  it("permission codes become translation keys", () => {
    expect(permissionKey("pos.payment.reverse")).toBe("payment_reverse");
    expect(permissionKey("pos.credit.override")).toBe("credit_override");
  });

  it("risk is a 0–100 hint with numeric factors", () => {
    expect(riskBand(10)).toBe("low");
    expect(riskBand(55)).toBe("medium");
    expect(riskBand(80)).toBe("high");
    expect(riskOf({ score: 130, components: { void_rate: 3, label: "x", refunds: { value: 2 } } })).toEqual({ score: 100, band: "high", factors: [{ key: "void_rate", value: 3 }, { key: "refunds", value: 2 }] });
    expect(riskOf(undefined)).toEqual({ score: null, band: null, factors: [] });
  });

  it("pool rows with minutes from hours when needed", () => {
    expect(poolOf({ pool_total: "30.000", items: [{ user_id: "u", full_name: "Ali", hours: 2, share: "10.000" }] })).toEqual({ total: "30.000", rows: [{ userId: "u", name: "Ali", minutes: 120, share: "10.000" }] });
  });
});

describe("invoice print (§6.2)", () => {
  const invoice = {
    snapshot: {
      lines: [
        { id: "l1", name: "Burger", names: { ar: "برغر" }, quantity: "2.000", unit_price: "3.000", modifiers: [{ name: "Cheese" }], tax: { line_total: "6.960" } },
        { id: "l2", name: "Gone", quantity: "1", status: "removed" },
      ],
    },
  } as unknown as Invoice;

  it("active lines only, names in the reader's language", () => {
    expect(receiptLines(invoice, "ar")).toEqual([{ id: "l1", name: "برغر", extras: ["Cheese"], quantity: "2", total: "6.960" }]);
  });

  it("escapes every text and adds the copy stamp", () => {
    expect(escapeHtml(`<b a="1">&'`)).toBe("&lt;b a=&quot;1&quot;&gt;&amp;&#39;");

    const html = receiptHtml({ dir: "rtl", lang: "ar", title: "T", restaurant: "<x>", number: "BR-1", date: "d", stamp: "COPY 2", rows: [["Total", "6.960"]], lines: receiptLines(invoice, "en"), payments: [], money: (value) => value });

    expect(html).toContain("&lt;x&gt;");
    expect(html).toContain("COPY 2");
    expect(html).toContain('dir="rtl"');
    expect(html).not.toContain("<x>");
  });
});

describe("my PIN", () => {
  const ok = { pin: "4826", again: "4826", password: "secret" };

  it("passes a good PIN typed twice with the password", () => {
    expect(myPinProblems(ok)).toEqual({});
  });

  it("applies the PIN rules: 4–8 digits, not repeated, not a run", () => {
    expect(myPinProblems({ ...ok, pin: "123", again: "123" }).pin).toBe("errors.pin_format");
    expect(myPinProblems({ ...ok, pin: "123456789", again: "123456789" }).pin).toBe("errors.pin_format");
    expect(myPinProblems({ ...ok, pin: "1111", again: "1111" }).pin).toBe("errors.pin_weak");
    expect(myPinProblems({ ...ok, pin: "1234", again: "1234" }).pin).toBe("errors.pin_weak");
    expect(myPinProblems({ ...ok, pin: "9876", again: "9876" }).pin).toBe("errors.pin_weak");
  });

  it("needs the same PIN twice and the current password", () => {
    expect(myPinProblems({ ...ok, again: "4827" }).again).toBe("errors.pinMismatch");
    expect(myPinProblems({ ...ok, password: "" }).password).toBe("errors.password");
    expect(myPinProblems({ ...ok, password: "x".repeat(201) }).password).toBe("errors.passwordLong");
  });
});

describe("PLU codes", () => {
  it("keeps 1–12 letters and digits, in capitals", () => {
    expect(pluCode(" ab-12 ")).toBe("AB12");
    expect(pluCode("abcdefghijklmnop")).toBe("ABCDEFGHIJKL");
  });

  it("accepts 1–12 alphanumerics only", () => {
    expect(pluProblem("1")).toBeNull();
    expect(pluProblem("COFFEE12")).toBeNull();
    expect(pluProblem("")).toBe("errors.plu");
    expect(pluProblem("ABCDEFGHIJKLM")).toBe("errors.plu");
    expect(pluProblem("A-1")).toBe("errors.plu");
  });
});

describe("kitchen acknowledgement", () => {
  it("takes whole seconds from 10 to 3600", () => {
    expect(ackSecondsProblem("120")).toBeNull();
    expect(ackSecondsProblem("10")).toBeNull();
    expect(ackSecondsProblem("3600")).toBeNull();
    expect(ackSecondsProblem("9")).toBe("errors.ackSeconds");
    expect(ackSecondsProblem("3601")).toBe("errors.ackSeconds");
    expect(ackSecondsProblem("")).toBe("errors.ackSeconds");
  });
});

describe("quick notes", () => {
  it("needs a text, and a whole order when given", () => {
    expect(quickNoteProblems({ text: " ", sortOrder: "", isActive: true }).text).toBe("errors.noteText");
    expect(quickNoteProblems({ text: "x".repeat(201), sortOrder: "", isActive: true }).text).toBe("errors.noteTextLong");
    expect(quickNoteProblems({ text: "No onion", sortOrder: "1.5", isActive: true }).sortOrder).toBe("errors.sortOrder");
    expect(quickNoteProblems({ text: "No onion", sortOrder: "3", isActive: true })).toEqual({});
  });

  it("new: for a branch or every branch; edit: only what changed", () => {
    expect(quickNoteBody({ text: " No onion ", sortOrder: "2", isActive: true }, null, "b1")).toEqual({ branch_id: "b1", text: "No onion", sort_order: 2 });
    expect(quickNoteBody({ text: "No onion", sortOrder: "", isActive: true }, null, null)).toEqual({ text: "No onion" });
    expect(quickNoteBody({ text: "No onion", sortOrder: "2", isActive: false }, { text: "No onion", sort_order: 2, is_active: true }, "b1")).toEqual({ is_active: false });
  });
});

describe("waste log", () => {
  it("reads totals, reasons and rows defensively", () => {
    const view = wasteOf({
      items: [{ id: "l1", line_name: "Burger", quantity: "2", cost: "3.5000", reason_code: "quality_issue", voided_at: "2026-11-09T10:00:00Z", daily_no: 14 }],
      total_cost: "3.5000",
      by_reason: [{ reason_code: "quality_issue", count: 1, total_cost: "3.5000" }],
    });

    expect(view.totalCost).toBe("3.5000");
    expect(view.byReason).toEqual([{ reason: "quality_issue", count: 1, cost: "3.5000" }]);
    expect(view.items[0]).toMatchObject({ name: "Burger", quantity: "2", cost: "3.5000", reason: "quality_issue", orderNo: "14" });
    expect(wasteOf(null)).toEqual({ items: [], totalCost: "0", byReason: [] });
  });
});

describe("tip distribution", () => {
  it("role weights must add up to exactly 100", () => {
    expect(weightsTotal([{ percent: "33.33" }, { percent: "33.33" }, { percent: "33.34" }])).toBe(100);

    const base = { method: "by_role_weight" as const, includeServiceCharge: false };

    expect(tipSettingsProblems({ ...base, weights: [{ positionId: "p1", percent: "60" }, { positionId: "p2", percent: "40" }] })).toEqual({ weights: undefined, rows: {} });
    expect(tipSettingsProblems({ ...base, weights: [{ positionId: "p1", percent: "60" }, { positionId: "p2", percent: "30" }] }).weights).toBe("errors.weights100");
    expect(tipSettingsProblems({ ...base, weights: [{ positionId: "p1", percent: "50" }, { positionId: "p1", percent: "50" }] }).weights).toBe("errors.weightsDuplicate");
    expect(tipSettingsProblems({ ...base, weights: [] }).weights).toBe("errors.weightsEmpty");
    expect(tipSettingsProblems({ ...base, weights: [{ positionId: "", percent: "100" }] }).rows[0]).toBe("errors.position");
    expect(tipSettingsProblems({ method: "equal", includeServiceCharge: true, weights: [] })).toEqual({ rows: {} });
  });

  it("sends weights only for the role-weight method", () => {
    expect(tipSettingsBody("b1", { method: "equal", includeServiceCharge: true, weights: [{ positionId: "p1", percent: "100" }] })).toEqual({ branch_id: "b1", method: "equal", include_service_charge: true, role_weights: [] });
    expect(tipSettingsBody("b1", { method: "by_role_weight", includeServiceCharge: false, weights: [{ positionId: "p1", percent: "100" }] }).role_weights).toEqual([{ position_id: "p1", weight_percent: 100 }]);
  });

  it("checks the period and the payroll month", () => {
    expect(rangeProblem("2026-11-01", "2026-11-30")).toBeNull();
    expect(rangeProblem("2026-11-30", "2026-11-01")).toBe("errors.rangeOrder");
    expect(rangeProblem("", "2026-11-01")).toBe("errors.range");
    expect(distributionProblems({ start: "2026-11-01", end: "2026-11-15", payrollMonth: "2026-13", notes: "" }).payrollMonth).toBe("errors.month");
    expect(distributionBody("b1", { start: "2026-11-01", end: "2026-11-15", payrollMonth: "", notes: " " })).toEqual({ branch_id: "b1", period_start: "2026-11-01", period_end: "2026-11-15" });
  });

  it("reads shares, warnings and totals defensively", () => {
    expect(sharesOf({ shares: [{ employee_id: "e1", employee_name: "Sara", hours_worked: "7.5", share_amount: "12.0000" }] })[0]).toMatchObject({ name: "Sara", hours: 7.5, amount: "12.0000" });
    expect(warningsOf(["LEAVER_SHARE_NOT_IN_PAYROLL", { code: "LEAVER_SHARE_NOT_IN_PAYROLL", employee_name: "Ali" }, 3])).toEqual([{ code: "LEAVER_SHARE_NOT_IN_PAYROLL", name: null }, { code: "LEAVER_SHARE_NOT_IN_PAYROLL", name: "Ali" }]);
    expect(tipTotals({ tips_total: "10", service_charge_total: "5" })).toEqual({ tips: "10", service: "5", total: "15" });
    expect(tipTotals({ tips_total: "10", total_amount: "10.0000" }).total).toBe("10.0000");
  });
});

describe("operating periods", () => {
  it("suggests the end of a day, a week or a month", () => {
    expect(periodEnd("2026-11-09", "daily")).toBe("2026-11-09");
    expect(periodEnd("2026-11-09", "weekly")).toBe("2026-11-15");
    expect(periodEnd("2026-02-10", "monthly")).toBe("2026-02-28");
    expect(periodEnd("", "monthly")).toBe("");
  });

  it("no branch means every branch", () => {
    const values = { allBranches: true, type: "monthly" as const, name: " Nov ", start: "2026-11-01", end: "2026-11-30" };

    expect(periodBody("b1", values)).toEqual({ period_type: "monthly", name: "Nov", start_date: "2026-11-01", end_date: "2026-11-30" });
    expect(periodBody("b1", { ...values, allBranches: false }).branch_id).toBe("b1");
  });

  it("turns readiness into a checklist", () => {
    expect(readinessSteps({ ready: false, unclosed_days: ["2026-11-03"], unresolved_variances: 2, period_ended: true })).toEqual([
      { key: "ended", done: true, count: 0 },
      { key: "days", done: false, count: 1 },
      { key: "variances", done: false, count: 2 },
    ]);
    expect(readinessSteps(undefined).map((step) => step.done)).toEqual([false, true, true]);
  });
});

describe("settlements", () => {
  const values = { method: "card" as const, start: "2026-11-01", end: "2026-11-07", settled: "", fee: "1.25", tolerance: "", reference: " BNK-1 ", notes: "" };

  it("keeps empty optional fields out", () => {
    expect(settlementProblems(values)).toEqual({});
    expect(settlementBody("b1", values)).toEqual({ branch_id: "b1", payment_method: "card", period_start: "2026-11-01", period_end: "2026-11-07", fee_amount: 1.25, bank_reference: "BNK-1" });
  });

  it("needs the settled amount when recording it", () => {
    expect(settledProblems({ settled: "", fee: "", reference: "", notes: "" }).settled).toBe("errors.amount");
    expect(settledBody({ settled: "99.5", fee: "", reference: "", notes: "" })).toEqual({ settled_amount: 99.5 });
  });
});

describe("bank deposits for a handover", () => {
  it("leaves out voided ones and sorts newest first", () => {
    const rows = depositOptions({
      items: [
        { id: "d1", receipt_no: "R-1", deposit_date: "2026-11-01", amount: "100.0000", status: "posted" },
        { id: "d2", receipt_no: "R-2", deposit_date: "2026-11-05", amount: "50.0000", status: "draft", bank_name: "Arab Bank" },
        { id: "d3", receipt_no: "R-3", deposit_date: "2026-11-06", amount: "70.0000", status: "voided" },
        { id: "d4", receipt_no: "R-4", deposit_date: "2026-11-07", amount: "70.0000", status: "posted", void_requested_by: "u1" },
      ],
    });

    expect(rows.map((row) => row.receipt)).toEqual(["R-2", "R-1"]);
    expect(rows[0]?.bank).toBe("Arab Bank");
  });
});
