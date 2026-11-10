import {
  describe,
  expect,
  it,
} from "vitest";

import {
  EMPTY_BATCH,
  EMPTY_COUPON,
  EMPTY_EXCEPTION,
  PROMO_CODE,
  batchBody,
  batchFileName,
  batchProblems,
  batchSample,
  benefitBody,
  benefitFromBody,
  budgetPercent,
  conditionRoot,
  conditionsFromRoot,
  conflictsBody,
  conflictsProblems,
  couponBody,
  couponEditProblems,
  couponProblems,
  createBody,
  customerScopeBody,
  emptyWizard,
  exceptionBody,
  exceptionProblems,
  firstStepWithProblems,
  groupCode,
  isoToLocal,
  lifecycleActions,
  limitsBody,
  localToIso,
  marginPoliciesBody,
  marginPoliciesProblems,
  newBenefit,
  newCondition,
  patchBody,
  promoCode,
  promoName,
  publishRetry,
  readApprovals,
  readDefinition,
  readMargin,
  readSimulation,
  rejectProblem,
  reportRangeProblem,
  requestedSummary,
  rollbackProblem,
  scheduleBody,
  scopeBody,
  settingsBody,
  settingsProblems,
  settingsValues,
  simulationWindowProblem,
  slotsBody,
  stackingBody,
  stepProblems,
  tiersBody,
  windowRows,
  wizardFromDefinition,
  type WizardValues,
} from "./promotions.logic";

function filled(patch: Partial<WizardValues> = {}): WizardValues {
  const values = emptyWizard("percentage_discount");
  const benefit = { ...newBenefit("percentage_discount"), value: "10" };

  return { ...values, name_ar: "عرض الصيف", benefits: [benefit], no_limits_confirmed: true, ...patch };
}

describe("promotion lifecycle (§1)", () => {
  it("offers the steps each state allows", () => {
    expect(lifecycleActions("draft")).toEqual(["edit", "submit", "delete"]);
    expect(lifecycleActions("approved")).toEqual(["publish"]);
    expect(lifecycleActions("active")).toEqual(["pause", "newVersion"]);
    expect(lifecycleActions("paused")).toEqual(["resume", "archive", "newVersion"]);
    expect(lifecycleActions("archived")).toEqual([]);
  });

  it("pending approval: operations then finance when needed", () => {
    expect(lifecycleActions("pending_approval")).toEqual(["approve", "reject"]);
    expect(lifecycleActions("pending_approval", { needsFinance: true, operationsDone: true, financeDone: false })).toEqual(["approveFinance", "reject"]);
    expect(lifecycleActions("pending_approval", { needsFinance: true, operationsDone: true, financeDone: true })).toEqual(["reject"]);
  });

  it("reads approvals defensively", () => {
    const state = readApprovals({ requires_finance_approval: true, items: [{ stage: "operations", approved_by_name: "Sara", approved_at: "2026-11-01T10:00:00Z" }] });

    expect(state.needsFinance).toBe(true);
    expect(state.operationsDone).toBe(true);
    expect(state.financeDone).toBe(false);
    expect(state.rows[0]?.by).toBe("Sara");
    expect(readApprovals(null).rows).toEqual([]);
  });

  it("reason lengths follow the contract", () => {
    expect(rejectProblem("no")).toBe("errors.reasonShort");
    expect(rejectProblem("too costly")).toBeNull();
    expect(rollbackProblem("oops")).toBe("errors.reasonShort5");
    expect(rollbackProblem("wrong price")).toBeNull();
  });

  it("maps publish answers to a retry", () => {
    expect(publishRetry("PRM_MARGIN_CONFIRM_REQUIRED")).toBe("confirm");
    expect(publishRetry("PRM_MARGIN_OVERRIDE_REQUIRED")).toBe("override");
    expect(publishRetry("PRM_SIMULATION_REQUIRED")).toBe("simulate");
    expect(publishRetry("PRM_MARGIN_BREACH")).toBeNull();
  });
});

describe("hidden promotion code", () => {
  it("comes from the English name, else a random one", () => {
    expect(promoCode("Summer 20% Off", "")).toBe("SUMMER_20_OFF");
    expect(promoCode("", "عرض الصيف")).toMatch(/^PROMO_[A-Z0-9]{6}$/);
    expect(promoCode("Summer", "", 1)).toMatch(/^SUMMER_[A-Z0-9]{4}$/);
    expect(PROMO_CODE.test(promoCode("", "عرض"))).toBe(true);
  });

  it("group codes are upper-case A–Z 0–9 _ -", () => {
    expect(groupCode("lunch deals")).toBe("LUNCH_DEALS");
  });
});

describe("wizard checks (§2)", () => {
  it("basics need the Arabic name", () => {
    expect(stepProblems("basics", emptyWizard()).name_ar).toBe("errors.nameAr");
    expect(stepProblems("basics", filled())).toEqual({});
  });

  it("a percentage above 100 is refused", () => {
    const values = filled({ benefits: [{ ...newBenefit("percentage_discount"), value: "150" }] });
    const problems = stepProblems("rule", values);

    expect(Object.values(problems)).toContain("errors.percent");
  });

  it("conditions say what is missing", () => {
    const row = newCondition("item_in_cart");
    const problems = stepProblems("rule", filled({ conditions: [row] }));

    expect(problems[`condition.${row.key}`]).toBe("errors.pickOne");
  });

  it("limits: none needs a confirmation, no duplicates", () => {
    expect(stepProblems("limits", filled({ no_limits_confirmed: false })).limits).toBe("errors.limitsRequired");

    const dup = filled({
      limits: [
        { key: "a", limit_type: "max_total_redemptions", limit_value: "10" },
        { key: "b", limit_type: "max_total_redemptions", limit_value: "20" },
      ],
    });

    expect(stepProblems("limits", dup).limits).toBe("errors.limitDuplicate");
  });

  it("tiers can't share a threshold", () => {
    const values = filled({
      promo_type: "tiered_discount",
      benefits: [],
      tiers: [
        { key: "t1", min_amount: "10", benefit_type: "percentage_discount", value: "5", basis: "subtotal" },
        { key: "t2", min_amount: "10", benefit_type: "percentage_discount", value: "10", basis: "subtotal" },
      ],
    });

    expect(stepProblems("rule", values).tiers).toBe("errors.tierOverlap");
  });

  it("an end before the start is refused", () => {
    expect(stepProblems("schedule", filled({ valid_from: "2026-12-10T10:00", valid_to: "2026-12-01T10:00" })).valid_to).toBe("errors.period");
  });

  it("exclusive in group needs a group", () => {
    expect(stepProblems("stacking", filled({ exclusivity: "exclusive_in_group" })).stacking_group).toBe("errors.groupRequired");
  });

  it("finds the first step with problems", () => {
    expect(firstStepWithProblems(filled())).toBeNull();
    expect(firstStepWithProblems(emptyWizard())).toBe("basics");
  });
});

describe("wizard bodies", () => {
  it("create carries the code and only filled fields", () => {
    const body = createBody(filled({ item_ids: ["i1"], bundle_price: "5" }), "SUMMER");

    expect(body).toMatchObject({ code: "SUMMER", name_ar: "عرض الصيف", promo_type: "percentage_discount", params: { eligible_items: { item_ids: ["i1"], category_ids: [] } } });
    expect(body).not.toHaveProperty("name_en");
    expect((body.params as Record<string, unknown>).bundle_price).toBeUndefined();
  });

  it("patch only sends what may change", () => {
    expect(Object.keys(patchBody(filled())).sort()).toEqual(["apply_on", "description", "name_ar", "name_en", "params", "requires_coupon"]);
  });

  it("conditions: none = always, one = the leaf, more = a group", () => {
    expect(conditionRoot({ combinator: "and", conditions: [] })).toBeNull();

    const subtotal = { ...newCondition("cart_subtotal"), amount: "20" };
    const time = { ...newCondition("time_range"), from: "12:00", to: "15:00" };

    expect(conditionRoot({ combinator: "and", conditions: [subtotal] })).toEqual({ type: "cart_subtotal", operator: "gte", value: "20" });
    expect(conditionRoot({ combinator: "or", conditions: [subtotal, time] })).toEqual({
      op: "or",
      children: [
        { type: "cart_subtotal", operator: "gte", value: "20" },
        { type: "time_range", value: { from: "12:00", to: "15:00" } },
      ],
    });
  });

  it("conditions read back from a root", () => {
    const parsed = conditionsFromRoot({ op: "and", children: [{ type: "item_in_cart", value: { item_ids: ["a"], min_qty: 2 } }, { type: "channel", operator: "in", value: ["dine_in"] }] });

    expect(parsed.complex).toBe(false);
    expect(parsed.conditions.map((row) => row.type)).toEqual(["item_in_cart", "channel"]);
    expect(parsed.conditions[0]?.minQty).toBe("2");
    expect(conditionsFromRoot({ op: "not", children: [] }).complex).toBe(true);
  });

  it("benefits: bogo params and targets", () => {
    const bogo = { ...newBenefit("bogo"), buyQty: "2", getQty: "1", getPercent: "100", itemIds: ["x"] };

    expect(benefitBody(bogo)).toEqual({ benefit_type: "bogo", scope: "order", target_items: { item_ids: ["x"], category_ids: [] }, params: { buy_qty: 2, get_qty: 1, get_discount_percent: "100", selection: "cheapest" } });
    expect(benefitFromBody(benefitBody(bogo)).buyQty).toBe("2");
  });

  it("loyalty multiplier is a benefit value (W6 §3)", () => {
    expect(benefitBody({ ...newBenefit("points_multiplier"), value: "2" })).toEqual({ benefit_type: "points_multiplier", scope: "order", value_numeric: "2" });
  });

  it("schedule windows: one per day", () => {
    const body = scheduleBody(filled({ windows: [{ key: "w", days: [5, 6], start: "12:00", end: "16:00" }], excluded_dates: [{ key: "e", date: "2026-12-25", reason: "" }] }));

    expect(body.windows).toEqual([
      { day_of_week: 5, start: "12:00", end: "16:00" },
      { day_of_week: 6, start: "12:00", end: "16:00" },
    ]);
    expect(body.excluded_dates).toEqual([{ date: "2026-12-25" }]);
    expect(windowRows(body.windows as Record<string, unknown>[])).toMatchObject([{ days: [5, 6], start: "12:00", end: "16:00" }]);
  });

  it("scope: all channels sends no list", () => {
    expect(scopeBody(filled())).toEqual({ all_channels: true, channels: [], all_branches: true, branch_ids: [], excluded_branch_ids: [] });
    expect(scopeBody(filled({ all_branches: false, branch_ids: ["b1"], excluded_branch_ids: ["b2"] }))).toMatchObject({ branch_ids: ["b1"], excluded_branch_ids: [] });
  });

  it("customer scope, limits, tiers, slots, stacking", () => {
    expect(customerScopeBody(filled({ customer_scopes: [{ key: "c", condition_type: "lifetime_spend_gte", value: "100", ids: [] }] }))).toEqual({ scopes: [{ condition_type: "lifetime_spend_gte", value: "100" }] });
    expect(limitsBody(filled())).toEqual({ limits: [], no_limits_confirmed: true });
    expect(limitsBody(filled({ limits: [{ key: "l", limit_type: "budget_amount", limit_value: "500" }] }))).toEqual({ limits: [{ limit_type: "budget_amount", limit_value: "500" }] });
    expect(
      tiersBody(
        filled({
          tiers: [
            { key: "b", min_amount: "50", benefit_type: "free_delivery", value: "", basis: "subtotal" },
            { key: "a", min_amount: "20", benefit_type: "percentage_discount", value: "5", basis: "subtotal" },
          ],
        }),
      ),
    ).toEqual({
      tiers: [
        { tier_no: 1, min_amount: "20", benefit_type: "percentage_discount", value_numeric: "5", basis: "subtotal" },
        { tier_no: 2, min_amount: "50", benefit_type: "free_delivery", basis: "subtotal" },
      ],
    });
    expect(slotsBody(filled({ slots: [{ key: "s", name_ar: "مشروب", name_en: "", required_qty: "1", is_mandatory: true, items: [{ menu_item_id: "m", upcharge: "0.5" }] }] }))).toEqual({
      slots: [{ slot_no: 1, name_ar: "مشروب", required_qty: 1, is_mandatory: true, items: [{ menu_item_id: "m", upcharge: "0.5" }] }],
    });
    expect(stackingBody(filled({ exclusivity: "exclusive_in_group", stacking_group: "lunch" }))).toEqual({ priority: 100, exclusivity: "exclusive_in_group", stack_basis: "original", stacking_group_code: "LUNCH" });
  });

  it("a definition reads back into the wizard", () => {
    const definition = readDefinition({
      promotion: { promo_type: "bogo", name_ar: "اشتر واحد", requires_coupon: true, params: { eligible_items: { item_ids: ["i"] } } },
      rules: [{ id: "r1", root: null, benefits: [{ benefit_type: "bogo", params: { buy_qty: 1, get_qty: 1 } }] }],
      scope: { all_channels: false, channels: ["dine_in"] },
      limits: [{ limit_type: "max_total_redemptions", limit_value: 100 }],
      stacking: { priority: 5, exclusivity: "exclusive_global" },
    });
    const { values, extraRules } = wizardFromDefinition(definition);

    expect(values.promo_type).toBe("bogo");
    expect(values.requires_coupon).toBe(true);
    expect(values.item_ids).toEqual(["i"]);
    expect(values.benefits[0]?.benefit_type).toBe("bogo");
    expect(values.channels).toEqual(["dine_in"]);
    expect(values.limits[0]?.limit_value).toBe("100");
    expect(values.priority).toBe("5");
    expect(values.exclusivity).toBe("exclusive_global");
    expect(extraRules).toBe(0);
  });

  it("local ↔ ISO time", () => {
    const iso = localToIso("2026-11-10T09:30");

    expect(iso).toMatch(/Z$/);
    expect(isoToLocal(iso)).toBe("2026-11-10T09:30");
    expect(localToIso("")).toBeUndefined();
  });
});

describe("simulation & margin (§5)", () => {
  it("window must be 7–180 days", () => {
    expect(simulationWindowProblem("2026-11-01", "2026-11-05")).toBe("errors.windowShort");
    expect(simulationWindowProblem("2026-01-01", "2026-11-01")).toBe("errors.windowLong");
    expect(simulationWindowProblem("2026-10-01", "2026-11-01")).toBeNull();
  });

  it("reads margin and simulation replies", () => {
    expect(readMargin({ margin_before_percent: 40, margin_after_percent: 31.5, breach_action: "warn" })).toMatchObject({ marginBefore: "40", marginAfter: "31.5", action: "warn" });
    expect(readSimulation({ id: "s", status: "completed", result: { orders_scanned: 120, total_discount: "55.0000" } })).toMatchObject({ status: "completed", orders: "120", discount: "55.0000" });
  });
});

describe("coupons (§4)", () => {
  it("customer coupons need a customer", () => {
    expect(couponProblems({ ...EMPTY_COUPON, promotion_code: "P", coupon_kind: "customer_specific" }).customer_id).toBe("errors.customerRequired");
    expect(couponProblems({ ...EMPTY_COUPON, promotion_code: "P", code: "ab" }).code).toBe("errors.couponCode");
  });

  it("builds the coupon body upper-cased", () => {
    expect(couponBody({ ...EMPTY_COUPON, promotion_code: "P", code: "ramadan10", max_redemptions: "50" })).toEqual({ promotion_code: "P", coupon_kind: "single_use", code: "RAMADAN10", max_redemptions: 50 });
  });

  it("batches: count, prefix and length", () => {
    expect(batchProblems({ ...EMPTY_BATCH, name: "Ramadan", promotion_code: "P", count: "0" }).count).toBe("errors.count");
    expect(batchProblems({ ...EMPTY_BATCH, name: "Ramadan", promotion_code: "P", prefix: "RAM-" }).prefix).toBe("errors.prefix");
    expect(batchBody({ ...EMPTY_BATCH, name: " Ramadan ", promotion_code: "P", prefix: "ram" })).toMatchObject({ name: "Ramadan", count: 100, prefix: "RAM", code_length: 8 });
    expect(batchSample({ prefix: "ram", code_length: "6" })).toBe("RAMXXXXXX");
    expect(batchFileName("دفعة رمضان")).toBe("دفعة-رمضان.csv");
  });

  it("max can't go under what was used", () => {
    expect(couponEditProblems({ max_redemptions: "3", disabled_reason: "", used: 5 }).max_redemptions).toBe("errors.maxTooLow");
  });
});

describe("settings & policies (§6)", () => {
  it("sends only what changed", () => {
    const before = settingsValues({ stacking_mode: "priority", best_combo_cap: 20, max_total_discount_amount: "50.0000" });

    expect(settingsBody({ ...before, best_combo_cap: "40", max_total_discount_amount: "" }, before)).toEqual({ best_combo_cap: 40, max_total_discount_amount: null });
    expect(settingsProblems({ ...before, coupon_reserve_minutes: "500" }).coupon_reserve_minutes).toBe("errors.reserveMinutes");
  });

  it("margin policies: one per scope", () => {
    const rows = [
      { key: "a", scope_type: "tenant" as const, scope_ref_id: "", min_margin_percent: "30", breach_action: "warn" as const },
      { key: "b", scope_type: "tenant" as const, scope_ref_id: "", min_margin_percent: "20", breach_action: "block" as const },
    ];

    expect(marginPoliciesProblems(rows).b).toBe("errors.policyDuplicate");
    expect(marginPoliciesBody(rows.slice(0, 1))).toEqual({ policies: [{ scope_type: "tenant", min_margin_percent: "30", breach_action: "warn" }] });
  });

  it("conflict pairs: two different promotions, once", () => {
    const rows = [
      { key: "a", promotion_code: "A", conflicting_code: "B", resolution: "block_both" as const },
      { key: "b", promotion_code: "B", conflicting_code: "A", resolution: "prefer_first" as const },
      { key: "c", promotion_code: "A", conflicting_code: "A", resolution: "prefer_first" as const },
    ];
    const problems = conflictsProblems(rows);

    expect(problems.b).toBe("errors.pairDuplicate");
    expect(problems.c).toBe("errors.samePromotion");
    expect(conflictsBody(rows.slice(0, 1))).toEqual({ pairs: [{ promotion_code: "A", conflicting_code: "B", resolution: "block_both" }] });
  });
});

describe("exception requests (§8)", () => {
  it("reason is 20–1000 letters", () => {
    expect(exceptionProblems({ ...EMPTY_EXCEPTION, branch_id: "b", reason: "short" }).reason).toBe("errors.reason20");
  });

  it("each type sends its own value", () => {
    const body = exceptionBody({ ...EMPTY_EXCEPTION, branch_id: "b", request_type: "extra_local_discount", promotion_id: "p", discount_percent: "5", reason: "x".repeat(25) });

    expect(body).toEqual({ branch_id: "b", request_type: "extra_local_discount", requested_value_json: { discount_percent: "5" }, reason: "x".repeat(25), promotion_id: "p" });
    expect(requestedSummary(body.requested_value_json)).toEqual({ discount_percent: "5" });

    const local = exceptionBody({ ...EMPTY_EXCEPTION, branch_id: "b", request_type: "new_local_promotion", promotion_id: "p", name: "عرض الحي", reason: "x".repeat(25) });

    expect(local).not.toHaveProperty("promotion_id");
  });
});

describe("reports & names", () => {
  it("range and budget", () => {
    expect(reportRangeProblem("2026-11-10", "2026-11-01")).toBe("errors.period");
    expect(budgetPercent("80", "100")).toBe(80);
    expect(budgetPercent("1", "0")).toBeNull();
  });

  it("shows the name in the reader's language, never the code", () => {
    expect(promoName({ name_ar: "عرض", name_en: "Deal" }, "ar")).toBe("عرض");
    expect(promoName({ name_ar: "عرض", name_en: "Deal" }, "en")).toBe("Deal");
    expect(promoName({ name_ar: "عرض", name_en: null }, "fr")).toBe("عرض");
    expect(promoName(null, "en")).toBe("—");
  });
});
