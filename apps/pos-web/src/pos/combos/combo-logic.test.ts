import {
  describe,
  expect,
  it,
} from "vitest";

import type {
  ComboView,
} from "@onsetway/menu-renderer";

import {
  COMBO_SALE_SUPPORTED,
  comboFromPrice,
  comboUnavailableKey,
  matchCombos,
} from "./combo-logic";

function combo(patch: Partial<ComboView> = {}): ComboView {
  return {
    kind: "combo",
    id: "c1",
    name: "Burger meal",
    description: "with fries",
    imageUrl: null,
    imageUrls: [],
    available: true,
    unavailableReason: null,
    badge: null,
    featured: false,
    calories: null,
    allergens: [],
    art: null,
    price: 55_000n,
    slots: [
      {
        id: "s1",
        name: "Drink",
        min: 1,
        max: 1,
        items: [
          { itemId: "a", name: "Cola", delta: 5_000n, available: true, groups: [] },
          { itemId: "b", name: "Water", delta: 0n, available: false, groups: [] },
          { itemId: "c", name: "Juice", delta: 10_000n, available: true, groups: [] },
        ],
      },
      { id: "s2", name: "Side", min: 0, max: 2, items: [{ itemId: "d", name: "Fries", delta: 7_500n, available: true, groups: [] }] },
    ],
    ...patch,
  };
}

describe("combos at the till", () => {
  it("can't be added to an order (lines take items only)", () => {
    expect(COMBO_SALE_SUPPORTED).toBe(false);
  });

  it("from price adds the cheapest available required picks", () => {
    expect(comboFromPrice(combo())).toBe(60_000n);
    expect(comboFromPrice(combo({ price: null }))).toBeNull();
  });

  it("explains why a combo is unavailable", () => {
    expect(comboUnavailableKey(combo())).toBeNull();
    expect(comboUnavailableKey(combo({ available: false, unavailableReason: "slot_unavailable" }))).toBe("combos.unavailable.slot_unavailable");
    expect(comboUnavailableKey(combo({ available: false }))).toBe("menu.unavailable");
  });

  it("finds combos by name or description", () => {
    expect(matchCombos([combo()], "fries")).toHaveLength(1);
    expect(matchCombos([combo()], "pizza")).toHaveLength(0);
    expect(matchCombos([combo()], " ")).toHaveLength(1);
  });
});
