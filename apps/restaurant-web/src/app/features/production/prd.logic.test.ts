import {
  describe,
  expect,
  it,
} from "vitest";

import {
  commitProblems,
  orderActions,
  orderStage,
  productionShortages,
  overrideTotal,
  pickBody,
  pickProblems,
  pinNeeded,
  settingsBody,
  settingsProblems,
  settingsValues,
  type PickValues,
} from "./prd-logic";

const all = { create: true, close: true, reopen: true, spoilage: true };

const pick: PickValues = { qty: "", pickedBy: "", pin: "", note: "", override: false, batches: [], confirmDeviation: false, allowExpired: false };

describe("production order steps (K2)", () => {
  it("offers start/cancel when planned, commit before stock out, close after", () => {
    expect(orderActions({ status: "planned" }, all)).toEqual(["start", "cancel"]);
    expect(orderActions({ status: "in_progress", committed_at: null }, all)).toEqual(["commit", "cancel"]);
    expect(orderActions({ status: "in_progress", committed_at: "2026-11-10" }, all)).toEqual(["close", "spoilage", "transfer"]);
    expect(orderActions({ status: "closed" }, all)).toEqual(["reopen"]);
    expect(orderActions({ status: "cancelled" }, all)).toEqual([]);
    expect(orderActions({ status: "closed" }, { ...all, reopen: false })).toEqual([]);
  });

  it("names the stage", () => {
    expect(orderStage({ status: "in_progress", committed_at: null })).toBe("picking");
    expect(orderStage({ status: "in_progress", committed_at: "x" })).toBe("committed");
  });
});

describe("pick with PIN (Q2 §6)", () => {
  it("needs a PIN for someone else always, for me while the rule is on", () => {
    expect(pinNeeded({ pickedBy: "u2", me: "u1", requirePin: false })).toBe(true);
    expect(pinNeeded({ pickedBy: "", me: "u1", requirePin: true })).toBe(true);
    expect(pinNeeded({ pickedBy: "", me: "u1", requirePin: null })).toBe(true);
    expect(pinNeeded({ pickedBy: "u1", me: "u1", requirePin: false })).toBe(false);
  });

  it("checks the PIN and override batches", () => {
    expect(pickProblems(pick, true)).toEqual({ pin: "pin" });
    expect(pickProblems({ ...pick, pin: "12" }, true)).toEqual({ pin: "pinFormat" });
    expect(pickProblems({ ...pick, pin: "1234" }, true)).toEqual({});
    expect(pickProblems({ ...pick, override: true, batches: [] }, false)).toEqual({ batches: "batch", note: "note" });
    expect(pickProblems({ ...pick, override: true, note: "x", batches: [{ batchId: "b", qty: "1" }, { batchId: "b", qty: "2" }] }, false)).toEqual({ batches: "batchDuplicate" });
  });

  it("sends picked_by only for someone else, and the override batches", () => {
    expect(pickBody({ ...pick, qty: "1,5", pin: "1234", pickedBy: "u1" }, "u1")).toEqual({ picked_qty: 1.5, pin: "1234" });
    expect(pickBody({ ...pick, pickedBy: "u2", pin: "4821", override: true, note: "near expiry", confirmDeviation: true, batches: [{ batchId: "b1", qty: "2" }] }, "u1")).toEqual({
      picked_by: "u2",
      pin: "4821",
      override_note: "near expiry",
      batches: [{ batch_id: "b1", qty: 2 }],
      confirm_deviation: true,
    });
    expect(overrideTotal([{ batchId: "a", qty: "1.5" }, { batchId: "b", qty: "2" }])).toBe(3.5);
  });
});

describe("production settings (Q2 §5)", () => {
  const row = { branch_id: null, rework_approval_threshold: "50.0000", pick_strategy: null, require_pick_pin: null, default_tolerance_pct: null, effective_pick_strategy: "fefo" as const, effective_require_pick_pin: true, effective_tolerance_pct: "5.0000" };

  it("reads a row and sends only changes", () => {
    const before = settingsValues(row);

    expect(before).toEqual({ strategy: "inherit", pin: "inherit", tolerance: "", threshold: "50" });
    expect(settingsBody({ ...before, strategy: "fifo", pin: "off", tolerance: "12.5" }, before, null)).toEqual({ pick_strategy: "fifo", require_pick_pin: false, default_tolerance_pct: 12.5 });
    expect(settingsBody({ ...before, threshold: "" }, before, "b1")).toEqual({ rework_approval_threshold: null, branch_id: "b1" });
    expect(settingsBody(before, before, "b1")).toEqual({});
  });

  it("allows zero and no upper limit for the tolerance", () => {
    expect(settingsProblems({ strategy: "inherit", pin: "inherit", tolerance: "0", threshold: "" })).toEqual({});
    expect(settingsProblems({ strategy: "inherit", pin: "inherit", tolerance: "250", threshold: "x" })).toEqual({ threshold: "number" });
  });
});

describe("commit (K2)", () => {
  it("needs the output, a future expiry and a note to skip picking", () => {
    expect(commitProblems({ actual: "0", expiry: "", allowUnpicked: true, notes: "" }, "2026-11-10")).toEqual({ actual: "positive", expiry: "required", notes: "required" });
    expect(commitProblems({ actual: "5", expiry: "2026-11-09", allowUnpicked: false, notes: "" }, "2026-11-10")).toEqual({ expiry: "past" });
  });
});

describe("productionShortages (P3 §4)", () => {
  it("reads what each ingredient is missing", () => {
    expect(productionShortages({ code: "INSUFFICIENT_STOCK", shortages: [{ inventory_item_id: "i1", item_name: "Flour", required_qty: "5", on_hand: "2", shortage: "3" }, null] })).toEqual([
      { itemId: "i1", itemName: "Flour", required: "5", onHand: "2", shortage: "3" },
    ]);
    expect(productionShortages({ code: "X" })).toEqual([]);
    expect(productionShortages(null)).toEqual([]);
  });
});
