import { describe, expect, it } from "vitest";

import { formatQty, parseQty, readQtyInput } from "./inventory-format";

import {
  canReverse,
  directionOf,
  knownItemsFromBalances,
  movementFormSchema,
  NEW_MOVEMENT,
  onHand,
  reversedIdsOf,
  signedChange,
  toCreateMovementRequest,
} from "./stock/stock-logic";

import type { BalanceRow, Movement } from "./stock/stock.types";

import {
  buildWarehousePatch,
  countWarehouses,
  filterWarehouses,
  generateWarehouseCode,
  linksOf,
  sortWarehouses,
  supplyLinkProblem,
  toCreateWarehouseRequest,
  warehouseFormSchema,
} from "./warehouses/warehouse-logic";

import type { SupplyLink, Warehouse } from "./warehouses/warehouses.types";

const warehouse = (id: string, name: string, extra: Partial<Warehouse> = {}): Warehouse => ({
  id,
  branchId: null,
  code: id.toUpperCase(),
  name,
  type: "parent",
  costingMethod: "weighted_average",
  status: "active",
  isActive: true,
  frozenAt: null,
  frozenReason: null,
  frozenBy: null,
  createdAt: "2026-09-01T00:00:00Z",
  updatedAt: "2026-09-01T00:00:00Z",
  ...extra,
});

describe("quantities", () => {
  it("parses API strings", () => {
    expect(parseQty("139.5000")).toBe(139.5);
    expect(parseQty(null)).toBe(0);
  });

  it("formats with the sign when asked", () => {
    expect(formatQty("-0.5000", "en", { signed: true })).toBe("-0.5");
    expect(formatQty("50.0000", "en", { signed: true })).toBe("+50");
    expect(formatQty("1234.5", "en")).toBe("1,234.5");
  });

  it("reads typed quantities (max 4 decimals, comma ok)", () => {
    expect(readQtyInput("2,5")).toBe(2.5);
    expect(readQtyInput("1.12345")).toBeNull();
    expect(readQtyInput("-3")).toBeNull();
  });
});

describe("warehouses", () => {
  it("hidden code from the name; Arabic → WH_ + random; retry tail", () => {
    expect(generateWarehouseCode("Central Store")).toBe("CENTRAL_STORE");
    expect(generateWarehouseCode("مستودع عبدون")).toMatch(/^WH_[A-Z2-9]{6}$/);
    expect(generateWarehouseCode("Central Store", 1)).toMatch(/^CENTRAL_STORE_[A-Z2-9]{4}$/);
  });

  it("branch warehouse needs a branch; parent never sends one", () => {
    expect(warehouseFormSchema.safeParse({ name: "A", type: "child", branchId: "" }).success).toBe(false);
    expect(
      toCreateWarehouseRequest({ name: " Main ", type: "parent", branchId: "b1" }, "MAIN"),
    ).toEqual({ code: "MAIN", name: "Main", warehouse_type: "parent" });
    expect(
      toCreateWarehouseRequest({ name: "Abdoun", type: "child", branchId: "b1" }, "ABDOUN"),
    ).toEqual({ code: "ABDOUN", name: "Abdoun", warehouse_type: "child", branch_id: "b1" });
  });

  it("patch only when the name changed", () => {
    expect(buildWarehousePatch({ name: "Main" }, { name: " Main " })).toEqual({});
    expect(buildWarehousePatch({ name: "Main" }, { name: "Central" })).toEqual({ name: "Central" });
  });

  it("parents first, then by branch, then by name", () => {
    const list = [
      warehouse("b", "Kitchen", { type: "child", branchId: "abdoun" }),
      warehouse("a", "Central"),
      warehouse("c", "Bar", { type: "child", branchId: "abdoun" }),
    ];
    const names = { abdoun: "Abdoun" } as Record<string, string>;

    expect(sortWarehouses(list, (id) => (id ? names[id] : "")).map((w) => w.id)).toEqual([
      "a",
      "c",
      "b",
    ]);
  });

  it("filters and counts", () => {
    const list = [
      warehouse("a", "Central"),
      warehouse("b", "Abdoun store", { type: "child", branchId: "x", status: "frozen" }),
    ];

    expect(filterWarehouses(list, { search: "abd" }).map((w) => w.id)).toEqual(["b"]);
    expect(filterWarehouses(list, { search: "", status: "frozen" })).toHaveLength(1);
    expect(countWarehouses(list)).toMatchObject({ all: 2, active: 1, frozen: 1, parent: 1, branches: 1 });
  });

  it("supply link rules: self, child → parent, duplicate", () => {
    const parent = warehouse("p", "Central");
    const child = warehouse("c", "Abdoun", { type: "child" });
    const links: SupplyLink[] = [
      { id: "l1", sourceWarehouseId: "p", targetWarehouseId: "c", priority: 1, isActive: true, createdAt: "" },
    ];

    expect(supplyLinkProblem(parent, parent, [])).toBe("self");
    expect(supplyLinkProblem(child, parent, [])).toBe("direction");
    expect(supplyLinkProblem(parent, child, links)).toBe("duplicate");
    expect(supplyLinkProblem(parent, child, [])).toBeNull();
    expect(linksOf(links, "c").suppliedBy).toHaveLength(1);
  });
});

describe("stock", () => {
  const rows: BalanceRow[] = [
    { itemId: "rice", sku: "RICE", itemName: "Rice", baseUomId: "kg", warehouseId: "w1", branchId: null, qtyOnHand: "40.0000" },
    { itemId: "oil", sku: null, itemName: "Olive oil", baseUomId: "l", warehouseId: "w1", branchId: null, qtyOnHand: "3.5000" },
    { itemId: "rice", sku: "RICE", itemName: "Rice", baseUomId: "kg", warehouseId: "w2", branchId: "b", qtyOnHand: "5.0000" },
  ];

  it("known items: one per item, A→Z", () => {
    expect(knownItemsFromBalances(rows).map((item) => item.id)).toEqual(["oil", "rice"]);
    expect(onHand(rows, "rice", "w2")).toBe(5);
    expect(onHand(rows, "rice", "missing")).toBe(0);
  });

  it("direction from the signed quantity or the type", () => {
    expect(directionOf("adjustment", "-2.0000")).toBe("out");
    expect(directionOf("receive")).toBe("in");
    expect(directionOf("waste")).toBe("out");
  });

  it("reverse only originals not yet reversed", () => {
    const movement = (id: string, reversed: string | null = null): Movement => ({
      id,
      branchId: null,
      warehouseId: "w1",
      itemId: "rice",
      type: "issue",
      qtyEntered: "1",
      uomEnteredId: "kg",
      qtySigned: "-1",
      reversedMovementId: reversed,
      sourceType: reversed ? "reversal" : "manual",
      receivedAt: "",
      createdBy: null,
    });
    const list = [movement("m1"), movement("m2", "m1"), movement("m3")];
    const reversed = reversedIdsOf(list);

    expect(canReverse(list[0], reversed)).toBe(false);
    expect(canReverse(list[1], reversed)).toBe(false);
    expect(canReverse(list[2], reversed)).toBe(true);
  });

  it("form: quantity must be a positive number, not zero; a unit is needed", () => {
    const base = { ...NEW_MOVEMENT, itemId: "rice", warehouseId: "w1", uomId: "kg" };

    expect(movementFormSchema.safeParse({ ...base, qty: "0" }).success).toBe(false);
    expect(movementFormSchema.safeParse({ ...base, qty: "abc" }).success).toBe(false);
    expect(movementFormSchema.safeParse({ ...base, qty: "2.5" }).success).toBe(true);
    expect(movementFormSchema.safeParse({ ...base, qty: "2.5", uomId: "" }).success).toBe(false);
  });

  it("signed change + request: only adjustments carry the sign; the typed unit is sent", () => {
    expect(signedChange({ type: "issue", qty: "3", adjustment: "increase" })).toBe(-3);
    expect(signedChange({ type: "adjustment", qty: "3", adjustment: "decrease" })).toBe(-3);

    /*
     * 2 cartons typed, 50 kg after the
     * server's conversion.
     */
    expect(signedChange({ type: "receive", qty: "2", adjustment: "increase" }, 50)).toBe(50);
    expect(signedChange({ type: "waste", qty: "2", adjustment: "increase" }, 50)).toBe(-50);

    expect(
      toCreateMovementRequest({
        type: "adjustment",
        itemId: "rice",
        warehouseId: "w1",
        qty: "3",
        uomId: "kg",
        adjustment: "decrease",
      }),
    ).toEqual({ item_id: "rice", warehouse_id: "w1", movement_type: "adjustment", qty: -3, uom_id: "kg" });

    expect(
      toCreateMovementRequest({
        type: "receive",
        itemId: "rice",
        warehouseId: "w1",
        qty: "2",
        uomId: "carton",
        adjustment: "decrease",
      }),
    ).toMatchObject({ movement_type: "receive", qty: 2, uom_id: "carton" });
  });
});
