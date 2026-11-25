import { describe, expect, it } from "vitest";

import {
  buildCountPatch,
  countActions,
  countStats,
  effectiveCounted,
  filterCountLines,
  groupCountLines,
  lineVariance,
  mapCount,
  newCountDefaults,
  newCountFormSchema,
  notCountedFromError,
  toAddCountLineRequest,
  toCreateCountRequest,
  varianceTone,
} from "./counts/count-logic";

import type { CountDto, CountLine } from "./counts/counts.types";

import {
  mapReorderAlert,
  mapReorderPolicy,
  reorderFormSchema,
  reorderToForm,
  stockRatio,
  toReorderRequest,
} from "./reorder/reorder-logic";

const lineDto = (over: Partial<NonNullable<CountDto["lines"]>[number]> = {}) => ({
  id: "l1",
  count_id: "c1",
  item_id: "rice",
  item_sku: "RICE",
  item_name: "Rice",
  base_uom_id: "kg",
  location_id: "a01",
  location_code: "A-01",
  location_name: "Dry",
  batch_id: "b1",
  batch_no: "R-1",
  expiry_date: "2026-12-01",
  expected_qty: "48.0000",
  counted_qty: null,
  variance_qty: null,
  variance_value: null,
  counted_at: null,
  counted_by: null,
  adjustment_group_id: null,
  ...over,
});

const countDto = (lines = [lineDto()]): CountDto => ({
  id: "c1",
  count_number: "CNT-000001",
  warehouse_id: "w1",
  warehouse_code: "CENTRAL",
  warehouse_name: "Central",
  branch_id: null,
  count_type: "spot",
  location_id: null,
  location_code: null,
  status: "open",
  froze_warehouse: false,
  notes: null,
  total_variance_value: null,
  lines_total: lines.length,
  lines_counted: 0,
  created_at: "2026-10-07T08:00:00.000Z",
  created_by: "u1",
  posted_at: null,
  posted_by: null,
  cancelled_at: null,
  cancelled_by: null,
  cancel_reason: null,
  lines,
});

const lines = (): CountLine[] =>
  mapCount(
    countDto([
      lineDto({ id: "l1", counted_qty: "48.0000" }),
      lineDto({ id: "l2", item_name: "Oil", location_id: "a02", location_code: "A-02", expected_qty: "10.0000" }),
      lineDto({ id: "l3", item_name: "Beans", location_id: null, location_code: null, expected_qty: "5.0000", counted_qty: "3.0000" }),
    ]),
  ).lines;

describe("stock counts (v1.5 §2)", () => {
  it("maps the count and its lines; the list has no lines", () => {
    const count = mapCount(countDto());

    expect(count.number).toBe("CNT-000001");
    expect(count.lines[0]).toMatchObject({ itemName: "Rice", expectedQty: "48.0000", countedQty: null });
    expect(mapCount({ ...countDto(), lines: undefined }).lines).toEqual([]);
  });

  it("maps a reversed count: when and why (2026-11); older answers have neither", () => {
    expect(mapCount({ ...countDto(), status: "reversed", reversed_at: "2026-11-17T09:00:00.000Z", reversed_by: "u1", reverse_reason: "Wrong shelf" })).toMatchObject({ status: "reversed", reversedAt: "2026-11-17T09:00:00.000Z", reverseReason: "Wrong shelf" });
    expect(mapCount(countDto())).toMatchObject({ reversedAt: null, reverseReason: null });
  });

  it("a spot count needs a shelf or items; a full one needs neither", () => {
    expect(newCountFormSchema.safeParse({ ...newCountDefaults("w1") }).success).toBe(false);
    expect(newCountFormSchema.safeParse({ ...newCountDefaults("w1"), locationId: "a01" }).success).toBe(true);
    expect(newCountFormSchema.safeParse({ ...newCountDefaults("w1"), itemIds: ["rice"] }).success).toBe(true);
    expect(newCountFormSchema.safeParse({ ...newCountDefaults("w1"), type: "full" }).success).toBe(true);
    expect(newCountFormSchema.safeParse({ ...newCountDefaults(""), type: "full" }).success).toBe(false);
    expect(
      newCountFormSchema.safeParse({ ...newCountDefaults("w1"), itemIds: Array.from({ length: 501 }, (_, i) => `i${i}`) }).success,
    ).toBe(false);
  });

  it("a full count never sends a shelf or items (INVALID_COUNT_SCOPE)", () => {
    expect(
      toCreateCountRequest({ warehouseId: "w1", type: "full", locationId: "a01", itemIds: ["rice"], notes: "  " }),
    ).toEqual({ warehouse_id: "w1", count_type: "full" });
    expect(
      toCreateCountRequest({ warehouseId: "w1", type: "spot", locationId: "a01", itemIds: ["rice"], notes: " end of month " }),
    ).toEqual({ warehouse_id: "w1", count_type: "spot", location_id: "a01", item_ids: ["rice"], notes: "end of month" });
  });

  it("difference = counted − book; red short, green over", () => {
    expect(lineVariance("48", "47")).toBe(-1);
    expect(lineVariance("48", null)).toBeNull();
    expect(lineVariance("0.1", "0.3")).toBe(0.2);
    expect(varianceTone(-1)).toBe("shortage");
    expect(varianceTone(2)).toBe("surplus");
    expect(varianceTone(0)).toBe("match");
    expect(varianceTone(null)).toBeNull();
  });

  it("typed values win over saved ones; bad text counts as not counted", () => {
    const [first] = lines();

    expect(effectiveCounted(first!, {})).toBe("48.0000");
    expect(effectiveCounted(first!, { l1: "50" })).toBe("50");
    expect(effectiveCounted(first!, { l1: "abc" })).toBeNull();
  });

  it("saves only valid, changed lines; flags text that isn't a number", () => {
    const patch = buildCountPatch(lines(), { l1: "48", l2: "9.5", l3: "x", lX: "4" });

    expect(patch.lines).toEqual([{ line_id: "l2", counted_qty: 9.5 }]);
    expect(patch.invalid).toEqual(["l3"]);
    expect(buildCountPatch(lines(), { l2: "" })).toEqual({ lines: [], invalid: [] });
    expect(buildCountPatch(lines(), { l2: "0" }).lines).toEqual([{ line_id: "l2", counted_qty: 0 }]);
  });

  it("counts lines by state, live with what is typed", () => {
    expect(countStats(lines())).toEqual({ total: 3, counted: 2, notCounted: 1, shortage: 1, surplus: 0, match: 1 });
    expect(countStats(lines(), { l2: "12" })).toMatchObject({ counted: 3, notCounted: 0, surplus: 1 });
  });

  it("filters: not counted / with a difference / search", () => {
    expect(filterCountLines(lines(), {}, "notCounted", "").map((l) => l.id)).toEqual(["l2"]);
    expect(filterCountLines(lines(), {}, "variance", "").map((l) => l.id)).toEqual(["l3"]);
    expect(filterCountLines(lines(), {}, "all", "oil").map((l) => l.id)).toEqual(["l2"]);
  });

  it("groups shelf by shelf, A-2 before A-10, no shelf last", () => {
    const groups = groupCountLines(
      [
        ...lines(),
        { ...lines()[0]!, id: "l4", locationId: "a10", locationCode: "A-10" },
      ],
      "en",
    );

    expect(groups.map((g) => g.code)).toEqual(["A-01", "A-02", "A-10", null]);
  });

  it("buttons per status", () => {
    const all = { update: true, approve: true, create: true };

    const none = { submit: false, decide: false, reverse: false };

    expect(countActions("open", all)).toEqual({ edit: true, approve: true, cancel: true, ...none });
    expect(countActions("open", { update: true, approve: false, create: false })).toEqual({ edit: true, approve: false, cancel: false, ...none });
    expect(countActions("posted", all)).toEqual({ edit: false, approve: false, cancel: false, ...none, reverse: true });
    expect(countActions("cancelled", all)).toEqual({ edit: false, approve: false, cancel: false, ...none });
  });

  it("reverse (2026-11): only a posted count, with inv.count.approve; a reversed one is view only", () => {
    const all = { update: true, approve: true, create: true };

    expect(countActions("posted", { ...all, approve: false }).reverse).toBe(false);
    expect(countActions("reversed", all)).toEqual({ edit: false, approve: false, submit: false, decide: false, cancel: false, reverse: false });
  });

  it("approval levels (APR §4): send instead of approve; sign only on my turn", () => {
    const all = { update: true, approve: true, create: true };
    const levels = { mode: "policy" as const, myTurn: false };

    expect(countActions("open", all, levels)).toMatchObject({ approve: false, submit: true, cancel: true });
    expect(countActions("open", all, { mode: "none", myTurn: false })).toMatchObject({ approve: true, submit: false });
    expect(countActions("pending_approval", all, levels)).toEqual({ edit: false, approve: false, submit: false, decide: false, cancel: true, reverse: false });
    expect(countActions("pending_approval", all, { ...levels, myTurn: true }).decide).toBe(true);
  });

  it("reads lines_not_counted from COUNT_LINES_NOT_COUNTED", () => {
    const error = { isAxiosError: true, response: { status: 422, data: { code: "COUNT_LINES_NOT_COUNTED", lines_not_counted: 3 } } };

    expect(notCountedFromError(error)).toBe(3);
    expect(notCountedFromError(new Error("x"))).toBeNull();
  });

  it("found stock: batch only when picked", () => {
    expect(toAddCountLineRequest({ itemId: "rice", locationId: "a01", batchId: "", countedQty: "5" })).toEqual({
      item_id: "rice",
      location_id: "a01",
      counted_qty: 5,
    });
    expect(toAddCountLineRequest({ itemId: "rice", locationId: "a01", batchId: "b1", countedQty: "0" })).toMatchObject({
      batch_id: "b1",
      counted_qty: 0,
    });
  });
});

describe("reorder levels (v1.5 §3)", () => {
  const policyDto = {
    item_id: "oil",
    sku: "OIL",
    name: "Oil",
    base_uom_id: "l",
    reorder_level: "20.0000",
    reorder_qty: "50.0000",
    reorder_uom_id: "l",
    reorder_level_base: "20.0000",
    branches: [{ branch_id: null, branch_name: null, qty_on_hand: "92.0000", below_level: false, open_alert_id: null }],
  };

  it("maps the policy (head office = branch null)", () => {
    const policy = mapReorderPolicy(policyDto);

    expect(policy.level).toBe("20.0000");
    expect(policy.branches[0]).toEqual({ branchId: null, branchName: null, qtyOnHand: "92.0000", belowLevel: false, openAlertId: null });
  });

  it("the form: level required while watching, > 0", () => {
    expect(reorderFormSchema.safeParse({ watch: true, level: "", qty: "", uomId: "l" }).success).toBe(false);
    expect(reorderFormSchema.safeParse({ watch: true, level: "0", qty: "", uomId: "l" }).success).toBe(false);
    expect(reorderFormSchema.safeParse({ watch: true, level: "20", qty: "-1", uomId: "l" }).success).toBe(false);
    expect(reorderFormSchema.safeParse({ watch: true, level: "20", qty: "", uomId: "l" }).success).toBe(true);
    expect(reorderFormSchema.safeParse({ watch: false, level: "", qty: "", uomId: "l" }).success).toBe(true);
  });

  it("stop watching sends reorder_level null; the base unit isn't sent", () => {
    expect(toReorderRequest({ watch: false, level: "20", qty: "50", uomId: "box" }, "l")).toEqual({ reorder_level: null });
    expect(toReorderRequest({ watch: true, level: "20", qty: "", uomId: "l" }, "l")).toEqual({ reorder_level: 20 });
    expect(toReorderRequest({ watch: true, level: "2", qty: "5", uomId: "box" }, "l")).toEqual({
      reorder_level: 2,
      reorder_qty: 5,
      reorder_uom_id: "box",
    });
  });

  it("the form opens on the saved numbers", () => {
    expect(reorderToForm(mapReorderPolicy(policyDto), "l")).toEqual({ watch: true, level: "20", qty: "50", uomId: "l" });
    expect(reorderToForm(null, "l")).toEqual({ watch: true, level: "", qty: "", uomId: "l" });
  });

  it("maps an alert and the bar ratio", () => {
    const alert = mapReorderAlert({
      id: "a1",
      item_id: "oil",
      item_sku: "OIL",
      item_name: "Oil",
      base_uom_id: "l",
      branch_id: null,
      branch_name: null,
      current_qty: "5.0000",
      reorder_level: "20.0000",
      reorder_qty: null,
      reorder_uom_id: null,
      shortage_qty: "15.0000",
      severity: "high",
      status: "open",
      triggered_at: "2026-10-07T08:00:00.000Z",
      updated_at: null,
      resolved_at: null,
      resolved_reason: null,
    });

    expect(alert).toMatchObject({ severity: "high", shortageQty: "15.0000", branchId: null });
    expect(stockRatio("5", "20")).toBe(0.25);
    expect(stockRatio("-3", "20")).toBe(0);
    expect(stockRatio("30", "20")).toBe(1);
  });
});
