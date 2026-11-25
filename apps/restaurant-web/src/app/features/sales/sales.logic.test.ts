import {
  describe,
  expect,
  it,
} from "vitest";

import {
  activityProblem,
  agingBucket,
  agingOf,
  agingTotals,
  allocationProblem,
  amountOf,
  autoAllocate,
  availableCredit,
  chequeActionProblem,
  chequeActions,
  compareProblem,
  contactProblems,
  contractBody,
  contractProblems,
  creditEstimate,
  creditGoodsBody,
  creditLinesBody,
  creditNoteActions,
  creditPicksProblem,
  creditTone,
  creditUsePct,
  customerBody,
  customerProblems,
  documentActions,
  documentProblems,
  emptyContract,
  emptyDocument,
  emptyInvoice,
  emptyLine,
  EMPTY_CUSTOMER,
  escapeHtml,
  freeQtyOf,
  fromDocumentBody,
  goodsReturnKey,
  hasFreeQty,
  invoiceActions,
  invoiceBalance,
  invoiceBody,
  invoiceProblems,
  lineProblems,
  linesEstimate,
  nonZeroAmount,
  numberOf,
  paymentVoucherActions,
  priceAgreementProblems,
  proportional,
  rangeProblem,
  receiptActions,
  receiptBody,
  receiptProblems,
  emptyReceipt,
  roundUnits,
  runningBalances,
  sellerLine,
  settingsBody,
  settingsProblems,
  splitBody,
  splitProblem,
  statusProblem,
  stockShortage,
  voucherTypeProblems,
  writeOffReasonOk,
  type SettingsValues,
} from "./sales-logic";

describe("amounts", () => {
  it("parses up to 4 decimals into numbers", () => {
    expect(amountOf("125.5")).toBe(125.5);
    expect(amountOf("10,25")).toBe(10.25);
    expect(amountOf("1.23456")).toBeNull();
    expect(amountOf("-3")).toBeNull();
    expect(amountOf("")).toBeNull();
  });

  it("reads document numbers, never ids", () => {
    expect(numberOf({ id: "uuid", invoice_no: "INV-2026-000001" })).toBe("INV-2026-000001");
    expect(numberOf({ id: "uuid" })).toBe("—");
  });
});

describe("customers", () => {
  it("needs the Arabic legal name and a tax number for a company", () => {
    const problems = customerProblems(EMPTY_CUSTOMER);

    expect(problems.legal_name_ar).toBe("validation.nameAr");
    expect(problems.tax_registration_no).toBe("validation.taxNoRequired");
    expect(customerProblems({ ...EMPTY_CUSTOMER, customer_type: "individual", legal_name_ar: "أحمد" })).toEqual({});
  });

  it("checks terms, currency and threshold", () => {
    const problems = customerProblems({ ...EMPTY_CUSTOMER, legal_name_ar: "شركة", tax_registration_no: "1", payment_terms_days: "400", default_currency_code: "JO", credit_warning_threshold_pct: "0" });

    expect(problems).toEqual({ payment_terms_days: "validation.terms", default_currency_code: "validation.currency", credit_warning_threshold_pct: "validation.pct" });
  });

  it("sends the type and limit only on create", () => {
    const values = { ...EMPTY_CUSTOMER, legal_name_ar: " شركة ", tax_registration_no: "T1", credit_limit: "1000", billing: { line1: "Main st", city: "", country: "" } };

    expect(customerBody(values, { create: true, withLimit: true })).toMatchObject({ customer_type: "company", credit_limit: 1000, legal_name_ar: "شركة", billing_address: { line1: "Main st" } });

    const edit = customerBody(values, { create: false });

    expect(edit).not.toHaveProperty("customer_type");
    expect(edit).not.toHaveProperty("credit_limit");
    expect(edit.sales_rep_user_id).toBeNull();
  });

  it("asks for a blacklist reason", () => {
    expect(statusProblem("blacklisted", " ")).toBe("validation.blacklistReason");
    expect(statusProblem("on_hold", "")).toBeNull();
  });

  it("checks contacts", () => {
    expect(contactProblems({ full_name: "", role: "", phone: "", email: "x", is_primary: false })).toEqual({ full_name: "validation.contactName", email: "validation.email" });
  });
});

describe("credit", () => {
  it("works out what's left and how much is used", () => {
    expect(availableCredit("1000.0000", "250.5000")).toBe(7_495_000n);
    expect(availableCredit("100", "150")).toBe(0n);
    expect(creditUsePct("800", "1000")).toBe(80);
    expect(creditUsePct("1", "0")).toBeNull();
  });

  it("colors by the warning threshold", () => {
    expect(creditTone(50, 80)).toBe("success");
    expect(creditTone(85, 80)).toBe("warning");
    expect(creditTone(100, 80)).toBe("danger");
    expect(creditTone(null, 80)).toBe("neutral");
  });
});

describe("lines and invoices", () => {
  it("needs an item or a description and a positive quantity", () => {
    const line = { ...emptyLine(), qty: "0" };

    expect(lineProblems(line)).toEqual({ item: "validation.lineItem", qty: "validation.qty" });
    expect(lineProblems({ ...line, description: "Catering", qty: "2" })).toEqual({});
  });

  it("estimates totals in ten-thousandths", () => {
    expect(linesEstimate([{ ...emptyLine(), qty: "3", unit_price: "1.335", discount_amount: "0.005" }])).toBe(40_000n);
  });

  it("validates and builds the invoice body", () => {
    const values = emptyInvoice("b1", "2026-11-10");

    expect(invoiceProblems(values)).toMatchObject({ customer_id: "validation.customer", lines: "validation.lines" });

    const ready = { ...values, customer_id: "c1", po_reference: " PO-7 ", lines: [{ ...emptyLine(), item_id: "i1", qty: "2", unit_price: "" }] };

    expect(invoiceProblems(ready)).toEqual({});
    expect(invoiceBody(ready, { create: true, clientId: "client-123" })).toEqual({ customer_id: "c1", branch_id: "b1", invoice_date: "2026-11-10", po_reference: "PO-7", client_generated_id: "client-123", lines: [{ item_id: "i1", qty: 2 }] });
    expect(invoiceBody(ready, { create: false })).not.toHaveProperty("customer_id");
  });

  it("offers the next steps by status", () => {
    expect(invoiceActions({ status: "draft" }, true)).toEqual(["edit", "submit", "cancel"]);
    expect(invoiceActions({ status: "draft" }, false)).toEqual(["edit", "post", "cancel"]);
    expect(invoiceActions({ status: "posted", collection_status: "paid" }, false)).toEqual(["credit_note", "void"]);
    expect(invoiceActions({ status: "posted", collection_status: "overdue" }, false)).toContain("write_off");
    expect(invoiceActions({ status: "reversed" }, false)).toEqual([]);
  });

  it("reads the balance", () => {
    expect(invoiceBalance({ total: "100.0000", paid_amount: "30.0000", credited_amount: "20.0000" })).toBe(500_000n);
    expect(invoiceBalance({ balance: "12.0000", total: "100" })).toBe(120_000n);
  });

  it("needs a long write-off reason and a future promise date", () => {
    expect(writeOffReasonOk("too short")).toBe(false);
    expect(writeOffReasonOk("Customer went out of business")).toBe(true);
    expect(activityProblem("promise_to_pay", "", "", "2026-11-10")).toBe("validation.promiseDate");
    expect(activityProblem("promise_to_pay", "2026-11-09", "", "2026-11-10")).toBe("validation.promisePast");
    expect(activityProblem("call", "", "", "2026-11-10")).toBeNull();
  });
});

describe("receipts and vouchers", () => {
  it("needs cheque details for a cheque", () => {
    const values = { ...emptyReceipt("b1", "c1"), amount: "50", payment_method: "cheque" as const };

    expect(Object.keys(receiptProblems(values)).sort()).toEqual(["cheque_bank", "cheque_drawer", "cheque_due_date", "cheque_no"]);
    expect(receiptBody({ ...values, payment_method: "cash", cheque_no: "1" }, { create: true })).not.toHaveProperty("cheque_no");
  });

  it("P2: a receipt amount above 999,999,999,999.9999 is refused before sending", () => {
    expect(receiptProblems({ ...emptyReceipt("b1", "c1"), amount: "1000000000000" }).amount).toBe("validation.amountTooBig");
    expect(receiptProblems({ ...emptyReceipt("b1", "c1"), amount: "999999999999.9999" }).amount).toBeUndefined();
  });

  it("offers actions by status", () => {
    expect(receiptActions({ status: "draft" })).toEqual(["edit", "post", "cancel"]);
    expect(receiptActions({ status: "posted", unallocated_amount: "0.0000" })).toEqual(["void"]);
    expect(receiptActions({ status: "posted", unallocated_amount: "5.0000" })).toEqual(["allocate", "void"]);
    expect(paymentVoucherActions({ status: "pending_approval" })).toEqual(["approve", "cancel"]);
  });

  it("follows the cheque life", () => {
    expect(chequeActions("received")).toEqual(["schedule-deposit", "deposit"]);
    expect(chequeActions("deposited")).toEqual(["clear", "bounce"]);
    expect(chequeActions("cleared")).toEqual([]);
    expect(chequeActionProblem("bounce", "", "")).toBe("validation.chequeNote");
    expect(chequeActionProblem("replace", "", "")).toBe("validation.chequeReplacement");
    expect(chequeActionProblem("deposit", "", "")).toBeNull();
  });
});

describe("allocations", () => {
  const invoices = [
    { id: "late", due_date: "2026-10-30", balance: 300_000n },
    { id: "old", due_date: "2026-09-01", balance: 200_000n },
    { id: "none", due_date: null, balance: 500_000n },
    { id: "paid", due_date: "2026-01-01", balance: 0n },
  ];

  it("pays the oldest due first until the money runs out", () => {
    expect(autoAllocate(400_000n, invoices)).toEqual([
      { invoice_id: "old", amount: 200_000n },
      { invoice_id: "late", amount: 200_000n },
    ]);
    expect(autoAllocate(2_000_000n, invoices).map((row) => row.invoice_id)).toEqual(["old", "late", "none"]);
  });

  it("keeps each allocation within both balances", () => {
    expect(allocationProblem("10", 50_000n, 200_000n)).toBe("validation.overVoucher");
    expect(allocationProblem("10", 500_000n, 50_000n)).toBe("validation.overInvoice");
    expect(allocationProblem("0", 500_000n, 500_000n)).toBe("validation.amountPositive");
    expect(allocationProblem("5", 500_000n, 500_000n)).toBeNull();
  });

  it("checks a manual split", () => {
    expect(splitProblem([{ amount: "20", balance: 300_000n }, { amount: "15", balance: 100_000n }], 1_000_000n)).toBe("validation.overInvoice");
    expect(splitProblem([{ amount: "20", balance: 300_000n }, { amount: "10", balance: 100_000n }], 250_000n)).toBe("validation.overVoucher");
    expect(splitBody([{ invoice_id: "a", amount: "2.5" }, { invoice_id: "b", amount: "" }])).toEqual([{ invoice_id: "a", amount: 2.5 }]);
  });
});

describe("rounding and credit notes", () => {
  it("rounds half away from zero to the currency", () => {
    expect(roundUnits(35_001n, 3)).toBe(35_000n);
    expect(roundUnits(35_005n, 3)).toBe(35_010n);
    expect(roundUnits(-35_005n, 2)).toBe(-35_000n);
    expect(proportional(70_000n, 1n, 2n, 3)).toBe(35_000n);
  });

  const lines = [{ id: "l1", qty: "3", line_total: "7.0000" }];

  it("credits half a JOD invoice as 3.500 and the rest exactly", () => {
    expect(creditEstimate(lines, { l1: "1.5" }, 3)).toBe(35_000n);
    expect(creditEstimate([{ id: "l1", qty: "3", line_total: "10.0000" }], { l1: "1" }, 3)).toBe(33_330n);
    expect(creditEstimate([{ id: "l1", qty: "3", credited_qty: "1", credited_amount: "3.3330", line_total: "10.0000" }], { l1: "2" }, 3)).toBe(66_670n);
  });

  it("checks quantities", () => {
    expect(creditPicksProblem(lines, {})).toBe("validation.pickLine");
    expect(creditPicksProblem(lines, { l1: "4" })).toBe("validation.overQty");
    expect(creditPicksProblem(lines, { l1: "1" })).toBeNull();
    expect(creditLinesBody({ l1: "1", l2: "" })).toEqual([{ invoice_line_id: "l1", qty: 1 }]);
  });

  it("offers apply and refund only with credit left", () => {
    expect(creditNoteActions({ status: "posted", available_credit: "1.0000" })).toEqual(["apply", "refund"]);
    expect(creditNoteActions({ status: "posted", available_credit: "0.0000" })).toEqual([]);
    expect(creditNoteActions({ status: "draft" })).toEqual(["post", "cancel"]);
  });
});

describe("documents", () => {
  it("moves a quote and an order along", () => {
    expect(documentActions({ doc_type: "quote", status: "sent" })).toEqual(["accept", "reject", "cancel"]);
    expect(documentActions({ doc_type: "quote", status: "accepted" })).toContain("convert");
    expect(documentActions({ doc_type: "order", status: "confirmed" })).toEqual(["deliver", "invoice", "cancel"]);
    expect(documentActions({ doc_type: "delivery_note", status: "issued" })).toEqual(["invoice"]);
  });

  it("needs a validity date on a quote", () => {
    const quote = { ...emptyDocument("quote", "b1", "2026-11-10"), customer_id: "c", lines: [{ ...emptyLine(), description: "x" }] };

    expect(documentProblems(quote)).toEqual({ valid_until: "validation.validUntil" });
    expect(documentProblems({ ...quote, valid_until: "2026-11-01" })).toEqual({ valid_until: "validation.validUntilBefore" });
  });

  it("sends no lines when everything left is taken", () => {
    const source = [{ id: "s1", qty: "5", delivered_qty: "2" }, { id: "s2", qty: "1" }];

    expect(fromDocumentBody(source, { s1: "3", s2: "1" }, "deliver")).toEqual({});
    expect(fromDocumentBody(source, { s1: "1" }, "deliver", { notes: " part " })).toEqual({ lines: [{ source_line_id: "s1", qty: 1 }], notes: "part" });
  });
});

describe("price agreements and contracts", () => {
  it("checks the period", () => {
    expect(priceAgreementProblems({ customer_id: "c", item_id: "i", agreed_price: "2", valid_from: "2026-11-10", valid_to: "2026-11-01" })).toEqual({ valid_to: "validation.periodOrder" });
  });

  it("needs milestones for a milestone contract and an amount otherwise", () => {
    const base = { ...emptyContract("b1", "2026-11-10"), customer_id: "c", external_operational_contract_id: "CTR-1" };

    expect(contractProblems(base)).toEqual({ billing_amount: "validation.amount" });
    expect(contractProblems({ ...base, billing_schedule: "milestone" })).toEqual({ milestones: "validation.milestonesMin" });

    const milestone = { ...base, billing_schedule: "milestone" as const, milestones: [{ key: "1", milestone_ref: "M1", description: "Setup", amount: "100", due_date: "" }] };

    expect(contractProblems(milestone)).toEqual({});
    expect(contractBody(milestone)).toMatchObject({ milestones: [{ milestone_ref: "M1", description: "Setup", amount: 100 }] });
    expect(contractBody(milestone)).not.toHaveProperty("billing_amount");
  });
});

describe("reports", () => {
  it("limits the statement to 24 months", () => {
    expect(rangeProblem("2024-01-01", "2025-12-31")).toBeNull();
    expect(rangeProblem("2024-01-01", "2026-01-02")).toBe("validation.rangeTooLarge");
    expect(rangeProblem("2026-02-01", "2026-01-01")).toBe("validation.rangeOrder");
  });

  it("checks the comparison period", () => {
    expect(compareProblem("2026-10-01", "2026-10-31", "2026-09-01", "")).toBe("validation.compareIncomplete");
    expect(compareProblem("2026-10-01", "2026-10-31", "2026-10-15", "2026-11-15")).toBe("validation.compareOverlap");
    expect(compareProblem("2026-10-01", "2026-10-31", "2026-09-01", "2026-09-30")).toBeNull();
  });

  it("puts open amounts in aging buckets", () => {
    expect(agingBucket("2026-11-10", "2026-11-10")).toBe("current");
    expect(agingBucket("2026-11-01", "2026-11-10")).toBe("d1_30");
    expect(agingBucket("2026-09-20", "2026-11-10")).toBe("d31_60");
    expect(agingBucket("2026-08-20", "2026-11-10")).toBe("d61_90");
    expect(agingBucket("2026-01-01", "2026-11-10")).toBe("d90_plus");
    expect(agingBucket(null, "2026-11-10")).toBe("current");
  });

  it("reads aging rows in several spellings and sums them", () => {
    const one = agingOf({ current: "10.0000", days_1_30: "5.0000", over_90: "1.0000" });

    expect(one).toMatchObject({ current: 100_000n, d1_30: 50_000n, d90_plus: 10_000n, total: 160_000n });
    expect(agingTotals([{ buckets: { d31_60: "2" }, total: "2" }, { current: "1" }]).total).toBe(30_000n);
  });

  it("runs the statement balance", () => {
    expect(runningBalances("10", [{ debit: "5" }, { credit: "3" }, { balance: "1" }, { debit: "1" }])).toEqual([150_000n, 120_000n, 10_000n, 20_000n]);
  });
});

describe("voucher types and settings", () => {
  it("checks codes and prefixes", () => {
    expect(voucherTypeProblems({ code: "a", name: "", direction: "receipt", numbering_prefix: "R-1", reset_frequency: "never", auto_approve_max_amount: "x", counter_mapping_key: "accounts_receivable", is_active: true })).toEqual({
      code: "validation.code",
      name: "validation.name100",
      numbering_prefix: "validation.prefix",
      auto_approve_max_amount: "validation.amount",
    });
  });

  const before: SettingsValues = { default_payment_terms_days: "30", credit_warning_threshold_pct: "80", due_soon_days: "7", invoice_approval_required: false, default_revenue_key: "", tax_channel: "", price_discount_approval_pct: "10", override_valid_hours: "24", free_goods_cost_account: "cogs" };

  it("sends only what changed", () => {
    expect(settingsBody({ ...before, due_soon_days: "10", invoice_approval_required: true }, before)).toEqual({ due_soon_days: 10, invoice_approval_required: true });
    expect(settingsProblems({ ...before, override_valid_hours: "0", due_soon_days: "61" })).toEqual({ override_valid_hours: "validation.hours", due_soon_days: "validation.dueSoon" });
  });

  it("sends the free goods cost account only when changed", () => {
    expect(settingsBody(before, before)).toEqual({});
    expect(settingsBody({ ...before, free_goods_cost_account: "promotion_expense" }, before)).toEqual({ free_goods_cost_account: "promotion_expense" });
  });
});

describe("printing", () => {
  it("escapes every text", () => {
    expect(escapeHtml(`<b onclick="x">'&'</b>`)).toBe("&lt;b onclick=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/b&gt;");
    expect(escapeHtml(null)).toBe("");
  });
});

describe("O1 / X5 on sales documents", () => {
  it("special tax shows only when not zero", () => {
    expect(nonZeroAmount("44.0000")).toBe("44.0000");
    expect(nonZeroAmount("0.0000")).toBeNull();
    expect(nonZeroAmount(null)).toBeNull();
    expect(nonZeroAmount("")).toBeNull();
  });

  it("the seller line has a legal name, else nothing", () => {
    expect(sellerLine({ legal_name: " S Restaurants ", tax_number: "123", source: "branch_tax_identity" })).toEqual({ name: "S Restaurants", taxNumber: "123" });
    expect(sellerLine({ legal_name: "S", tax_number: "", source: "restaurant_profile" })).toEqual({ name: "S", taxNumber: null });
    expect(sellerLine({ legal_name: "S", source: "missing" })).toBeNull();
    expect(sellerLine(null)).toBeNull();
  });
});

describe("posting with stock (Nov 2026)", () => {
  const item = { ...emptyLine(), item_id: "i1", item_name: "Burger", qty: "2", unit_price: "5" };

  it("free qty sits on menu-item lines only and is 0 or more", () => {
    expect(lineProblems({ ...item, free_qty: "1" })).toEqual({});
    expect(lineProblems({ ...item, free_qty: "-1" })).toEqual({ free_qty: "validation.freeQty" });
    expect(lineProblems({ ...item, free_qty: "x" })).toEqual({ free_qty: "validation.freeQty" });
    expect(lineProblems({ ...emptyLine(), description: "Service", free_qty: "1" })).toEqual({ free_qty: "validation.freeQtyNeedsItem" });
    expect(lineProblems({ ...emptyLine(), description: "Service", free_qty: "0" })).toEqual({});
  });

  it("sends free qty only on item lines and only when above 0", () => {
    const body = invoiceBody({ ...emptyInvoice("b1"), customer_id: "c1", lines: [{ ...item, free_qty: "1.5" }, { ...item, free_qty: "0" }, { ...emptyLine(), description: "Delivery", free_qty: "3" }] }, { create: false });

    expect(body.lines).toEqual([{ qty: 2, item_id: "i1", unit_price: 5, free_qty: 1.5 }, { qty: 2, item_id: "i1", unit_price: 5 }, { qty: 1, description: "Delivery" }]);
  });

  it("the estimate counts the paid qty only", () => {
    expect(linesEstimate([{ ...item, free_qty: "10" }])).toBe(linesEstimate([item]));
  });

  it("reads free qty of saved lines", () => {
    expect(freeQtyOf({ free_qty: "2.0000" })).toBe(2);
    expect(freeQtyOf({ free_qty: "0.0000" })).toBeNull();
    expect(freeQtyOf({})).toBeNull();
    expect(hasFreeQty([{ free_qty: "0" }, { free_qty: "1" }])).toBe(true);
    expect(hasFreeQty([{ free_qty: null }])).toBe(false);
    expect(hasFreeQty(undefined)).toBe(false);
  });

  it("credit note goods: condition only when returned", () => {
    expect(creditGoodsBody(false, "damaged")).toEqual({ goods_returned: false });
    expect(creditGoodsBody(true, "good")).toEqual({ goods_returned: true, goods_condition: "good" });
    expect(creditGoodsBody(true, "damaged")).toEqual({ goods_returned: true, goods_condition: "damaged" });
    expect(goodsReturnKey({})).toBeNull();
    expect(goodsReturnKey({ goods_returned: false })).toBe("creditNotes.goodsNotReturned");
    expect(goodsReturnKey({ goods_returned: true, goods_condition: "good" })).toBe("creditNotes.goodsReturnedGood");
    expect(goodsReturnKey({ goods_returned: true, goods_condition: "damaged" })).toBe("creditNotes.goodsReturnedDamaged");
  });

  it("a stock shortage names the item and its line", () => {
    const lines = [{ id: "l1", item_name: "Tea" }, { id: "l2", item_name: "Burger" }];

    expect(stockShortage({ item_name: "Beef patty", invoice_line_id: "l2" }, lines)).toEqual({ item: "Beef patty", line: 2 });
    expect(stockShortage({ invoice_line_id: "l1" }, lines)).toEqual({ item: "Tea", line: 1 });
    expect(stockShortage({ item_name: "Beef patty" })).toEqual({ item: "Beef patty", line: null });
    expect(stockShortage(null)).toEqual({ item: null, line: null });
  });
});
