import {
  describe,
  expect,
  it,
} from "vitest";

import {
  amountProblem,
  autoMatchBody,
  autoMatchProblems,
  bankAccountBody,
  bankAccountLabel,
  bankAccountProblems,
  bankAccountValues,
  bookBody,
  bookProblems,
  bookRemaining,
  chequePayments,
  depositActions,
  depositAmount,
  depositBody,
  depositProblems,
  depositState,
  depositTotal,
  dueChangeProblem,
  gatewayBody,
  gatewayCode,
  gatewayProblems,
  gatewayValues,
  historyOf,
  ibanValid,
  issueBody,
  issueProblems,
  issuedActions,
  itemActions,
  itemBody,
  itemProblems,
  itemSignProblem,
  itemStage,
  matchActions,
  matchView,
  needsPaymentVoid,
  pageOf,
  pendingItemsOf,
  reasonProblem,
  reportActions,
  reportGroups,
  reportItems,
  reportProblems,
  scoreOf,
  statementFileProblem,
  statusFacts,
  sumOf,
  warningsOf,
  type DepositValues,
} from "./banking.logic";

import type {
  BankAccount,
} from "./banking-types";

const ACCOUNT: BankAccount = {
  id: "a1",
  bank_name: "Arab Bank",
  account_name: "Main",
  account_number: "0011223344",
  iban: "",
  swift_bic: null,
  currency_code: "JOD",
  gl_account_id: "gl1",
  fee_account_id: "fee1",
  interest_account_id: null,
  cheques_payable_account_id: null,
};

describe("money", () => {
  it("adds exactly and checks positive amounts", () => {
    expect(sumOf(["0.1", "0.2", null])).toBe("0.3000");
    expect(amountProblem("")).toBe("errors.amountRequired");
    expect(amountProblem("0")).toBe("errors.amount");
    expect(amountProblem("1.23456")).toBe("errors.amount");
    expect(amountProblem("12.5")).toBeNull();
  });

  it("checks reasons", () => {
    expect(reasonProblem(" a ")).toBe("errors.reasonShort");
    expect(reasonProblem("x".repeat(501))).toBe("errors.reasonLong");
    expect(reasonProblem("wrong bank")).toBeNull();
  });

  it("reads pages defensively", () => {
    expect(pageOf([{ id: 1 }])).toEqual({ items: [{ id: 1 }], total: 1, page: 1, limit: 50 });
    expect(pageOf({ items: [], total: 9, page: 2, limit: 5 })).toEqual({ items: [], total: 9, page: 2, limit: 5 });
  });
});

describe("bank accounts (§2)", () => {
  it("validates IBAN and SWIFT", () => {
    expect(ibanValid("GB82 WEST 1234 5698 7654 32")).toBe(true);
    expect(ibanValid("GB82WEST12345698765433")).toBe(false);
    expect(ibanValid("JO94CBJO0010000000000131000302")).toBe(true);

    const values = { ...bankAccountValues(null, "JOD"), bank_name: "B", account_number: "1", gl_account_id: "g", iban: "GB00XX", swift_bic: "ABC" };

    expect(bankAccountProblems(values, true)).toEqual({ iban: "errors.iban", swift_bic: "errors.swift" });
    expect(bankAccountProblems(bankAccountValues(null, ""), true)).toEqual({ bank_name: "errors.bankName", account_number: "errors.accountNumber", currency_code: "errors.currency", gl_account_id: "errors.glAccount" });
  });

  it("sends a full body on create and only changes on edit", () => {
    const values = { ...bankAccountValues(null, "jod"), bank_name: " Arab Bank ", account_number: "1", gl_account_id: "g", iban: "gb82 west 1234 5698 7654 32" };

    expect(bankAccountBody(values)).toEqual({ bank_name: "Arab Bank", account_number: "1", currency_code: "JOD", gl_account_id: "g", iban: "GB82WEST12345698765432" });

    const edited = { ...bankAccountValues(ACCOUNT), account_name: "", fee_account_id: "", swift_bic: "abcdjoam" };

    expect(bankAccountBody(edited, ACCOUNT)).toEqual({ account_name: null, swift_bic: "ABCDJOAM", fee_account_id: null });
    expect(bankAccountBody(bankAccountValues(ACCOUNT), ACCOUNT)).toEqual({});
  });

  it("labels without the full number and reads pending items", () => {
    expect(bankAccountLabel(ACCOUNT)).toBe("Main · Arab Bank · ••3344");
    expect(bankAccountLabel({ bank_name: "Cairo Amman", account_name: null, account_number: "99" })).toBe("Cairo Amman · ••99");
    expect(pendingItemsOf({ pending_items: 4 })).toBe(4);
    expect(pendingItemsOf({ pending_items: [1, 2] })).toBe(2);
    expect(pendingItemsOf({})).toBeNull();
  });

  it("keeps only known status fields", () => {
    expect(statusFacts({ reconciled_through: "2026-10-31", unmatched_lines: 3, other: "x", nested: {} })).toEqual([
      { key: "reconciled_through", kind: "day", value: "2026-10-31" },
      { key: "unmatched_lines", kind: "count", value: "3" },
    ]);
  });
});

describe("gateways (§2)", () => {
  it("makes a hidden code from the name", () => {
    expect(gatewayCode("Visa / Network", "ab12")).toBe("visa_network_ab12");
    expect(gatewayCode("بوابة الدفع", "ab12")).toBe("gateway_ab12");
  });

  it("validates and builds bodies", () => {
    expect(gatewayProblems({ ...gatewayValues(), settlement_days: "31" })).toEqual({ name: "errors.name", bank_account_id: "errors.bankAccount", settlement_days: "errors.settlementDays" });
    expect(gatewayBody({ ...gatewayValues(), name: "Visa", bank_account_id: "b", settlement_days: "2" }, null, "x1")).toEqual({ gateway_code: "visa_x1", name: "Visa", bank_account_id: "b", settlement_days: 2 });

    const before = { id: "g", gateway_code: "visa_x1", name: "Visa", bank_account_id: "b", settlement_days: 2, is_active: true };

    expect(gatewayBody({ ...gatewayValues(before), statement_keyword: "VISA", is_active: false }, before, "zz")).toEqual({ statement_keyword: "VISA", is_active: false });
  });
});

describe("cash deposits (§3)", () => {
  const base: DepositValues = { bank_account_id: "b", deposit_date: "2026-11-09", receipt_no: "R-1", source_type: "cash_session", sessions: [{ key: "1", cash_session_id: "s1", amount: "10.5" }, { key: "2", cash_session_id: "s2", amount: "4.5" }], source_account_id: "", amount: "" };

  it("validates sessions and treasury", () => {
    expect(depositProblems(base)).toEqual({});
    expect(depositProblems({ ...base, sessions: [{ key: "1", cash_session_id: "s1", amount: "1" }, { key: "2", cash_session_id: "s1", amount: "1" }] })).toEqual({ sessions: "errors.sessionTwice" });
    expect(depositProblems({ ...base, source_type: "treasury" })).toEqual({ source_account_id: "errors.sourceAccount", amount: "errors.amountRequired" });
  });

  it("builds the body and the total", () => {
    expect(depositTotal(base)).toBe("15.0000");
    expect(depositBody(base)).toEqual({ bank_account_id: "b", deposit_date: "2026-11-09", receipt_no: "R-1", source_type: "cash_session", sessions: [{ cash_session_id: "s1", amount: "10.5000" }, { cash_session_id: "s2", amount: "4.5000" }] });
    expect(depositBody({ ...base, source_type: "treasury", source_account_id: "c", amount: "7" })).toEqual({ bank_account_id: "b", deposit_date: "2026-11-09", receipt_no: "R-1", source_type: "treasury", source_account_id: "c", amount: "7.0000" });
    expect(depositAmount({ sources: [{ amount: "1" }, { amount: "2.25" }] })).toBe("3.2500");
  });

  it("offers the right steps (second person approves a void)", () => {
    const can = { approve: true, void: true, voidApprove: true };

    expect(depositActions({ status: "draft" }, "u1", can)).toEqual(["approve", "void"]);
    expect(depositActions({ status: "posted" }, "u1", can)).toEqual(["void"]);
    expect(depositState({ status: "posted", void_requested_by: "u1" })).toBe("void_requested");
    expect(depositActions({ status: "posted", void_requested_by: "u1" }, "u1", can)).toEqual(["void-reject"]);
    expect(depositActions({ status: "posted", void_requested_by: "u1" }, "u2", can)).toEqual(["void-approve", "void-reject"]);
    expect(depositActions({ status: "posted", void_requested_by: "u1" }, "u2", { ...can, voidApprove: false })).toEqual([]);
    expect(depositActions({ status: "voided" }, "u1", can)).toEqual([]);
  });
});

describe("statements and matching (§4–§5)", () => {
  it("checks the file", () => {
    expect(statementFileProblem(null)).toBe("errors.file");
    expect(statementFileProblem({ name: "a.csv", size: 6 * 1024 * 1024 })).toBe("errors.fileSize");
    expect(statementFileProblem({ name: "a.pdf", size: 10 })).toBe("errors.fileType");
    expect(statementFileProblem({ name: "a.STA", size: 10 })).toBeNull();
  });

  it("reads warnings and auto-match settings", () => {
    expect(warningsOf(["bad date", { line: 4, message: "no amount" }, 3])).toEqual(["bad date", "#4 — no amount"]);
    expect(autoMatchProblems({ threshold: "40", window_days: "61" })).toEqual({ threshold: "errors.threshold", window_days: "errors.windowDays" });
    expect(autoMatchBody({ threshold: "90", window_days: "" })).toEqual({ threshold: 90 });
  });

  it("reads nested or flat match rows", () => {
    expect(matchView({ statement_line: { line_date: "2026-11-01", amount: "5.0000", description: "POS" }, journal_entry: { id: "e1", entry_number: "JE-7" } })).toMatchObject({ lineDate: "2026-11-01", lineAmount: "5.0000", lineDescription: "POS", entryId: "e1", entryNumber: "JE-7" });
    expect(matchView({ line_amount: "-2", journal_entry_id: "e2", entry_date: "2026-11-02" })).toMatchObject({ lineAmount: "-2", entryId: "e2", entryDate: "2026-11-02" });
    expect(scoreOf("87.6")).toBe(88);
    expect(scoreOf(null)).toBeNull();
    expect(matchActions("suggested", { create: true, approve: true })).toEqual(["confirm", "unmatch"]);
    expect(matchActions("confirmed", { create: true, approve: false })).toEqual(["unmatch"]);
    expect(matchActions("cancelled", { create: true, approve: true })).toEqual([]);
  });
});

describe("unmatched items (§6)", () => {
  it("checks the sign of fees and interest", () => {
    expect(itemSignProblem("bank_fee", "5")).toBe("errors.feeSign");
    expect(itemSignProblem("bank_fee", "-5")).toBeNull();
    expect(itemSignProblem("interest", "-1")).toBe("errors.interestSign");
    expect(itemSignProblem("timing_difference", "-1")).toBeNull();
    expect(itemProblems({ item_type: "", counter_account_id: "", notes: "" }, "1")).toEqual({ item_type: "errors.itemType" });
  });

  it("builds create and edit bodies", () => {
    expect(itemBody({ item_type: "bank_fee", counter_account_id: "x", notes: "" }, "l1")).toEqual({ statement_line_id: "l1", item_type: "bank_fee", counter_account_id: "x" });
    expect(itemBody({ item_type: "error", counter_account_id: "x", notes: " typo " }, "l1")).toEqual({ statement_line_id: "l1", item_type: "error", notes: "typo" });
    expect(itemBody({ item_type: "timing_difference", counter_account_id: "x", notes: "" }, null)).toEqual({ item_type: "timing_difference", counter_account_id: null, notes: null });
  });

  it("walks the stages", () => {
    expect(itemStage({ item_id: null })).toBe("unclassified");
    expect(itemStage({ item_id: "i", resolution_status: "open" })).toBe("classified");
    expect(itemStage({ item_id: "i", posting_requested_at: "2026-11-01T10:00:00Z" })).toBe("awaiting_approval");
    expect(itemStage({ item_id: "i", journal_entry_id: "e" })).toBe("resolved");

    const can = { update: true, approve: true };

    expect(itemActions({ item_id: null }, can)).toEqual(["classify"]);
    expect(itemActions({ item_id: "i", item_type: "bank_fee" }, can)).toEqual(["edit", "post"]);
    expect(itemActions({ item_id: "i", item_type: "error" }, can)).toEqual(["edit"]);
    expect(itemActions({ item_id: "i", item_type: "interest", resolution_status: "pending_approval" }, can)).toEqual(["approve"]);
  });
});

describe("reconciliation reports (§7)", () => {
  it("checks the period", () => {
    expect(reportProblems({ bank_account_id: "", period_start: "2026-10-31", period_end: "2026-10-01" })).toEqual({ bank_account_id: "errors.bankAccount", period: "errors.periodOrder" });
  });

  it("groups items and keeps warnings", () => {
    const { items, warnings } = reportItems({ items: { items: [{ type: "deposit_in_transit", amount: "10" }, { type: "outstanding_payment", amount: "-4" }, { type: "deposit_in_transit", amount: "5" }, { type: "nope", amount: "1" }], warnings: ["unmatched suggestions"] } });

    expect(warnings).toEqual(["unmatched suggestions"]);
    expect(reportGroups(items).map((group) => [group.type, group.total, group.rows.length])).toEqual([["deposit_in_transit", "15.0000", 2], ["outstanding_payment", "-4.0000", 1]]);
  });

  it("blocks approval on a difference or an open period", () => {
    const can = { approve: true, reopen: true };

    expect(reportActions({ status: "draft", variance_amount: "1.0000", period_end: "2026-10-31" }, "2026-11-09", can)).toEqual([{ action: "approve", blocked: "reports.blockedVariance" }]);
    expect(reportActions({ status: "draft", variance_amount: "0.0000", period_end: "2026-11-30" }, "2026-11-09", can)).toEqual([{ action: "approve", blocked: "reports.blockedPeriod" }]);
    expect(reportActions({ status: "draft", variance_amount: "0", period_end: "2026-10-31" }, "2026-11-09", can)).toEqual([{ action: "approve", blocked: null }]);
    expect(reportActions({ status: "approved", variance_amount: "0", period_end: "2026-10-31" }, "2026-11-09", can)).toEqual([{ action: "reopen", blocked: null }]);
  });
});

describe("cheque books (§8)", () => {
  it("validates the range and counts leaves left", () => {
    expect(bookProblems({ bank_account_id: "b", name: "", series_start_no: "50", series_end_no: "10", notes: "" })).toEqual({ series: "errors.seriesOrder" });
    expect(bookProblems({ bank_account_id: "", name: "", series_start_no: "0", series_end_no: "10", notes: "" })).toEqual({ bank_account_id: "errors.bankAccount", series: "errors.series" });
    expect(bookBody({ bank_account_id: "b", name: " A ", series_start_no: "1001", series_end_no: "1050", notes: "" })).toEqual({ bank_account_id: "b", name: "A", series_start_no: 1001, series_end_no: 1050 });
    expect(bookRemaining({ series_end_no: 1050, current_no: 1041, status: "active" })).toBe(10);
    expect(bookRemaining({ series_end_no: 1050, current_no: 1050, status: "exhausted" })).toBe(0);
  });
});

describe("issued cheques (§9)", () => {
  const values = { cheque_book_id: "k", payment_voucher_id: "v", invoice_id: "", amount: "100", issue_date: "2026-11-09", due_date: "2026-12-01" };

  it("validates against the payment and the days", () => {
    expect(issueProblems(values, "100.0000")).toEqual({});
    expect(issueProblems({ ...values, amount: "100.5" }, "100.0000")).toEqual({ amount: "errors.exceedsPayment" });
    expect(issueProblems({ ...values, due_date: "2026-11-01" }, null)).toEqual({ due_date: "errors.dueBeforeIssue" });
    expect(issueBody({ ...values, invoice_id: "i1" })).toEqual({ cheque_book_id: "k", payment_voucher_id: "v", amount: "100.0000", issue_date: "2026-11-09", due_date: "2026-12-01", invoice_id: "i1" });
  });

  it("keeps a post-dated cheque post-dated", () => {
    const cheque = { issue_date: "2026-11-09", due_date: "2026-12-01", is_post_dated: true };

    expect(dueChangeProblem(cheque, "2026-12-15")).toBeNull();
    expect(dueChangeProblem(cheque, "2026-11-09")).toBe("errors.postDatedChange");
    expect(dueChangeProblem(cheque, "2026-12-01")).toBe("errors.sameDue");
  });

  it("offers steps only while pending", () => {
    const can = { create: true, clear: true, cancel: true, stop: false };

    expect(issuedActions({ status: "pending", issue_date: "2026-11-09", due_date: "2026-12-01" }, can)).toEqual(["due-date", "clear", "cancel"]);
    expect(issuedActions({ status: "pending", issue_date: "2026-11-09", due_date: "2026-11-09", is_post_dated: false }, can)).toEqual(["clear", "cancel"]);
    expect(issuedActions({ status: "cleared", issue_date: "2026-11-09", due_date: "2026-11-09" }, can)).toEqual([]);
  });

  it("asks to void the supplier payment after a cancel", () => {
    expect(needsPaymentVoid({ status: "cancelled", next_step: "void_supplier_payment" })).toBe(true);
    expect(needsPaymentVoid({ status: "pending", next_step: "void_supplier_payment" })).toBe(false);
    expect(chequePayments([{ status: "posted", payment_method: "Cheque" }, { status: "voided", payment_method: "cheque" }, { status: "posted", payment_method: "cash" }])).toHaveLength(1);
    expect(historyOf([{ action: "issued", to_status: "pending", created_at: "2026-11-09T08:00:00Z", reason: "r" }])[0]).toMatchObject({ label: "issued", to: "pending", note: "r" });
  });
});
