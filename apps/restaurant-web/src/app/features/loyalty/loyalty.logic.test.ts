import {
  describe,
  expect,
  it,
} from "vitest";

import {
  amountProblem,
  cardActions,
  cardNumberProblem,
  cardTxDirection,
  cardTypeBody,
  cardTypeProblems,
  changedKeys,
  EMPTY_CARD_TYPE,
  EMPTY_REWARD,
  extendProblems,
  grantProblems,
  groupCard,
  isFullSummary,
  isNotWired,
  isReportField,
  isTechnicalKey,
  maskCard,
  needsOwnerApproval,
  pinProblem,
  pointsAdjustBody,
  pointsAdjustProblems,
  progressPercent,
  readSettings,
  reportParams,
  reportTable,
  rewardBody,
  rewardProblems,
  rewardWindow,
  saleBody,
  saleProblems,
  settingsBody,
  settingsProblems,
  settingsValuesOf,
  signedPoints,
  type SaleValues,
} from "./loyalty-logic";

const NOW = new Date("2026-11-10T12:00:00Z");

const SETTINGS = {
  earn_rate: "1.000",
  points_per_unit: 10,
  redeem_multiple: 100,
  min_redeem_points: 500,
  max_redeem_pct: "50",
  expiry_months: 12,
  reminder_days: 30,
  daily_cross_branch_cap: 0,
  manager_adjust_cap: 1000,
  same_day_alert_threshold: 3,
  gc_min_validity_months: 12,
  gc_cash_refund_threshold: "5.000",
  commission_on_redeemed_items: false,
  staff_participation: true,
  gc_breakage_enabled: false,
  balance_scope: "unified",
  accounting_method: "deferred",
};

describe("amounts", () => {
  it("accepts up to 3 decimals and rejects zero", () => {
    expect(amountProblem("10.125")).toBeNull();
    expect(amountProblem("10.1255")).toBe("errors.amount");
    expect(amountProblem("0")).toBe("errors.positive");
    expect(amountProblem("0", { positive: false })).toBeNull();
    expect(amountProblem("", { required: false })).toBeNull();
  });
});

describe("settings", () => {
  const before = settingsValuesOf(SETTINGS);

  it("reads values as text", () => {
    expect(before.points_per_unit).toBe("10");
    expect(before.balance_scope).toBe("unified");
    expect(before.staff_participation).toBe(true);
  });

  it("sends only what changed plus the reason", () => {
    const body = settingsBody({ values: { ...before, expiry_months: "18", earn_rate: "1.5", staff_participation: false }, reason: " policy ", effective_from: "" }, before);

    expect(body).toEqual({ expiry_months: 18, earn_rate: "1.5", staff_participation: false, reason: "policy" });
  });

  it("sends nothing when nothing changed", () => {
    expect(settingsBody({ values: before, reason: "abc", effective_from: "" }, before)).toEqual({});
  });

  it("checks ranges, reason and past start", () => {
    const problems = settingsProblems({ values: { ...before, expiry_months: "2", earn_rate: "11", max_redeem_pct: "0" }, reason: "x", effective_from: "2026-01-01T10:00" }, NOW);

    expect(problems.expiry_months).toBe("errors.range");
    expect(problems.earn_rate).toBe("errors.range");
    expect(problems.max_redeem_pct).toBe("errors.range");
    expect(problems.reason).toBe("errors.tooShort");
    expect(problems.effective_from).toBe("errors.past");
  });

  it("reads current + upcoming in either envelope", () => {
    const wrapped = readSettings({ current: SETTINGS, upcoming: [{ id: "u1", effective_from: "2026-12-01T00:00:00Z", changes: { expiry_months: 18 } }] });

    expect(wrapped.current.points_per_unit).toBe(10);
    expect(wrapped.upcoming).toHaveLength(1);
    expect(changedKeys(wrapped.upcoming[0]?.changes ?? {})).toEqual(["expiry_months"]);

    const flat = readSettings({ ...SETTINGS, upcoming: { id: "u2", changes: { foo: 1 } } });

    expect(flat.current.earn_rate).toBe("1.000");
    expect(changedKeys(flat.upcoming[0]?.changes ?? {})).toEqual([]);
  });
});

describe("rewards", () => {
  it("needs an item for menu_item and a value for discounts", () => {
    expect(rewardProblems({ ...EMPTY_REWARD, name: "Free tea", points_cost: "100", reward_type: "menu_item" }).menu_item_id).toBe("errors.item");
    expect(rewardProblems({ ...EMPTY_REWARD, name: "10%", points_cost: "100", reward_type: "discount_percent", discount_value: "120" }).discount_value).toBe("errors.percent");
    expect(rewardProblems({ ...EMPTY_REWARD, name: "Off", points_cost: "0", discount_value: "1" }).points_cost).toBe("errors.range");
  });

  it("checks the date order", () => {
    expect(rewardProblems({ ...EMPTY_REWARD, name: "Off", points_cost: "10", discount_value: "1", valid_from: "2026-12-10", valid_to: "2026-12-01" }).valid_to).toBe("errors.dateOrder");
  });

  it("builds create and edit bodies", () => {
    const values = { ...EMPTY_REWARD, name: "Tea", points_cost: "50", reward_type: "menu_item" as const, menu_item_id: "item-1", discount_value: "3" };

    expect(rewardBody(values, false)).toEqual({ name: "Tea", points_cost: 50, reward_type: "menu_item", menu_item_id: "item-1", branch_ids: [] });
    expect(rewardBody(values, true)).toMatchObject({ is_active: true });
    expect(rewardBody(values, true)).not.toHaveProperty("reward_type");
  });

  it("tells the window", () => {
    expect(rewardWindow({ is_active: false }, NOW)).toBe("inactive");
    expect(rewardWindow({ is_active: true, valid_from: "2026-12-01" }, NOW)).toBe("scheduled");
    expect(rewardWindow({ is_active: true, valid_to: "2026-10-01" }, NOW)).toBe("ended");
    expect(rewardWindow({ is_active: true }, NOW)).toBe("active");
  });
});

describe("customer points", () => {
  it("validates and signs a manual change", () => {
    expect(pointsAdjustProblems({ direction: "in", points: "0", branch_id: "", reason: "" })).toEqual({ points: "errors.range", branch_id: "errors.branch", reason: "errors.required" });
    expect(pointsAdjustBody({ direction: "out", points: "250", branch_id: "b1", reason: " fix " })).toEqual({ branch_id: "b1", points: -250, reason: "fix" });
  });

  it("flags owner approval over the cap only when the cap is known", () => {
    expect(needsOwnerApproval("1500", 1000)).toBe(true);
    expect(needsOwnerApproval("1000", 1000)).toBe(false);
    expect(needsOwnerApproval("1500", null)).toBe(false);
  });

  it("checks a 4–6 digit PIN", () => {
    expect(pinProblem("1234")).toBeNull();
    expect(pinProblem("123")).toBe("errors.pin");
    expect(pinProblem("12a4")).toBe("errors.pin");
  });

  it("tells the full summary from the waiter's", () => {
    expect(isFullSummary({ balance: 0, tier: null })).toBe(true);
    expect(isFullSummary({ tier: null })).toBe(false);
  });

  it("formats signed points and progress", () => {
    expect(signedPoints(1200)).toBe("+1,200");
    expect(signedPoints(-5)).toBe("−5");
    expect(progressPercent(50, 200)).toBe(25);
    expect(progressPercent(500, 200)).toBe(100);
    expect(progressPercent(10, 0)).toBeNull();
  });

  it("checks extensions and grants", () => {
    expect(extendProblems({ new_expires_at: "2026-01-01", reason: "ok reason" }, "2026-06-01T00:00:00Z").new_expires_at).toBe("errors.notLater");
    expect(extendProblems({ new_expires_at: "2027-01-01", reason: "ok reason" }, "2026-06-01T00:00:00Z")).toEqual({});
    expect(grantProblems({ tier_id: "", valid_until: "2026-01-01", reason: "vip" }, NOW)).toEqual({ tier_id: "errors.tier", valid_until: "errors.past" });
  });
});

describe("reports", () => {
  it("skips dates for the tier report and adds a window for expiring", () => {
    expect(reportParams({ report: "tier-distribution", from: "2026-11-01", to: "2026-11-10", branch_id: "", within_days: "30", limit: 100 })).toEqual({ limit: 100 });

    const params = reportParams({ report: "expiring-customers", from: "2026-11-01", to: "2026-11-10", branch_id: "b1", within_days: "999", limit: 100 });

    expect(params.within_days).toBe(30);
    expect(params.branch_id).toBe("b1");
    expect(typeof params.from).toBe("string");
  });

  it("finds the table and totals, hiding ids", () => {
    const table = reportTable({ report: "movement", earned: 100, redeemed: "40", mystery_total: 5, rows: [{ branch_id: "x", branch_name: "Main", earned: 100, mystery_field: "?", meta: { a: 1 } }] });

    expect(table.columns).toEqual(["branch_name", "earned"]);
    expect(table.totals).toEqual([["earned", 100], ["redeemed", "40"]]);
    expect(isReportField("mystery_field")).toBe(false);
    expect(isTechnicalKey("tier_code")).toBe(true);
    expect(isTechnicalKey("currency_code")).toBe(false);
  });
});

describe("gift cards", () => {
  it("masks all but the last 4", () => {
    expect(maskCard("6012345678901234")).toBe("•••• 1234");
    expect(maskCard("**** **** **** 9876")).toBe("**** **** **** 9876");
    expect(maskCard(null)).toBe("—");
    expect(groupCard("6012345678901234")).toBe("6012 3456 7890 1234");
  });

  it("checks the card number length", () => {
    expect(cardNumberProblem("1234")).toBe("errors.cardNumber");
    expect(cardNumberProblem("1234 5678 9012")).toBeNull();
  });

  it("validates a card type", () => {
    expect(cardTypeProblems({ ...EMPTY_CARD_TYPE, name: "Gold", validity_months: "6" }, 12).validity_months).toBe("errors.minValidity");
    expect(cardTypeProblems({ ...EMPTY_CARD_TYPE, name: "Gold", min_amount: "50", max_amount: "10" }).max_amount).toBe("errors.minMax");
    expect(cardTypeBody({ ...EMPTY_CARD_TYPE, name: " Gold ", face_value: "25" }, false)).toEqual({ name: "Gold", validity_months: 12, reloadable: false, pin_required: true, face_value: "25" });
  });

  const sale: SaleValues = { type_id: "t1", amount: "25", method: "cash", branch_id: "b1", terminal_id: "", reason: "", buyer_customer_id: "", recipient_customer_id: "c2" };

  it("needs a till for cash and a reason for promo", () => {
    expect(saleProblems(sale, { needsType: true }).terminal_id).toBe("errors.terminal");
    expect(saleProblems({ ...sale, method: "promo" }, { needsType: true }).reason).toBe("errors.required");
    expect(saleProblems({ ...sale, method: "card", amount: "5" }, { needsType: true, min: "10" }).amount).toBe("errors.belowMin");
  });

  it("builds sale and reload bodies", () => {
    expect(saleBody({ ...sale, terminal_id: "t9" }, "sell")).toEqual({ amount: "25", method: "cash", branch_id: "b1", type_id: "t1", terminal_id: "t9", recipient_customer_id: "c2" });
    expect(saleBody({ ...sale, method: "card", terminal_id: "t9" }, "reload")).toEqual({ amount: "25", method: "card", branch_id: "b1" });
  });

  it("offers actions by status", () => {
    expect(cardActions({ status: "issued" }).activate).toBe(true);
    expect(cardActions({ status: "active", balance: "10" })).toMatchObject({ void: true, cashRefund: true, replace: true, block: true });
    expect(cardActions({ status: "blocked", balance: "10" })).toMatchObject({ unblock: true, block: false, replace: true });
    expect(cardActions({ status: "active", balance: "10", reloadable: false }).reload).toBe(false);
  });

  it("reads money direction", () => {
    expect(cardTxDirection("redeem", "5")).toBe("out");
    expect(cardTxDirection("reload", "5")).toBe("in");
    expect(cardTxDirection("adjust", "-5")).toBe("out");
  });

  it("treats 404/501 as not wired", () => {
    expect(isNotWired(404)).toBe(true);
    expect(isNotWired(501)).toBe(true);
    expect(isNotWired(422)).toBe(false);
  });
});
