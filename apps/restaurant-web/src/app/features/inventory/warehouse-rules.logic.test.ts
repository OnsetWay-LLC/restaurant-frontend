import { describe, expect, it } from "vitest";

import {
  buildRulesPatch,
  isGrantValid,
  isRestricted,
  mapAllowedItems,
  mapGrant,
  mapOccupancy,
  mapRules,
  rulesToForm,
  toCreateGrant,
  validateGrantForm,
  validateRulesForm,
} from "./warehouses/warehouse-rules-logic";

const rules = mapRules({
  temp_min: "2.00",
  temp_max: "8.00",
  max_capacity: null,
  capacity_unit_id: null,
  allowed_items_mode: "off",
  allow_negative_stock: true,
});

describe("warehouse rules (W4 §8)", () => {
  it("an untouched form sends nothing", () => {
    expect(rules.tempMin).toBe("2");
    expect(buildRulesPatch(rules, rulesToForm(rules))).toEqual({});
  });

  it("temperatures go together; clearing sends nulls", () => {
    const form = rulesToForm(rules);

    expect(buildRulesPatch(rules, { ...form, tempMax: "6" })).toEqual({ temp_min: 2, temp_max: 6 });
    expect(buildRulesPatch(rules, { ...form, tempMin: "", tempMax: "" })).toEqual({ temp_min: null, temp_max: null });
  });

  it("capacity goes with its unit; clearing clears the unit", () => {
    const form = rulesToForm(rules);
    const withCapacity = { ...rules, maxCapacity: "500", capacityUnitId: "kg" };

    expect(buildRulesPatch(rules, { ...form, maxCapacity: "500", capacityUnitId: "kg" })).toEqual({ max_capacity: 500, capacity_unit_id: "kg" });
    expect(buildRulesPatch(withCapacity, { ...rulesToForm(withCapacity), maxCapacity: "" })).toEqual({ max_capacity: null, capacity_unit_id: null });
  });

  it("checks temperatures, capacity and strict mode", () => {
    const form = rulesToForm(rules);

    expect(validateRulesForm(form, 0)).toEqual({});
    expect(validateRulesForm({ ...form, tempMax: "" }, 0).tempMax).toBe("warehouseRules.errors.tempIncomplete");
    expect(validateRulesForm({ ...form, tempMin: "8" }, 0).tempMax).toBe("warehouseRules.errors.tempRange");
    expect(validateRulesForm({ ...form, tempMin: "-18", tempMax: "-12" }, 0)).toEqual({});
    expect(validateRulesForm({ ...form, tempMin: "abc" }, 0).tempMin).toBe("warehouseRules.errors.number");
    expect(validateRulesForm({ ...form, maxCapacity: "100" }, 0).capacityUnitId).toBe("warehouseRules.errors.unitRequired");
    expect(validateRulesForm({ ...form, maxCapacity: "0", capacityUnitId: "kg" }, 0).maxCapacity).toBe("warehouseRules.errors.capacity");
    expect(validateRulesForm({ ...form, allowedItemsMode: "strict" }, 0).allowedItemsMode).toBe("warehouseRules.errors.strictEmpty");
    expect(validateRulesForm({ ...form, allowedItemsMode: "strict" }, 3)).toEqual({});
  });

  it("negative stock defaults to allowed", () => {
    expect(mapRules({ temp_min: null, temp_max: null, max_capacity: null, capacity_unit_id: null, allowed_items_mode: "off" } as never).allowNegativeStock).toBe(true);
  });

  it("reads allowed items in any of the list shapes", () => {
    expect(mapAllowedItems([{ item_id: "oil", item_name: "Oil" }])).toEqual([{ itemId: "oil", name: "Oil" }]);
    expect(mapAllowedItems({ items: [{ id: "rice" }] })).toEqual([{ itemId: "rice", name: null }]);
    expect(mapAllowedItems({ item_ids: ["salt"] })).toEqual([{ itemId: "salt", name: null }]);
  });

  it("occupancy: percent as a number, defaults when not set", () => {
    const occupancy = mapOccupancy({
      max_capacity: "500.0000",
      capacity_unit_id: "kg",
      occupied: "420.0000",
      occupancy_percent: "84.00",
      status: "warning",
      items_counted: 12,
      items_not_convertible: 1,
    });

    expect(occupancy.percent).toBe(84);
    expect(occupancy.status).toBe("warning");
    expect(
      mapOccupancy({
        max_capacity: null,
        capacity_unit_id: null,
        occupied: null,
        occupancy_percent: null,
        status: "not_configured",
        items_counted: null,
        items_not_convertible: null,
      }).percent,
    ).toBeNull();
  });
});

describe("warehouse access grants (W4 §8)", () => {
  const now = new Date("2026-11-09T10:00:00Z");
  const grant = (expires_at: string | null) =>
    mapGrant({ id: "g1", user_id: "u1", full_name: "Sara", access_level: "operate", expires_at });

  it("one valid grant makes the warehouse restricted", () => {
    expect(isRestricted([], now)).toBe(false);
    expect(isRestricted([grant("2026-11-01T00:00:00Z")], now)).toBe(false);
    expect(isRestricted([grant(null)], now)).toBe(true);
    expect(isGrantValid(grant("2026-11-10T00:00:00Z"), now)).toBe(true);
    expect(grant(null).userName).toBe("Sara");
  });

  it("needs a person; the end must be after today", () => {
    expect(validateGrantForm({ userId: "", level: "view", expiresOn: "" }, "2026-11-09")).toEqual({ userId: "warehouseAccess.errors.userRequired" });
    expect(validateGrantForm({ userId: "u1", level: "view", expiresOn: "2026-11-09" }, "2026-11-09").expiresOn).toBe(
      "warehouseAccess.errors.expiryFuture",
    );
    expect(toCreateGrant({ userId: "u1", level: "operate", expiresOn: "" })).toEqual({ user_id: "u1", access_level: "operate" });
    expect(toCreateGrant({ userId: "u1", level: "view", expiresOn: "2026-12-01" }).expires_at).toBe(new Date("2026-12-01T23:59:59").toISOString());
  });
});
