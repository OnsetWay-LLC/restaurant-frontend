import {
  describe,
  expect,
  it,
} from "vitest";

import {
  flattenCenters,
  centerBody,
  centerProblems,
  descendantIds,
  tagBody,
} from "./cost-centers/cost-centers.logic";

import {
  adjustProblems,
  assetBody,
  assetProblems,
  assetValues,
  canDecideDisposal,
  categoryBody,
  categoryProblems,
  categoryValues,
  disposeBody,
  disposeProblems,
  forecastByMonth,
  isAssetLocked,
  previewSchedule,
  runMonthProblem,
  withCategoryDefaults,
} from "./fixed-assets/fixed-assets.logic";

import type {
  FixedAsset,
} from "./fixed-assets/fixed-assets.types";

import {
  addMonths,
  previousMonth,
  sumAmounts,
} from "./n7-common";

import {
  conditionJson,
  conditionValues,
  newLine,
  ruleBody,
  ruleProblems,
  ruleValues,
  sampleAmounts,
  unbalancedFields,
  weightProblem,
} from "./posting-rules/posting-rules.logic";

const asset: FixedAsset = {
  id: "a1",
  branch_id: "b1",
  category_id: "c1",
  name: "Oven",
  acquisition_date: "2026-01-10",
  acquisition_cost: "1200.0000",
  salvage_value: "0.0000",
  useful_life_months: 12,
  depreciation_method: "straight_line",
  status: "active",
};

describe("n7 common", () => {
  it("moves months", () => {
    expect(previousMonth("2026-01")).toBe("2025-12");
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(sumAmounts(["1.5", "2.25", null])).toBe("3.7500");
  });
});

describe("fixed assets", () => {
  it("validates the form", () => {
    const empty = assetValues(null);

    expect(Object.keys(assetProblems(empty, true)).sort()).toEqual(["acquisition_cost", "acquisition_date", "branch_id", "category_id", "name"].sort());

    const values = { ...assetValues(asset), salvage_value: "1200" };

    expect(assetProblems(values, false).salvage_value).toBe("fixedAssets.errors.salvageTooHigh");
    expect(assetProblems({ ...values, salvage_value: "", in_service_date: "2026-01-01" }, false).in_service_date).toBe("fixedAssets.errors.serviceBeforeAcquisition");
    expect(assetProblems({ ...values, salvage_value: "", useful_life_months: "0" }, false).useful_life_months).toBe("fixedAssets.errors.life");
    expect(assetProblems({ ...assetValues(null, "b1"), category_id: "c", name: "x", acquisition_date: "2026-01-01", acquisition_cost: "10", post_acquisition: true }, true).offset_account_id).toBe("n7.errors.required");
  });

  it("builds bodies", () => {
    const create = assetBody({ ...assetValues(null, "b1"), category_id: "c1", name: " Oven ", acquisition_date: "2026-01-10", acquisition_cost: "1200", post_acquisition: true, offset_account_id: "acc" });

    expect(create).toEqual({ branch_id: "b1", category_id: "c1", name: "Oven", acquisition_date: "2026-01-10", acquisition_cost: "1200.0000", acquisition_posting: { offset_account_id: "acc" } });

    const edited = { ...assetValues(asset), name: "Big oven", acquisition_cost: "1300" };

    expect(assetBody(edited, asset, true)).toEqual({ name: "Big oven" });
    expect(assetBody(edited, asset, false)).toEqual({ name: "Big oven", acquisition_cost: "1300.0000" });
  });

  it("knows when money fields lock", () => {
    expect(isAssetLocked(asset)).toBe(false);
    expect(isAssetLocked({ ...asset, schedule: [{ period_month: "2026-01", amount: "100", status: "posted" }] })).toBe(true);
    expect(isAssetLocked({ ...asset, acquisition_entry_id: "je" })).toBe(true);
  });

  it("fills category defaults", () => {
    const values = withCategoryDefaults(assetValues(null), { id: "c", code: "X", name_ar: "س", default_method: "declining_balance", default_life_months: 60, asset_account_id: "1", accumulated_account_id: "2", expense_account_id: "3" });

    expect(values.depreciation_method).toBe("declining_balance");
    expect(values.useful_life_months).toBe("60");
  });

  it("previews a straight-line schedule", () => {
    const rows = previewSchedule({ ...assetValues(asset), acquisition_cost: "1000", salvage_value: "1", useful_life_months: "3" });

    expect(rows.map((row) => row.month)).toEqual(["2026-01", "2026-02", "2026-03"]);
    expect(rows.map((row) => row.amount)).toEqual(["333.0000", "333.0000", "333.0000"]);
    expect(rows[2]?.bookValue).toBe("1.0000");
  });

  it("previews a declining-balance schedule", () => {
    const rows = previewSchedule({ ...assetValues(asset), depreciation_method: "declining_balance", declining_factor: "2", acquisition_cost: "1200", salvage_value: "", useful_life_months: "12" });

    expect(rows[0]?.amount).toBe("200.0000");
    expect(rows.at(-1)?.bookValue).toBe("0.0000");
    expect(previewSchedule({ ...assetValues(asset), useful_life_months: "" })).toEqual([]);
  });

  it("validates categories", () => {
    expect(categoryProblems(categoryValues(null), true)).toMatchObject({ code: "n7.errors.required", name_ar: "n7.errors.required", asset_account_id: "n7.errors.required" });

    const values = { ...categoryValues(null), code: "IT", name_ar: "حواسيب", asset_account_id: "1", accumulated_account_id: "2", expense_account_id: "3" };

    expect(categoryProblems(values, true)).toEqual({});
    expect(categoryBody(values, "book")).toEqual({ code: "IT", book_branch_id: "book", name_ar: "حواسيب", asset_account_id: "1", accumulated_account_id: "2", expense_account_id: "3" });
    expect(categoryBody(values, "book", { id: "c", code: "IT", name_ar: "حواسيب", asset_account_id: "1", accumulated_account_id: "2", expense_account_id: "3", accounts_locked: true })).not.toHaveProperty("asset_account_id");
  });

  it("checks actions", () => {
    expect(adjustProblems({ amount: "0", offset_account_id: "", effective_date: "", reason: "x" })).toMatchObject({ amount: "n7.errors.amount", offset_account_id: "n7.errors.required", reason: "n7.errors.reasonShort" });
    expect(disposeProblems({ disposal_date: "2026-02-01", proceeds: "50", proceeds_account_id: "", reason: "" }).proceeds_account_id).toBe("fixedAssets.errors.proceedsAccount");
    expect(disposeBody({ disposal_date: "2026-02-01", proceeds: "0", proceeds_account_id: "x", reason: " sold " })).toEqual({ disposal_date: "2026-02-01", reason: "sold" });
    expect(runMonthProblem("2026-11", "2026-11-10")).toBe("fixedAssets.errors.monthNotEnded");
    expect(runMonthProblem("2026-10", "2026-11-10")).toBeNull();
  });

  it("hides approval from the requester", () => {
    expect(canDecideDisposal({ status: "pending", requested_by: "u1" }, "u1", true)).toBe(false);
    expect(canDecideDisposal({ status: "pending", requested_by: "u1" }, "u2", true)).toBe(true);
    expect(canDecideDisposal({ status: "approved", requested_by: "u1" }, "u2", true)).toBe(false);
  });

  it("groups the forecast by month", () => {
    expect(forecastByMonth([{ period_month: "2026-02", branch_id: "a", amount: "10" }, { period_month: "2026-01", branch_id: "a", amount: "5" }, { period_month: "2026-02", branch_id: "b", amount: "2.5" }])).toEqual([
      { month: "2026-01", total: "5.0000", branches: { a: "5.0000" } },
      { month: "2026-02", total: "12.5000", branches: { a: "10.0000", b: "2.5000" } },
    ]);
  });
});

describe("posting rules", () => {
  it("checks weights and balance per amount", () => {
    expect(weightProblem("0")).toBe("postingRules.errors.weight");
    expect(weightProblem("100")).toBeNull();
    expect(unbalancedFields([{ weight_pct: "60", amount_field: "amount" }, { weight_pct: "40", amount_field: "amount" }], [{ weight_pct: "100", amount_field: "" }])).toEqual([]);
    expect(unbalancedFields([{ weight_pct: "100", amount_field: "amount" }, { weight_pct: "100", amount_field: "tip" }], [{ weight_pct: "100", amount_field: "amount" }])).toEqual([{ field: "tip", debit: "100", credit: "0" }]);
  });

  it("round-trips condition presets", () => {
    expect(conditionValues({ has_tip: true }).kind).toBe("has_tip");
    expect(conditionJson(conditionValues({ order_type: ["dine_in", "takeaway"] }))).toEqual({ order_type: ["dine_in", "takeaway"] });
    expect(conditionJson(conditionValues({ amount: { gte: 100 } }))).toEqual({ amount: { gte: 100 } });
    expect(conditionValues({ a: 1, b: 2 }).kind).toBe("custom");
    expect(conditionJson(conditionValues({ a: 1, b: 2 }))).toEqual({ a: 1, b: 2 });
  });

  it("validates a rule", () => {
    const values = ruleValues(null);

    expect(ruleProblems(values, false)).toMatchObject({ event_key: "n7.errors.required", name: "n7.errors.required" });

    const filled = { ...values, event_key: "pos.sale", name: "Tips", debit: [{ ...newLine(), mapping_key: "cash" }], credit: [{ ...newLine(), mapping_key: "sales", weight_pct: "90" }] };

    expect(ruleProblems(filled, false).balance).toBe("postingRules.errors.unbalanced");

    const accountLine = { ...newLine("account"), account_id: "acc" };

    expect(ruleProblems({ ...filled, credit: [accountLine] }, true).lineErrors).toEqual({ "credit.0": "postingRules.errors.mappingOnly" });
    expect(ruleProblems({ ...filled, credit: [accountLine] }, false)).toEqual({});
  });

  it("builds the body and sample amounts", () => {
    const values = {
      ...ruleValues(null),
      event_key: "pos.sale",
      name: "Tips",
      condition: conditionValues({ has_tip: true }),
      composite: [{ name: "total", fields: ["sales", "tip"] }],
      debit: [{ ...newLine(), mapping_key: "cash", amount_field: "total" }],
      credit: [{ ...newLine(), mapping_key: "sales", amount_field: "total" }],
    };

    expect(ruleBody(values, "book", true)).toEqual({
      event_key: "pos.sale",
      book_branch_id: "book",
      name: "Tips",
      condition_json: { has_tip: true },
      composite_fields: { total: ["sales", "tip"] },
      debit_lines: [{ mapping_key: "cash", weight_pct: 100, amount_field: "total" }],
      credit_lines: [{ mapping_key: "sales", weight_pct: 100, amount_field: "total" }],
    });
    expect(sampleAmounts(values)).toEqual({ amount: "100", sales: "100", tip: "100" });
  });
});

describe("cost centers", () => {
  it("flattens a nested tree and a flat list the same way", () => {
    const nested = flattenCenters([{ id: "1", code: "A", name_ar: "أ", status: "active", children: [{ id: "2", code: "A1", name_ar: "أ1", status: "active" }] }]);
    const flat = flattenCenters([{ id: "2", code: "A1", name_ar: "أ1", status: "active", parent_id: "1" }, { id: "1", code: "A", name_ar: "أ", status: "active" }]);

    expect(nested.map((row) => [row.center.id, row.depth, row.hasChildren])).toEqual([["1", 0, true], ["2", 1, false]]);
    expect(flat.map((row) => [row.center.id, row.depth])).toEqual([["1", 0], ["2", 1]]);
    expect(descendantIds(flat, "1")).toEqual(new Set(["1", "2"]));
  });

  it("survives loops and missing parents", () => {
    const rows = flattenCenters([{ id: "x", code: "X", name_ar: "x", status: "active", parent_id: "gone" }, { id: "y", code: "Y", name_ar: "y", status: "active", parent_id: "y" }]);

    expect(rows.map((row) => row.depth)).toEqual([0, 0]);
  });

  it("validates and builds bodies", () => {
    expect(centerProblems({ branch_id: "", parent_id: "", code: "bad code", name_ar: "", name_en: "" }, true)).toEqual({ code: "costCenters.errors.code", name_ar: "n7.errors.required" });
    expect(centerBody({ branch_id: "", parent_id: "p", code: " K1 ", name_ar: "مطبخ", name_en: "" })).toEqual({ code: "K1", name_ar: "مطبخ", parent_id: "p" });
    expect(centerBody({ branch_id: "", parent_id: "", code: "K1", name_ar: "مطبخ", name_en: "Kitchen" }, { id: "1", code: "K1", name_ar: "مطبخ", status: "active" })).toEqual({ name_en: "Kitchen" });
    expect(tagBody("e1", [{ line_no: 1, cost_center_id: "", dimension_1: " x " }])).toEqual({ entry_id: "e1", tags: [{ line_no: 1, cost_center_id: null, dimension_1: "x" }] });
  });
});
