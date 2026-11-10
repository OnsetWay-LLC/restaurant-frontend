import { describe, expect, it } from "vitest";

import {
  CSV_LIMIT_BYTES,
  amountOk,
  canVoidStatement,
  cellKind,
  checklistOf,
  columnMapBody,
  columnsOf,
  csvTooLarge,
  cycleActions,
  disputeDecidable,
  disputeNext,
  editableSettings,
  holidaysOf,
  humanize,
  listOf,
  mapCycle,
  mapDispute,
  mapPayout,
  mapReconItem,
  mapStatement,
  reconOpen,
  reconSummaryRows,
  reportOf,
  settingsPatch,
} from "./settlement/settlement-logic";

describe("settlement readers (D1 §6–§7)", () => {
  it("finds the list in any reply", () => {
    expect(listOf([{ a: 1 }])).toHaveLength(1);
    expect(listOf({ rows: [{}, {}] })).toHaveLength(2);
    expect(listOf({ lines: [{}] })).toHaveLength(1);
    expect(listOf("x")).toEqual([]);
  });

  it("reads statements", () => {
    const statement = mapStatement({ id: "s", provider: { name: "Talabat" }, statement_no: "ST-1", status: "reconciled", net_payout: "10.0000" });

    expect(statement).toMatchObject({ providerName: "Talabat", number: "ST-1", computedPayout: "10.0000" });
    expect(canVoidStatement(statement)).toBe(false);
    expect(canVoidStatement({ ...statement, status: "imported" })).toBe(true);
  });

  it("checks the CSV size (1 MB)", () => {
    expect(csvTooLarge("a,b\n1,2")).toBe(false);
    expect(csvTooLarge("x".repeat(CSV_LIMIT_BYTES + 1))).toBe(true);
  });

  it("drops empty template columns", () => {
    expect(columnMapBody({ net_amount: " Net ", status: " " })).toEqual({ net_amount: "Net" });
  });

  it("reads recon items and the summary", () => {
    const item = mapReconItem({ id: "r", diff_type: "tax_variance", status: "escalated", variance: "-0.5000" });

    expect(item).toMatchObject({ type: "tax_variance", difference: "-0.5000" });
    expect(reconOpen(item)).toBe(true);
    expect(reconSummaryRows({ by_type: [{ type: "commission_variance", count: 2, amount: "1" }] })).toEqual([{ type: "commission_variance", count: 2, amount: "1" }]);
    expect(reconSummaryRows({ missing_in_system: { count: 3, total: "9" } })).toEqual([{ type: "missing_in_system", count: 3, amount: "9" }]);
  });

  it("moves disputes forward and knows when they can be decided", () => {
    const dispute = mapDispute({ id: "d", status: "open" });

    expect(disputeNext(dispute)).toEqual(["submitted", "under_review"]);
    expect(disputeDecidable(dispute)).toBe(false);
    expect(disputeDecidable({ ...dispute, status: "under_review" })).toBe(true);
    expect(disputeNext({ ...dispute, status: "won" })).toEqual([]);
  });

  it("offers cycle actions by status", () => {
    const can = { post: true, close: true };

    expect(cycleActions(mapCycle({ id: "c", status: "open" }), can)).toMatchObject({ post: true, close: false, reverse: false });
    expect(cycleActions(mapCycle({ id: "c", status: "posted", residual: "0.0000" }), can)).toMatchObject({ post: false, close: true, reverse: true, classify: false });
    expect(cycleActions(mapCycle({ id: "c", status: "posted", residual: "1.2000" }), can).classify).toBe(true);
    expect(cycleActions(mapCycle({ id: "c", status: "posted" }), { post: false, close: false })).toMatchObject({ reverse: false, close: false });
  });

  it("reads checklists as arrays or objects", () => {
    expect(checklistOf([{ key: "no_open_items", ok: true }])).toEqual([{ key: "no_open_items", ok: true, count: null }]);
    expect(checklistOf({ statement_imported: true, disputes_closed: { ok: false, count: 2 }, can_close: false })).toEqual([
      { key: "statement_imported", ok: true, count: null },
      { key: "disputes_closed", ok: false, count: 2 },
    ]);
  });

  it("reads payouts with allocations", () => {
    const payout = mapPayout({ id: "p", amount: "100", unallocated_amount: "40", allocations: [{ id: "a", cycle_no: "C-1", amount: "60", voided_at: null }, { id: "b", amount: "5", status: "void" }] });

    expect(payout.remaining).toBe("40");
    expect(payout.allocations.map((row) => row.voided)).toEqual([false, true]);
  });

  it("validates amounts", () => {
    expect(amountOk("12.3456")).toBe(true);
    expect(amountOk("0")).toBe(false);
    expect(amountOk("1.23456")).toBe(false);
    expect(amountOk("-1")).toBe(false);
  });
});

describe("free-shape tables", () => {
  it("hides ids and nested values", () => {
    expect(columnsOf([{ id: "1", provider_id: "x", provider_name: "T", amount: "1", meta: {} }, { count: 2 }])).toEqual(["provider_name", "amount", "count"]);
  });

  it("guesses the cell kind", () => {
    expect(cellKind("net_amount", "1.5000")).toBe("money");
    expect(cellKind("created_at", "2026-11-10T10:00:00Z")).toBe("date");
    expect(cellKind("orders", 12)).toBe("count");
    expect(cellKind("late", true)).toBe("bool");
    expect(cellKind("provider_name", "Talabat")).toBe("text");
  });

  it("humanizes keys", () => {
    expect(humanize("on_time_rate")).toBe("On time rate");
  });

  it("splits a report into rows and totals", () => {
    const report = reportOf({ rows: [{ a: 1 }], totals: { total_due: "5", provider_id: "x" } });

    expect(report.rows).toHaveLength(1);
    expect(report.totals).toEqual([["total_due", "5"]]);
    expect(reportOf([{ a: 1 }]).totals).toEqual([]);
  });
});

describe("ops settings", () => {
  const before = editableSettings({ id: "x", max_attempts: 3, auto_dispatch: false, note: null, nested: { a: 1 }, updated_at: "now" });

  it("keeps only scalar settings", () => {
    expect(before.map(([key]) => key)).toEqual(["max_attempts", "auto_dispatch", "note"]);
  });

  it("sends only changes with their types", () => {
    expect(settingsPatch(before, { max_attempts: "3", auto_dispatch: true, note: "hi" })).toEqual({ auto_dispatch: true, note: "hi" });
    expect(settingsPatch(before, { max_attempts: "5" })).toEqual({ max_attempts: 5 });
    expect(settingsPatch(before, { max_attempts: "abc" })).toEqual({});
  });

  it("reads holidays", () => {
    expect(holidaysOf({ holidays: [{ date: "2026-12-25", name: "X" }, { name: "no date" }] })).toEqual([{ date: "2026-12-25", name: "X" }]);
    expect(holidaysOf([{ holiday_date: "2026-01-01" }])).toEqual([{ date: "2026-01-01", name: "" }]);
  });
});
