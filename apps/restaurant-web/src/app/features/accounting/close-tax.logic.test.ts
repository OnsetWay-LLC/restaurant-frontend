import { describe, expect, it } from "vitest";

import { closingModeOf } from "./accounting-logic";

import { closeActions, liveClose, needsReason, type FiscalYearClose } from "./periods/year-close.api";

import { flattenConsolidated, statementDates, statementReady, type ConsolidatedAccount } from "./reports/statements.api";

import { isEditable, returnActions, returnsOf, toManualInputs, type TaxReturnRecord } from "./tax-return/tax-return.api";

const close = (extra: Partial<FiscalYearClose>): FiscalYearClose =>
  ({ id: "c", status: "requested", generation: 1, requested_by: "u1", reopen_requested_by: null, created_at: "2026-01-02", ...extra }) as FiscalYearClose;

describe("year close (§15.2)", () => {
  const who = { me: "u2", canUpdate: true, canApprove: true, allowSelfApproval: false };

  it("a request is approved, rejected or cancelled", () => {
    expect(closeActions(close({}), who)).toMatchObject({ approve: true, approveBlocked: false, reject: true, cancel: true, requestReopen: false });
  });

  it("whoever asked can't approve unless self-approval is on", () => {
    expect(closeActions(close({}), { ...who, me: "u1" }).approveBlocked).toBe(true);
    expect(closeActions(close({}), { ...who, me: "u1", allowSelfApproval: true }).approveBlocked).toBe(false);
  });

  it("a closed year can be reopened by request, then approved", () => {
    expect(closeActions(close({ status: "closed" }), who)).toMatchObject({ requestReopen: true, approve: false });
    expect(closeActions(close({ status: "reopen_requested", reopen_requested_by: "u2" }), who)).toMatchObject({ approveReopen: true, approveReopenBlocked: true, rejectReopen: true });
  });

  it("the live round blocks a new request", () => {
    expect(liveClose([close({ generation: 1, status: "rejected" })])).toBeNull();
    expect(liveClose([close({ generation: 1, status: "reopened" }), close({ id: "c2", generation: 2, status: "closed" })])?.id).toBe("c2");
  });

  it("asks a reason to reject or reopen", () => {
    expect(needsReason("reject")).toBe(true);
    expect(needsReason("request-reopen")).toBe(true);
    expect(needsReason("approve")).toBe(false);
  });
});

describe("reports (§10–§13)", () => {
  it("reads the closing mode from the address", () => {
    expect(closingModeOf("before_closing")).toBe("before_closing");
    expect(closingModeOf(undefined)).toBe("after_closing");
  });

  it("asks both dates where a statement needs them", () => {
    expect(statementDates("balance")).toBe("as-of");
    expect(statementReady("cash", { bookId: "b" })).toBe(false);
    expect(statementReady("cash", { bookId: "b", from: "2026-01-01", to: "2026-02-01" })).toBe(true);
    expect(statementReady("income", { bookId: "b" })).toBe(true);
    expect(statementReady("income", { bookId: "b", from: "2026-03-01", to: "2026-02-01" })).toBe(false);
  });

  it("flattens the consolidated tree in order", () => {
    const node = (id: string, children: ConsolidatedAccount[] = []) => ({ id, children }) as unknown as ConsolidatedAccount;

    expect(flattenConsolidated([node("1", [node("11", [node("1101")])]), node("2")]).map((item) => item.id)).toEqual(["1", "11", "1101", "2"]);
  });
});

describe("tax return (§14)", () => {
  it("lets the accountant fill only boxes with no source", () => {
    expect(isEditable({ amount: null, source: "needs_input" })).toBe(true);
    expect(isEditable({ amount: "5", source: "manual" })).toBe(true);
    expect(isEditable({ amount: "5", source: "ledger" })).toBe(false);
    expect(isEditable(null)).toBe(false);
  });

  it("sends only valid typed amounts", () => {
    expect(toManualInputs({ "3.16": { value: " 12,5 ", tax: "" }, "7": { value: "abc" }, "13": { tax: "-2" } })).toEqual({ "3.16": { value: "12.5" }, "13": { tax: "-2" } });
  });

  it("approves a complete draft by someone else; files and amends after", () => {
    const who = { me: "u2", canUpdate: true, canApprove: true };
    const draft = { status: "draft" as const, prepared_by: "u1", filing_reference: null };

    expect(returnActions(null, { complete: false }, who)).toMatchObject({ save: true, approve: false });
    expect(returnActions(draft, { complete: true }, who)).toMatchObject({ save: true, approve: true, approveBlocked: false });
    expect(returnActions(draft, { complete: false }, who).approveBlocked).toBe(true);
    expect(returnActions(draft, { complete: true }, { ...who, me: "u1" }).approveBlocked).toBe(true);
    expect(returnActions(draft, { complete: true }, { ...who, me: "u1", allowSelfApproval: true }).approveBlocked).toBe(false);
    expect(returnActions({ status: "approved", prepared_by: "u1", filing_reference: null }, { complete: true }, who)).toMatchObject({ save: false, recordFiling: true, amend: true });
    expect(returnActions({ status: "approved", prepared_by: "u1", filing_reference: "N-1" }, { complete: true }, who).recordFiling).toBe(false);
  });
});

describe("saved tax returns (§14.1: the list takes no filters)", () => {
  const record = (extra: Partial<TaxReturnRecord>) => ({ id: "r", form: "JO_GST", status: "draft", from: "2026-09-01", to: "2026-09-30", book_branch_id: "b-ho", created_at: "2026-10-01", ...extra }) as TaxReturnRecord;

  it("keeps this form and book, newest period first; no book = the mother's", () => {
    const list = [
      record({ id: "a", from: "2026-08-01" }),
      record({ id: "b", from: "2026-09-01" }),
      record({ id: "c", form: "JO_SPECIAL" }),
      record({ id: "d", book_branch_id: "b-ab" }),
      record({ id: "e", book_branch_id: null, from: "2026-07-01" }),
    ];

    expect(returnsOf(list, "JO_GST", "b-ho", "b-ho").map((item) => item.id)).toEqual(["b", "a", "e"]);
    expect(returnsOf(list, "JO_GST", "b-ab", "b-ho").map((item) => item.id)).toEqual(["d"]);
  });
});
