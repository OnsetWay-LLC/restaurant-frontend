import { describe, expect, it } from "vitest";

import { formatQty, parseQty, readQtyInput } from "./inventory-format";

import {
  canReverse,
  directionOf,
  knownItemsFromBalances,
  mapMovement,
  movementFormSchema,
  movementTypeOf,
  NEW_MOVEMENT,
  onHand,
  reversedIdsOf,
  signedChange,
  toCreateMovementRequest,
} from "./stock/stock-logic";

import { CREATABLE_MOVEMENT_TYPES, MOVEMENT_TYPES, type BalanceRow, type Movement, type MovementDto } from "./stock/stock.types";

import {
  buildWarehousePatch,
  countWarehouses,
  filterWarehouses,
  generateWarehouseCode,
  mapWarehouse,
  pickableStorageKind,
  relocationCandidates,
  selectableWarehouses,
  sortWarehouses,
  toCreateWarehouseRequest,
  warehouseFormSchema,
} from "./warehouses/warehouse-logic";

import type { Warehouse } from "./warehouses/warehouses.types";
import { autoStoreBranch, onlyStoreOf } from "./warehouses/warehouse-logic";
import { receiveKindOf } from "./stock/stock.types";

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
  storageKind: "general",
  isSystem: false,
  isStore: false,
  archivedAt: null,
  relocationWarehouseId: null,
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

  it("branch warehouse needs a branch; parent never sends one; storage kind sent", () => {
    expect(
      warehouseFormSchema.safeParse({ name: "A", type: "child", branchId: "", storageKind: "general" })
        .success,
    ).toBe(false);
    expect(
      warehouseFormSchema.safeParse({ name: "A", type: "parent", branchId: "", storageKind: "scrap" })
        .success,
    ).toBe(false);
    expect(
      toCreateWarehouseRequest(
        { name: " Main ", type: "parent", branchId: "b1", storageKind: "general", relocationWarehouseId: "" },
        "MAIN",
      ),
    ).toEqual({ code: "MAIN", name: "Main", warehouse_type: "parent", storage_kind: "general" });
    expect(
      toCreateWarehouseRequest(
        { name: "Abdoun", type: "child", branchId: "b1", storageKind: "freezer", relocationWarehouseId: "" },
        "ABDOUN",
      ),
    ).toEqual({
      code: "ABDOUN",
      name: "Abdoun",
      warehouse_type: "child",
      branch_id: "b1",
      storage_kind: "freezer",
    });
  });

  it("patch only what changed (name, storage kind)", () => {
    expect(buildWarehousePatch({ name: "Main" }, { name: " Main " })).toEqual({});
    expect(buildWarehousePatch({ name: "Main" }, { name: "Central" })).toEqual({ name: "Central" });
    expect(
      buildWarehousePatch(
        { name: "Main", storageKind: "general" },
        { name: "Main", storageKind: "cold_storage" },
      ),
    ).toEqual({ storage_kind: "cold_storage" });
    expect(
      buildWarehousePatch({ name: "Main", storageKind: "general" }, { name: "Main", storageKind: "general" }),
    ).toEqual({});
  });

  it("system warehouses (in transit, scrap) never offered to move stock", () => {
    const list = [
      warehouse("a", "Central"),
      warehouse("t", "In transit", { isSystem: true, storageKind: "in_transit" }),
      warehouse("s", "Scrap", { isSystem: true, storageKind: "scrap" }),
    ];

    expect(selectableWarehouses(list).map((w) => w.id)).toEqual(["a"]);
    expect(
      mapWarehouse({
        id: "x",
        branch_id: null,
        code: "SYS-TRANSIT",
        name: "In transit",
        warehouse_type: "parent",
        costing_method: "weighted_average",
        status: "active",
        is_active: true,
        frozen_at: null,
        frozen_reason: null,
        frozen_by: null,
        created_at: "",
        updated_at: "",
        storage_kind: "in_transit",
        is_system: true,
      }),
    ).toMatchObject({ storageKind: "in_transit", isSystem: true, archivedAt: null });
    expect(
      mapWarehouse({
        id: "old",
        branch_id: "abdoun",
        code: "OLD",
        name: "Old store",
        warehouse_type: "child",
        costing_method: "weighted_average",
        status: "active",
        is_active: false,
        frozen_at: null,
        frozen_reason: null,
        frozen_by: null,
        created_at: "",
        updated_at: "",
        archived_at: "2026-10-20T08:00:00Z",
      }).archivedAt,
    ).toBe("2026-10-20T08:00:00Z");
    expect(pickableStorageKind("scrap")).toBe("general");
    expect(pickableStorageKind("freezer")).toBe("freezer");
  });

  it("parents first, then by branch, then by name; system ones last", () => {
    const list = [
      warehouse("t", "In transit", { isSystem: true, storageKind: "in_transit" }),
      warehouse("b", "Kitchen", { type: "child", branchId: "abdoun" }),
      warehouse("a", "Central"),
      warehouse("c", "Bar", { type: "child", branchId: "abdoun" }),
    ];
    const names = { abdoun: "Abdoun" } as Record<string, string>;

    expect(sortWarehouses(list, (id) => (id ? names[id] : "")).map((w) => w.id)).toEqual([
      "a",
      "c",
      "b",
      "t",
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
    expect(
      countWarehouses([...list, warehouse("s", "Scrap", { isSystem: true, storageKind: "scrap" })]),
    ).toMatchObject({ all: 2, active: 1 });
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
      receiveKind: null,
      supplierId: null,
      supplierName: null,
      receivedAt: "",
      createdBy: null,
      batchId: null,
      groupId: null,
      reason: null,
      unitCost: null,
      totalCost: null,
      locationId: null,
      journalEntry: null,
    });
    const list = [movement("m1"), movement("m2", "m1"), movement("m3")];
    const reversed = reversedIdsOf(list);

    expect(canReverse(list[0], reversed)).toBe(false);
    expect(canReverse(list[1], reversed)).toBe(false);
    expect(canReverse(list[2], reversed)).toBe(true);
    // A return to the supplier is undone from the purchase return.
    expect(canReverse({ ...list[2]!, type: "supplier_return" }, reversed)).toBe(false);
  });

  it("returned to supplier (2026-11): new type, and old issues from a purchase return look the same", () => {
    expect(movementTypeOf("supplier_return", "pur_return")).toBe("supplier_return");
    expect(movementTypeOf("issue", "pur_return")).toBe("supplier_return");
    expect(movementTypeOf("issue", "manual")).toBe("issue");
    expect(movementTypeOf("receive", "pur_return")).toBe("receive");
    expect(directionOf("supplier_return")).toBe("out");
    expect(MOVEMENT_TYPES).toContain("supplier_return");
    expect(CREATABLE_MOVEMENT_TYPES as readonly string[]).not.toContain("supplier_return");

    const dto: MovementDto = { id: "m1", branch_id: null, warehouse_id: "w1", item_id: "rice", movement_type: "issue", qty_entered: "2", uom_entered_id: "kg", qty_signed: "-2.0000", reversed_movement_id: null, source_type: "pur_return", server_received_at: "2026-11-01T10:00:00Z", created_at: "2026-11-01T10:00:00Z", created_by: null };

    expect(mapMovement(dto).type).toBe("supplier_return");
    expect(mapMovement({ ...dto, source_type: "manual" }).type).toBe("issue");
  });

  it("form: quantity must be a positive number, not zero; a unit is needed", () => {
    const base = {
      ...NEW_MOVEMENT,
      itemId: "rice",
      warehouseId: "w1",
      uomId: "kg",
      batchNo: "B-1",
      expiryDate: "2027-01-31",
      unitCost: "2",
      supplierId: "s1",
    };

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
        ...NEW_MOVEMENT,
        batchMode: "auto",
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
        ...NEW_MOVEMENT,
        batchNo: "B-1",
        expiryDate: "2027-01-31",
        unitCost: "2",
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

describe("relocation warehouse (weekly edits v2 §1)", () => {
  const all = [
    warehouse("main", "Main"),
    warehouse("old", "Old", { archivedAt: "2026-10-01T00:00:00Z" }),
    warehouse("transit", "In transit", { isSystem: true }),
    warehouse("cold", "Cold room"),
  ];

  it("offers open warehouses other than itself (no system ones)", () => {
    expect(relocationCandidates(all, "main").map((entry) => entry.id)).toEqual(["cold"]);
    expect(relocationCandidates(all, null).map((entry) => entry.id)).toEqual(["main", "cold"]);
  });

  it("is patched only when it changes; empty sends null", () => {
    const current = warehouse("main", "Main", { relocationWarehouseId: "cold" });

    expect(buildWarehousePatch(current, { name: "Main", relocationWarehouseId: "cold" })).toEqual({});
    expect(buildWarehousePatch(current, { name: "Main", relocationWarehouseId: "" })).toEqual({ relocation_warehouse_id: null });
    expect(buildWarehousePatch(warehouse("main", "Main"), { name: "Main", relocationWarehouseId: "cold" })).toEqual({ relocation_warehouse_id: "cold" });
  });

  it("is sent on create only when chosen, and read back", () => {
    expect(toCreateWarehouseRequest({ name: "New", type: "parent", branchId: "", storageKind: "general", relocationWarehouseId: "" }, "NEW")).not.toHaveProperty("relocation_warehouse_id");
    expect(toCreateWarehouseRequest({ name: "New", type: "parent", branchId: "", storageKind: "general", relocationWarehouseId: "cold" }, "NEW")).toMatchObject({ relocation_warehouse_id: "cold" });
  });
});

describe("branch store (2026-11-15)", () => {
  const store = warehouse("s1", "Branch store", { branchId: "b1", type: "store", isStore: true });
  const scrap = warehouse("x1", "Scrap", { branchId: "b1", isSystem: true });

  it("a branch whose only place is its store gets it without asking", () => {
    expect(onlyStoreOf([store, scrap], "b1")?.id).toBe("s1");
  });

  it("asks when the branch has a warehouse too, or no branch is chosen", () => {
    expect(onlyStoreOf([store, warehouse("w1", "Main", { branchId: "b1", type: "child" })], "b1")).toBeNull();
    expect(onlyStoreOf([store], null)).toBeNull();
    expect(onlyStoreOf([store], "b2")).toBeNull();
  });
});

describe("where incoming stock came from (2026-11-16)", () => {
  it("reads the known kinds only", () => {
    expect(receiveKindOf("opening")).toBe("opening");
    expect(receiveKindOf("supplier")).toBe("supplier");
    expect(receiveKindOf(null)).toBeNull();
    expect(receiveKindOf("other")).toBeNull();
  });
});

describe("store names in the reader's language", () => {
  it("only the automatic name is translated", () => {
    expect(autoStoreBranch({ isStore: true, name: "ستور فرع المطار" }, "فرع المطار")).toBe("فرع المطار");
    expect(autoStoreBranch({ isStore: true, name: "ستور الفرع" }, "فرع المطار")).toBe("فرع المطار");
    expect(autoStoreBranch({ isStore: true, name: "ستور المطبخ" }, "فرع المطار")).toBeNull();
    expect(autoStoreBranch({ isStore: false, name: "ستور فرع المطار" }, "فرع المطار")).toBeNull();
  });
});
