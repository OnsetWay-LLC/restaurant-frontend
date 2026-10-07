import { describe, expect, it } from "vitest";

import { daysBetween } from "../../lib/calendar-day";

import {
  buildLocationPatch,
  groupBalancesByLocation,
  isLocationCodeTaken,
  locationFormSchema,
  locationProblem,
  mapLocation,
  mapLocationBalance,
  normalizeLocationCode,
  relocationFormSchema,
  sortLocations,
  suggestLocationCode,
  toRelocationRequest,
  UNASSIGNED,
} from "./locations/locations-logic";

import type { LocationBalance } from "./locations/locations.types";

import { mapMovementGroup, NEW_MOVEMENT, toCreateMovementRequest } from "./stock/stock-logic";

const shelf = (id: string, code: string, extra = {}) => ({
  id,
  code,
  name: `Shelf ${code}`,
  ...extra,
});

describe("shelves (Inventory Completion v1.5 §1.2)", () => {
  it("label: upper-case, dashes for spaces, only A-Z 0-9 . _ -, max 30", () => {
    expect(normalizeLocationCode("a 01")).toBe("A-01");
    expect(normalizeLocationCode("t1")).toBe("T1");
    expect(normalizeLocationCode("cold.room_2")).toBe("COLD.ROOM_2");
    expect(normalizeLocationCode("رف1")).toBe("1");
    expect(normalizeLocationCode("x".repeat(40))).toHaveLength(30);
  });

  it("suggests the first free label (A-01, A-02…)", () => {
    expect(suggestLocationCode([])).toBe("A-01");
    expect(suggestLocationCode(["A-01", "a-02"])).toBe("A-03");
    expect(suggestLocationCode(["A-02"])).toBe("A-01");
  });

  it("label unique in the warehouse (same label typed in lower case too)", () => {
    const list = [shelf("1", "A-01"), shelf("2", "B-01")];

    expect(isLocationCodeTaken(list, "a-01")).toBe(true);
    expect(isLocationCodeTaken(list, "A-01", "1")).toBe(false);
    expect(isLocationCodeTaken(list, "C-01")).toBe(false);
  });

  it("A-2 before A-10", () => {
    expect(sortLocations([shelf("1", "A-10"), shelf("2", "A-2"), shelf("3", "B-1")]).map((s) => s.code)).toEqual([
      "A-2",
      "A-10",
      "B-1",
    ]);
  });

  it("form: label + name required, label characters checked", () => {
    expect(locationFormSchema.safeParse({ code: "A-01", name: "Veg" }).success).toBe(true);
    expect(locationFormSchema.safeParse({ code: "", name: "Veg" }).success).toBe(false);
    expect(locationFormSchema.safeParse({ code: "A 01", name: "Veg" }).success).toBe(false);
    expect(locationFormSchema.safeParse({ code: "A-01", name: " " }).success).toBe(false);
  });

  it("PATCH carries only what changed", () => {
    const current = { code: "A-01", name: "Veg" };

    expect(buildLocationPatch(current, { code: "a-01", name: "Veg " })).toEqual({});
    expect(buildLocationPatch(current, { code: "A-02", name: "Veg" })).toEqual({ code: "A-02" });
    expect(buildLocationPatch(current, { code: "A-01", name: "Fruit" })).toEqual({ name: "Fruit" });
  });

  it("maps the API shelf (qty only on the list)", () => {
    expect(
      mapLocation({
        id: "l1",
        warehouse_id: "w1",
        code: "T1",
        name: "Test",
        is_active: true,
        qty_on_hand: "80.0000",
        created_at: "",
        updated_at: null,
      }),
    ).toMatchObject({ warehouseId: "w1", isActive: true, qtyOnHand: "80.0000" });
  });
});

describe("stock by shelf (§1.4)", () => {
  const row = (over: Partial<LocationBalance>): LocationBalance => ({
    warehouseId: "w1",
    locationId: "a",
    locationCode: "A-01",
    locationName: "Veg",
    itemId: "i1",
    itemSku: null,
    itemName: "Tomato",
    batchId: null,
    batchNo: null,
    expiryDate: null,
    qtyOnHand: "1.0000",
    ...over,
  });

  it("one group per shelf A→Z, 'not on a shelf' last, totals added", () => {
    const groups = groupBalancesByLocation([
      row({ locationId: null, locationCode: null, locationName: null, qtyOnHand: "5" }),
      row({ locationId: "b", locationCode: "B-01", qtyOnHand: "2" }),
      row({ qtyOnHand: "3" }),
      row({ itemName: "Apple", qtyOnHand: "4" }),
    ]);

    expect(groups.map((g) => g.key)).toEqual(["a", "b", UNASSIGNED]);
    expect(groups[0].total).toBe(7);
    expect(groups[0].rows.map((r) => r.itemName)).toEqual(["Apple", "Tomato"]);
  });

  it("inside a shelf: same item → nearest expiry first", () => {
    const [group] = groupBalancesByLocation([
      row({ batchId: "b2", expiryDate: "2027-01-31" }),
      row({ batchId: "b1", expiryDate: "2026-11-01" }),
      row({ batchId: null, expiryDate: null }),
    ]);

    expect(group.rows.map((r) => r.batchId)).toEqual(["b1", "b2", null]);
  });

  it("maps null shelf / batch", () => {
    expect(
      mapLocationBalance({
        warehouse_id: "w1",
        location_id: null,
        location_code: null,
        location_name: null,
        item_id: "i1",
        item_sku: "TOM",
        item_name: "Tomato",
        batch_id: null,
        batch_no: null,
        expiry_date: null,
        qty_on_hand: "46.0000",
      }),
    ).toMatchObject({ locationId: null, batchId: null, qtyOnHand: "46.0000" });
  });
});

describe("shelf on a movement (§1.5)", () => {
  it("stock in needs a shelf unless the item has a default one there", () => {
    expect(
      locationProblem({ locationId: "", stockIn: true, hasDefault: false, warehouseHasShelves: true }),
    ).toBe("movements.form.errors.locationRequired");
    expect(
      locationProblem({ locationId: "", stockIn: true, hasDefault: true, warehouseHasShelves: true }),
    ).toBeNull();
    expect(
      locationProblem({ locationId: "a", stockIn: true, hasDefault: false, warehouseHasShelves: true }),
    ).toBeNull();
  });

  it("warehouse without shelves → its own message", () => {
    expect(
      locationProblem({ locationId: "", stockIn: true, hasDefault: false, warehouseHasShelves: false }),
    ).toBe("movements.form.errors.noShelves");
  });

  it("stock out: shelf optional (empty = every shelf)", () => {
    expect(
      locationProblem({ locationId: "", stockIn: false, hasDefault: false, warehouseHasShelves: false }),
    ).toBeNull();
  });

  it("location_id sent only when picked", () => {
    const base = {
      ...NEW_MOVEMENT,
      type: "issue" as const,
      itemId: "i1",
      warehouseId: "w1",
      qty: "2",
      uomId: "kg",
      batchMode: "auto" as const,
    };

    expect(toCreateMovementRequest(base)).not.toHaveProperty("location_id");
    expect(toCreateMovementRequest({ ...base, locationId: "a" })).toMatchObject({ location_id: "a" });
  });

  it("allocations carry the shelf", () => {
    const group = mapMovementGroup({
      movement_group_id: "g",
      movement_type: "receive",
      item_id: "i1",
      warehouse_id: "w1",
      branch_id: null,
      qty_signed_total: "5",
      allocations: [
        { movement_id: "m", batch_id: "b", batch_no: "B-1", expiry_date: null, qty_signed: "5", location_id: "a" },
      ],
      movements: [],
    });

    expect(group.allocations[0].locationId).toBe("a");
  });
});

describe("move between shelves (§1.6)", () => {
  const values = {
    itemId: "i1",
    fromLocationId: UNASSIGNED,
    toLocationId: "a",
    batchId: "",
    qty: "5",
    uomId: "kg",
    reason: "",
  };

  it("from 'not on a shelf' → from_location_id null; batch only when picked", () => {
    expect(toRelocationRequest(values, "w1")).toEqual({
      item_id: "i1",
      warehouse_id: "w1",
      from_location_id: null,
      to_location_id: "a",
      qty: 5,
      uom_id: "kg",
    });
    expect(
      toRelocationRequest({ ...values, fromLocationId: "b", batchId: "x", reason: " tidy " }, "w1"),
    ).toMatchObject({ from_location_id: "b", batch_id: "x", reason: "tidy" });
  });

  it("same shelf twice, empty or zero qty are refused", () => {
    expect(relocationFormSchema.safeParse(values).success).toBe(true);
    expect(relocationFormSchema.safeParse({ ...values, fromLocationId: "a" }).success).toBe(false);
    expect(relocationFormSchema.safeParse({ ...values, qty: "0" }).success).toBe(false);
    expect(relocationFormSchema.safeParse({ ...values, toLocationId: "" }).success).toBe(false);
  });
});

describe("calendar days", () => {
  it("whole days between two dates (no time-zone drift)", () => {
    expect(daysBetween("2026-10-01", "2026-10-15")).toBe(14);
    expect(daysBetween("2026-10-15", "2026-10-01")).toBe(-14);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  });
});
