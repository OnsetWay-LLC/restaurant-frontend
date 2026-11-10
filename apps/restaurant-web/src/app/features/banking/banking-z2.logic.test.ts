import {
  describe,
  expect,
  it,
} from "vitest";

import {
  chequeStatusKey,
} from "../pos/pos-logic";

import {
  statementSendFailureKey,
} from "../sales/sales-logic";

import {
  alertEmailState,
  bounceBody,
  bounceProblem,
  issuedActions,
  issuedStatusKey,
  issuedTone,
} from "./banking.logic";

const all = { create: true, clear: true, cancel: true, stop: true, bounce: true };

describe("issued cheques — Z2 §2", () => {
  it("maps the wider statuses and never shows a raw code", () => {
    expect(issuedStatusKey("bounced")).toBe("bounced");
    expect(issuedStatusKey("something_new")).toBe("other");
    expect(issuedTone("bounced")).toBe("danger");
    expect(issuedTone("something_new")).toBe("neutral");
  });

  it("offers bounce on pending and deposited cheques only", () => {
    const base = { issue_date: "2026-11-01", due_date: "2026-11-01", is_post_dated: false };

    expect(issuedActions({ ...base, status: "pending" }, all)).toContain("bounce");
    expect(issuedActions({ ...base, status: "deposited" }, all)).toEqual(["clear", "bounce"]);
    expect(issuedActions({ ...base, status: "bounced" }, all)).toEqual([]);
    expect(issuedActions({ ...base, status: "pending" }, { ...all, bounce: false })).not.toContain("bounce");
  });

  it("needs a reason, and a note for other", () => {
    expect(bounceProblem({ reason_code: "", note: "", reopen_invoices: true })).toBe("reason");
    expect(bounceProblem({ reason_code: "other", note: "", reopen_invoices: true })).toBe("note");
    expect(bounceProblem({ reason_code: "insufficient_funds", note: "", reopen_invoices: true })).toBeNull();
    expect(bounceBody({ reason_code: "insufficient_funds", note: " ", reopen_invoices: false })).toEqual({ reason_code: "insufficient_funds", reopen_invoices: false });
  });

  it("reads the real e-mail state", () => {
    expect(alertEmailState({ email_status: "queued" })).toBe("queued");
    expect(alertEmailState({ email_status: null })).toBe("none");
    expect(alertEmailState({ email_status: "weird" })).toBe("none");
  });
});

describe("POS cheques — unknown statuses", () => {
  it("falls back to other", () => {
    expect(chequeStatusKey("bounced")).toBe("bounced");
    expect(chequeStatusKey("cancelled_new")).toBe("other");
    expect(chequeStatusKey(null)).toBe("other");
  });
});

describe("statement e-mail — Z2 §6", () => {
  it("tells not set up from delivery failure", () => {
    expect(statementSendFailureKey({ status: 503, code: "SAL_STATEMENT_EMAIL_FAILED", data: { reason_code: "EMAIL_SERVICE_NOT_CONFIGURED" } })).toBe("statement.sendNotConfigured");
    expect(statementSendFailureKey({ status: 502, code: "SAL_STATEMENT_EMAIL_FAILED", data: { reason_code: "EMAIL_DELIVERY_FAILED" } })).toBe("statement.sendFailed");
    expect(statementSendFailureKey({ status: 503, code: null, data: {} })).toBe("statement.sendNotConfigured");
    expect(statementSendFailureKey({ status: 422, code: "SAL_STATEMENT_NO_EMAIL", data: {} })).toBeNull();
  });
});
