import { describe, expect, it } from "vitest";

import { countEntries, rangeParams, toSummary, withShare } from "./dashboard-logic";

describe("rangeParams", () => {
  const now = new Date(2026, 10, 9, 15, 0);

  it("leaves today to the server and counts back otherwise", () => {
    expect(rangeParams("today", now)).toEqual({});
    expect(rangeParams("7d", now)).toEqual({ from: "2026-11-03", to: "2026-11-09" });
    expect(rangeParams("30d", now)).toEqual({ from: "2026-10-11", to: "2026-11-09" });
    expect(rangeParams("month", now)).toEqual({ from: "2026-11-01", to: "2026-11-09" });
  });
});

describe("toSummary", () => {
  it("reads every section and keeps operations null when absent", () => {
    const summary = toSummary({
      sales: { totals: [{ currency_code: "JOD", net_sales: "10.0000" }], by_day: [] },
      orders: { total: 4, by_status: { paid: 3 }, by_type: {}, open_now: 1 },
      top_items: [{ item_id: "1", name: "Tea", currency_code: "JOD", quantity: 2, revenue: "3.0000" }],
      payments_mix: [],
      branch_comparison: [],
      cash_variance: null,
      low_stock: { total: 2, items: [] },
    });

    expect(summary.sales.totals).toHaveLength(1);
    expect(summary.orders.open_now).toBe(1);
    expect(summary.topItems[0]?.name).toBe("Tea");
    expect(summary.cashVariance).toBeNull();
    expect(summary.lowStock?.total).toBe(2);
    expect(summary.pendingApprovals).toBeNull();
    expect(toSummary(null).orders.total).toBe(0);
  });
});

describe("bars", () => {
  it("shares against the biggest value", () => {
    expect(withShare([{ v: "5" }, { v: "10" }, { v: "x" }], (row) => row.v).map((entry) => entry.share)).toEqual([0.5, 1, 0]);
    expect(countEntries({ paid: 3, open: 0, void: 5 })).toEqual([["void", 5], ["paid", 3]]);
  });
});
