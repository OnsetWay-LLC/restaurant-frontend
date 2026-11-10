import { describe, expect, it } from "vitest";

import { analyticsParams, canReply, detailOf, filterParams, moderateActions, needsReason, rowOf, settingsBody, settingsOf, settingsProblems, summaryOf, totalOf } from "./ratings-common";

import { canRetryEffects, effectsOf, overlappingReasons, reportOf, settingsBody as returnSettingsBody, settingsOf as returnSettingsOf } from "../pos/returns-common";

describe("ratings (N4 RTG)", () => {
  it("hides the waiter when the server says so and never shows the dash", () => {
    expect(rowOf({ id: "r", overall_rating: 4, waiter_name: "—", waiter_hidden: true }).waiterName).toBeNull();
    expect(rowOf({ id: "r", overall_rating: 4, waiter_name: "Omar", waiter_hidden: false }).waiterName).toBe("Omar");
    expect(rowOf({ id: "r", status: "weird" }).status).toBe("published");
  });

  it("reads items, flags and fraud score", () => {
    const detail = detailOf({ id: "r", items: [{ item_name: "Burger", rating: 2 }], flags: ["velocity", { code: "same_device" }], fraud_score: 72 });

    expect(detail.items).toEqual([{ name: "Burger", rating: 2, comment: null }]);
    expect(detail.flags).toEqual(["velocity", "same_device"]);
    expect(detail.fraudScore).toBe(72);
  });

  it("moderation moves and reasons", () => {
    expect(moderateActions("published")).toEqual(["flag", "hide", "remove"]);
    expect(moderateActions("removed_soft")).toEqual([]);
    expect(needsReason("hide")).toBe(true);
    expect(needsReason("publish")).toBe(false);
    expect(canReply("hidden")).toBe(false);
  });

  it("list params and totals", () => {
    expect(filterParams({ branchId: "", from: "", to: "", status: "flagged", minRating: "1", maxRating: "", channel: "", unanswered: true, page: 2 })).toEqual({ page: 2, limit: 25, status: "flagged", min_rating: 1, unanswered: true });
    expect(totalOf({ items: [], total: 40 }, 0)).toBe(40);
    expect(totalOf({ items: [] }, 3)).toBe(3);
  });

  it("summary fills the five stars", () => {
    const summary = summaryOf({ kpi: { count: 3, avg_overall: 4.33 }, distribution: [{ stars: 5, count: 2 }, { stars: 3, count: 1 }] });

    expect(summary.distribution.map((row) => row.count)).toEqual([2, 0, 1, 0, 0]);
    expect(summary.kpi.avgOverall).toBe(4.33);
    expect(analyticsParams({ from: "2026-11-01", branch_id: "", sort: "worst" })).toEqual({ from: "2026-11-01T00:00:00.000Z", sort: "worst" });
  });

  it("settings ranges", () => {
    const values = settingsOf({ token_valid_days: 14, low_threshold: 2 });

    expect(settingsProblems(values)).toEqual([]);
    expect(settingsProblems({ ...values, tokenValidDays: 91, lowThreshold: 5 })).toEqual(["tokenValidDays", "lowThreshold"]);
    expect(settingsBody(values).token_valid_days).toBe(14);
  });
});

describe("returns management (N4 RET)", () => {
  it("reads effects and offers a retry when stock didn't come back", () => {
    const effects = effectsOf({ refund_no: "RF-1", effects: { stock_status: "failed", stock_error: "Warehouse closed" }, lines: [{ item_name: "Burger", disposition: "waste", disposition_source: "reason" }] });

    expect(effects?.stockStatus).toBe("failed");
    expect(effects?.lines[0]?.source).toBe("reason");
    expect(canRetryEffects(effects)).toBe(true);
    expect(canRetryEffects({ stockStatus: "done" })).toBe(false);
    expect(effectsOf({})).toBeNull();
  });

  it("reads the report", () => {
    const report = reportOf({ totals: { refunds: 3, amount: "12.5000", shortfalls: 1 }, by_method: [{ method: "cash", count: 2, amount: "10" }], top_items: [{ item_name: "Cola", quantity: "4" }] });

    expect(report.totals.refunds).toBe(3);
    expect(report.byMethod[0]).toEqual({ key: "cash", count: 2, amount: "10" });
    expect(report.topItems[0]?.name).toBe("Cola");
  });

  it("sends only changed settings and spots reasons in both lists", () => {
    const before = returnSettingsOf({ auto_restock: true, default_disposition: "restock", waste_reason_codes: ["quality_issue"] });
    const after = { ...before, autoRestock: false, noneReasonCodes: ["quality_issue"] };

    expect(returnSettingsBody(before, after)).toEqual({ auto_restock: false, none_reason_codes: ["quality_issue"] });
    expect(overlappingReasons(after)).toEqual(["quality_issue"]);
  });
});
