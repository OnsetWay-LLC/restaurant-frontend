import { describe, expect, it } from "vitest";

import { addDays, formatDay, isCalendarDay, todayDay } from "../../lib/calendar-day";

import { currencyDecimals, formatMoney, fromUnits, sumUnits, toUnits } from "../../lib/money";

import {
  batchUseOf,
  fefoBatch,
  isFefoOverride,
  mapBatchPage,
  pickProblem,
  previewFefo,
  suggestBatchNo,
} from "./batches/batch-logic";

import type { BatchRow } from "./batches/batches.types";

import {
  addsStock,
  batchModesFor,
  checkBatchRules,
  effectiveBatchMode,
  mapMovementGroup,
  movementFormSchema,
  movementTotalCost,
  NEW_MOVEMENT,
  toCreateMovementRequest,
  type MovementFormValues,
} from "./stock/stock-logic";

const row = (id: string, expiry: string, qty: string, extra: Partial<BatchRow> = {}): BatchRow => ({
  key: `${id}:w1`,
  batchId: id,
  itemId: "rice",
  sku: "RICE",
  itemName: "Rice",
  baseUomId: "kg",
  batchNo: id.toUpperCase(),
  supplierRef: null,
  expiryDate: expiry,
  receivedAt: "2026-10-01T00:00:00Z",
  qtyReceived: qty,
  isBlocked: false,
  blockedReason: null,
  warehouseId: "w1",
  branchId: null,
  qtyOnHand: qty,
  daysToExpiry: 10,
  status: "active",
  ...extra,
});

const values = (extra: Partial<MovementFormValues>): MovementFormValues => ({
  ...NEW_MOVEMENT,
  itemId: "rice",
  warehouseId: "w1",
  uomId: "kg",
  qty: "7",
  ...extra,
});

describe("calendar days (no time zone shift)", () => {
  it("checks real days only", () => {
    expect(isCalendarDay("2026-02-28")).toBe(true);
    expect(isCalendarDay("2026-02-30")).toBe(false);
    expect(isCalendarDay("26-2-1")).toBe(false);
  });

  it("adds days across months and years", () => {
    expect(addDays("2026-12-25", 7)).toBe("2027-01-01");
    expect(addDays("2026-10-04", -4)).toBe("2026-09-30");
  });

  it("formats the day as given", () => {
    expect(formatDay("2026-10-15", "en")).toBe("Oct 15, 2026");
    expect(formatDay(null, "en")).toBe("—");
    expect(todayDay(new Date(2026, 9, 4))).toBe("2026-10-04");
  });
});

describe("money (exact, 4 decimals)", () => {
  it("reads and writes ten-thousandths", () => {
    expect(toUnits("12.5")).toBe(125000n);
    expect(toUnits("-0.0001")).toBe(-1n);
    expect(toUnits("1.12345")).toBeNull();
    expect(fromUnits(125000n)).toBe("12.5000");
    expect(fromUnits(-1n)).toBe("-0.0001");
  });

  it("adds without float drift", () => {
    expect(fromUnits(sumUnits(["0.1", "0.2", "-0.3"]))).toBe("0.0000");
    expect(fromUnits(sumUnits(["500.0000", "250.1234", null]))).toBe("750.1234");
  });

  it("shows the currency's decimals (JOD 3, USD 2)", () => {
    expect(currencyDecimals("JOD")).toBe(3);
    expect(currencyDecimals("USD")).toBe(2);
    expect(currencyDecimals(null)).toBe(2);
    expect(formatMoney("1234.5000", "en", 3)).toBe("1,234.500");
    expect(formatMoney("2.0005", "en", 3)).toBe("2.001");
    expect(formatMoney("-6.0000", "en", 2, { signed: true })).toBe("-6.00");
    expect(formatMoney("x", "en")).toBe("—");
  });
});

describe("batches", () => {
  it("maps the list with the restaurant's today", () => {
    const page = mapBatchPage({
      items: [
        {
          batch_id: "a",
          item_id: "rice",
          sku: null,
          item_name: "Rice",
          base_uom_id: "kg",
          batch_no: "A-001",
          supplier_batch_ref: null,
          expiry_date: "2026-10-15",
          received_at: "2026-10-01T07:44:08.454Z",
          qty_received: "5.0000",
          is_blocked: false,
          blocked_reason: null,
          warehouse_id: "w1",
          branch_id: null,
          qty_on_hand: "5.0000",
          days_to_expiry: 14,
          status: "near_expiry",
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      today: "2026-10-01",
      near_expiry_alert_days: 30,
    });

    expect(page.today).toBe("2026-10-01");
    expect(page.nearExpiryAlertDays).toBe(30);
    expect(page.items[0]).toMatchObject({ key: "a:w1", batchNo: "A-001", status: "near_expiry" });
  });

  it("suggests a batch number from the day", () => {
    expect(suggestBatchNo("2026-10-04")).toMatch(/^B-261004-[A-Z2-9]{3}$/);
  });

  it("which movements take batches out", () => {
    expect(batchUseOf("issue", "increase")).toBe("issue");
    expect(batchUseOf("waste", "increase")).toBe("remove");
    expect(batchUseOf("adjustment", "decrease")).toBe("remove");
    expect(batchUseOf("adjustment", "increase")).toBeNull();
    expect(batchUseOf("receive", "increase")).toBeNull();
  });

  it("FEFO: an issue skips expired and blocked; waste may take expired", () => {
    const rows = [
      row("b", "2027-01-31", "10"),
      row("x", "2026-09-01", "3", { status: "expired", daysToExpiry: -30 }),
      row("l", "2026-10-02", "4", { isBlocked: true, status: "blocked" }),
      row("a", "2026-10-15", "5"),
      row("e", "2026-10-03", "0", { status: "depleted" }),
    ];

    expect(fefoBatch(rows, "issue")?.batchId).toBe("a");
    expect(fefoBatch(rows, "remove")?.batchId).toBe("x");
  });

  it("FEFO preview splits the quantity, soonest first", () => {
    const rows = [row("b", "2027-01-31", "10"), row("a", "2026-10-15", "5")];
    const split = previewFefo(rows, "issue", 7);

    expect(split.takes.map((take) => [take.row.batchId, take.qty])).toEqual([
      ["a", 5],
      ["b", 2],
    ]);
    expect(split.short).toBe(0);
    expect(previewFefo(rows, "issue", 20).short).toBe(5);
  });

  it("what can be picked by hand", () => {
    const expired = row("x", "2026-09-01", "3", { status: "expired" });
    const blocked = row("l", "2026-10-02", "4", { isBlocked: true, status: "blocked" });

    expect(pickProblem(expired, "issue")).toBe("expired");
    expect(pickProblem(blocked, "issue")).toBe("blocked");
    expect(pickProblem(expired, "remove")).toBeNull();
    expect(pickProblem(blocked, "remove")).toBeNull();
    expect(pickProblem(row("e", "2027-01-01", "0"), "remove")).toBe("empty");
  });

  it("override = an issue from another batch than FEFO's", () => {
    expect(isFefoOverride("issue", "b", "a")).toBe(true);
    expect(isFefoOverride("issue", "a", "a")).toBe(false);
    expect(isFefoOverride("remove", "b", "a")).toBe(false);
    expect(isFefoOverride("issue", "", "a")).toBe(false);
  });
});

describe("movement form — batches and cost", () => {
  it("batch choices per type (first = default)", () => {
    expect(batchModesFor("receive", "increase")).toEqual(["new"]);
    expect(batchModesFor("adjustment", "increase")).toEqual(["new", "pick"]);
    expect(batchModesFor("issue", "increase")).toEqual(["auto", "pick"]);
    expect(effectiveBatchMode({ type: "issue", adjustment: "increase", batchMode: "new" })).toBe("auto");
  });

  it("receive needs batch number, expiry and a price above zero", () => {
    const ok = values({ batchNo: "B-1", expiryDate: "2027-01-31", unitCost: "2.5", supplierId: "s1" });

    expect(movementFormSchema.safeParse(ok).success).toBe(true);

    const errorsOf = (input: MovementFormValues) => {
      const result = movementFormSchema.safeParse(input);

      return result.success ? [] : result.error.issues.map((issue) => issue.message);
    };

    expect(errorsOf({ ...ok, batchNo: "" })).toContain("movements.form.errors.batchNoRequired");
    expect(errorsOf({ ...ok, expiryDate: "" })).toContain("movements.form.errors.expiryRequired");
    expect(errorsOf({ ...ok, expiryDate: "2026-02-30" })).toContain("movements.form.errors.expiryInvalid");
    expect(errorsOf({ ...ok, unitCost: "" })).toContain("movements.form.errors.costRequired");
    expect(errorsOf({ ...ok, unitCost: "0" })).toContain("movements.form.errors.costPositive");
    expect(errorsOf({ ...ok, unitCost: "1.12345" })).toContain("movements.form.errors.costInvalid");
  });

  it("adjustment +: price optional; picking a batch needs one chosen", () => {
    const adjust = values({ type: "adjustment", adjustment: "increase", batchMode: "pick", batchId: "" });

    expect(movementFormSchema.safeParse(adjust).success).toBe(false);
    expect(movementFormSchema.safeParse({ ...adjust, batchId: "a" }).success).toBe(true);
  });

  it("an issue on automatic needs nothing more", () => {
    expect(movementFormSchema.safeParse(values({ type: "issue", batchMode: "auto" })).success).toBe(true);
  });

  it("rules that need the screen: past expiry, override permission, reason", () => {
    const context = { today: "2026-10-04", fefoBatchId: "a", canOverrideFefo: true };

    expect(
      checkBatchRules(values({ batchNo: "B", expiryDate: "2026-10-03", unitCost: "1" }), context),
    ).toEqual([{ field: "expiryDate", message: "movements.form.errors.expiryPast" }]);

    const override = values({ type: "issue", batchMode: "pick", batchId: "b", reason: "" });

    expect(checkBatchRules(override, context)).toEqual([
      { field: "reason", message: "movements.form.errors.reasonRequired" },
    ]);
    expect(checkBatchRules({ ...override, reason: "customer request" }, context)).toEqual([]);
    expect(checkBatchRules(override, { ...context, canOverrideFefo: false })).toEqual([
      { field: "batchId", message: "movements.form.errors.overrideNotAllowed" },
    ]);
    expect(checkBatchRules({ ...override, batchId: "a" }, context)).toEqual([]);
  });

  it("price is per typed unit; total = qty × price, exactly", () => {
    expect(addsStock({ type: "receive", adjustment: "decrease" })).toBe(true);
    expect(addsStock({ type: "adjustment", adjustment: "increase" })).toBe(true);
    expect(addsStock({ type: "waste", adjustment: "increase" })).toBe(false);
    expect(movementTotalCost({ qty: "3", unitCost: "0.1" })).toBe("0.3000");
    expect(movementTotalCost({ qty: "", unitCost: "2" })).toBeNull();
  });

  it("request: receive sends batch + cost; issue auto sends neither", () => {
    expect(
      toCreateMovementRequest(
        values({ batchNo: " B-001 ", expiryDate: "2027-01-31", supplierRef: "SUP-7781", unitCost: "2" }),
      ),
    ).toEqual({
      item_id: "rice",
      warehouse_id: "w1",
      movement_type: "receive",
      qty: 7,
      uom_id: "kg",
      batch_no: "B-001",
      expiry_date: "2027-01-31",
      supplier_batch_ref: "SUP-7781",
      unit_cost: 2,
    });

    expect(toCreateMovementRequest(values({ type: "issue", batchMode: "auto", unitCost: "9" }))).toEqual({
      item_id: "rice",
      warehouse_id: "w1",
      movement_type: "issue",
      qty: 7,
      uom_id: "kg",
    });
  });

  it("request: picked batch + reason; waste never sends a price", () => {
    expect(
      toCreateMovementRequest(
        values({ type: "waste", batchMode: "pick", batchId: "x", reason: " expired ", unitCost: "3" }),
      ),
    ).toEqual({
      item_id: "rice",
      warehouse_id: "w1",
      movement_type: "waste",
      qty: 7,
      uom_id: "kg",
      batch_id: "x",
      reason: "expired",
    });

    expect(
      toCreateMovementRequest(
        values({ type: "adjustment", adjustment: "increase", batchMode: "pick", batchId: "a", qty: "2" }),
      ),
    ).toEqual({
      item_id: "rice",
      warehouse_id: "w1",
      movement_type: "adjustment",
      qty: 2,
      uom_id: "kg",
      batch_id: "a",
    });
  });
});

describe("POST answer — a group of movements", () => {
  it("reads allocations (issue split over two batches)", () => {
    const group = mapMovementGroup({
      movement_group_id: "g1",
      movement_type: "issue",
      item_id: "rice",
      warehouse_id: "w1",
      branch_id: null,
      qty_signed_total: "-7.0000",
      allocations: [
        { movement_id: "m1", batch_id: "a", batch_no: "A-001", expiry_date: "2026-10-15", qty_signed: "-5.0000" },
        { movement_id: "m2", batch_id: "b", batch_no: "B-001", expiry_date: "2027-01-31", qty_signed: "-2.0000" },
      ],
      movements: [],
    });

    expect(group.groupId).toBe("g1");
    expect(group.allocations.map((a) => [a.batchNo, a.qtySigned])).toEqual([
      ["A-001", "-5.0000"],
      ["B-001", "-2.0000"],
    ]);
  });

  it("an old single-movement answer becomes a group of one", () => {
    const group = mapMovementGroup({
      id: "m1",
      branch_id: null,
      warehouse_id: "w1",
      item_id: "rice",
      movement_type: "receive",
      qty_entered: "2",
      uom_entered_id: "kg",
      qty_signed: "2.0000",
      reversed_movement_id: null,
      source_type: "manual",
      server_received_at: "2026-10-01T00:00:00Z",
      created_at: "2026-10-01T00:00:00Z",
      created_by: null,
    });

    expect(group.allocations).toHaveLength(1);
    expect(group.qtySignedTotal).toBe("2.0000");
    expect(group.movements[0]).toMatchObject({ batchId: null, unitCost: null });
  });
});
