import { describe, expect, it } from "vitest";

import { isCashVarianceEntry } from "../accounting-logic";

import {
  accountLabels,
  differenceOf,
  movementTypeKey,
  normalizeIntegrityReport,
  unpostedHref,
} from "./integrity-logic";

const SAMPLE = {
  ok: false,
  checked_at: "2026-11-17T09:00:00.000Z",
  checks: {
    unbalanced_entries: { ok: true, count: 0, items: [] },
    unposted_values: { ok: false, count: 73, items: [{ ref_id: "m1", kind: "stock_movement", movement_type: "issue", value: "12.5", date: "2026-11-02" }] },
    stock_value_vs_ledger: { ok: false, count: 1, items: [{ stock_value: "100", ledger_balance: "90", difference: "10", accounts: ["1301 — Inventory"] }] },
    party_balances: { ok: true, count: 0, items: [], note: "Suppliers only." },
    grni: { ok: true, count: 0, items: [], note: "GRNI is not enabled." },
    goods_in_transit: { ok: true, count: 0, items: [] },
    trial_balance: { ok: true, count: 0, items: [], error: "timeout" },
    something_new: { ok: false, count: 2, items: [] },
  },
};

describe("integrity report", () => {
  it("keeps the known checks in the contract's order with their state", () => {
    const report = normalizeIntegrityReport(SAMPLE);

    expect(report.ok).toBe(false);
    expect(report.checkedAt).toBe("2026-11-17T09:00:00.000Z");
    expect(report.checks.map((check) => [check.key, check.state])).toEqual([
      ["unbalanced_entries", "ok"],
      ["unposted_values", "problem"],
      ["stock_value_vs_ledger", "problem"],
      ["party_balances", "ok"],
      ["grni", "disabled"],
      ["goods_in_transit", "ok"],
      ["trial_balance", "failed"],
    ]);
    expect(report.attention).toBe(3);
  });

  it("flags a list cut at the first items (count > items)", () => {
    const report = normalizeIntegrityReport(SAMPLE);

    expect(report.checks.find((check) => check.key === "unposted_values")?.truncated).toBe(true);
    expect(report.checks.find((check) => check.key === "stock_value_vs_ledger")?.truncated).toBe(false);
    expect(report.checks.find((check) => check.key === "party_balances")?.note).toBe("Suppliers only.");
  });

  it("overall ok falls back to every check ok when the server leaves it out", () => {
    expect(normalizeIntegrityReport({ checks: { trial_balance: { ok: true, count: 0, items: [] } } }).ok).toBe(true);
    expect(normalizeIntegrityReport({ checks: { trial_balance: { ok: false, count: 1, items: [] } } }).ok).toBe(false);
    expect(normalizeIntegrityReport(null).checks).toEqual([]);
  });
});

describe("integrity helpers", () => {
  it("differences are exact text", () => {
    expect(differenceOf("100.10", "90.05")).toBe("10.0500");
    expect(differenceOf(5, "7")).toBe("-2.0000");
    expect(differenceOf(null, "1")).toBeNull();
  });

  it("account labels from strings or objects", () => {
    expect(accountLabels(["1301 — Inventory", { code: "1302", name: "Transit" }, { account_code: "1303" }, 7])).toEqual([
      "1301 — Inventory",
      "1302 — Transit",
      "1303",
    ]);
  });

  it("movement types: known, other, or none", () => {
    expect(movementTypeKey("supplier_return")).toBe("supplier_return");
    expect(movementTypeKey("mystery")).toBe("other");
    expect(movementTypeKey(null)).toBeNull();
  });

  it("opens an invoice by its page and a movement by the ledger day, never showing the ID", () => {
    expect(unpostedHref({ kind: "sales_invoice", ref_id: "inv-1" })).toBe("/sales/invoices/inv-1");
    expect(unpostedHref({ kind: "stock_movement", ref_id: "m1", movement_type: "waste", date: "2026-11-02T10:00:00Z" })).toBe(
      "/inventory/ledger?from=2026-11-02&to=2026-11-02&type=waste",
    );
    expect(unpostedHref({ kind: "stock_movement", movement_type: "mystery" })).toBe("/inventory/ledger");
    expect(unpostedHref({ kind: "other", ref_id: "x" })).toBeNull();
  });

  it("a two-line POS entry reads as a cash drawer variance, a POS sale does not (§F.2)", () => {
    expect(isCashVarianceEntry("pos", 2)).toBe(true);
    expect(isCashVarianceEntry("POS", 2)).toBe(true);
    expect(isCashVarianceEntry("pos", 4)).toBe(false);
    expect(isCashVarianceEntry("INV", 2)).toBe(false);
    expect(isCashVarianceEntry(null, 2)).toBe(false);
  });
});
