import {
  describe,
  expect,
  it,
} from "vitest";

import {
  comboBody,
  comboProblems,
  emptyCombo,
  emptySlot,
  filterCombos,
  missingCurrencies,
  previewComboMenu,
  priceRange,
  slotProblem,
  slotSteps,
  valuesFromCombo,
  type ComboDetail,
  type ComboValues,
  type SlotValues,
} from "./combos";

const LANGS = ["ar", "en"];

function slot(patch: Partial<SlotValues> = {}): SlotValues {
  return { ...emptySlot(), names: { ar: "المشروب" }, ...patch };
}

function item(itemId: string, delta = "0", savedDelta: string | null = null) {
  return { key: `k-${itemId}`, itemId, name: itemId, delta, savedDelta };
}

function combo(patch: Partial<ComboValues> = {}): ComboValues {
  return { ...emptyCombo(), names: { ar: "وجبة" }, price: "5.5", slots: [slot({ items: [item("cola")] })], ...patch };
}

const SERVER: ComboDetail = {
  id: "c1",
  branch_id: null,
  category_id: null,
  name: "وجبة برغر",
  names: { ar: "وجبة برغر", en: "Burger meal" },
  base_price: "5.5000",
  status: "active",
  sort_order: 2,
  is_featured: true,
  badge_label: "توفير",
  currency_prices: { SAR: "20.0000" },
  channels: ["takeaway", "dine_in"],
  image_url: "/uploads/menu/combos/x.jpg",
  slots: [
    {
      id: "s2",
      combo_id: "c1",
      name: "المشروب",
      min_select: 1,
      max_select: 1,
      sort_order: 1,
      items: [{ id: "si3", combo_slot_id: "s2", item_id: "cola", item_name: "كولا", item_status: "active", price_delta: "0.0000", sort_order: 0 }],
    },
    {
      id: "s1",
      combo_id: "c1",
      name: "الطبق",
      names: { ar: "الطبق", en: "Main" },
      min_select: 1,
      max_select: 1,
      sort_order: 0,
      items: [
        { id: "si2", combo_slot_id: "s1", item_id: "daily", item_name: "طبق اليوم", item_status: "active", price_delta: "1.0000", sort_order: 1 },
        { id: "si1", combo_slot_id: "s1", item_id: "burger", item_name: "برغر", item_status: "active", price_delta: "0.0000", sort_order: 0 },
      ],
    },
  ],
};

describe("combo values from the server", () => {
  const values = valuesFromCombo(SERVER, [], "ar", (path) => `https://api${path}`);

  it("orders slots and their items, keeps names per language", () => {
    expect(values.slots.map((row) => row.id)).toEqual(["s1", "s2"]);
    expect(values.slots[0].items.map((row) => row.itemId)).toEqual(["burger", "daily"]);
    expect(values.slots[0].names).toEqual({ ar: "الطبق", en: "Main" });
    expect(values.slots[1].names).toEqual({ ar: "المشروب" });
    expect(values.slots[0].items[1]).toMatchObject({ delta: "1", savedDelta: "1" });
  });

  it("reads the old single badge as the main language, prices and channels", () => {
    expect(values.badges).toEqual({ ar: "توفير" });
    expect(values.price).toBe("5.5");
    expect(values.currencyPrices).toEqual({ SAR: "20" });
    expect(values.channels).toEqual(["dine_in", "takeaway"]);
    expect(values.image?.url).toBe("https://api/uploads/menu/combos/x.jpg");
  });
});

describe("combo checks", () => {
  it("needs a main name and a positive price", () => {
    expect(comboProblems(combo({ names: {} }), LANGS).names).toBeTruthy();
    expect(comboProblems(combo({ price: "0" }), LANGS).price).toBe("combos.errors.price");
    expect(comboProblems(combo(), LANGS)).toEqual({});
  });

  it("checks each slot: range, repeats, and enough items to publish", () => {
    expect(slotProblem(slot({ min: "2", max: "1" }), LANGS, false)).toBe("range");
    expect(slotProblem(slot({ max: "0", min: "0" }), LANGS, false)).toBe("range");
    expect(slotProblem(slot({ items: [item("a"), item("a")] }), LANGS, false)).toBe("repeated");
    expect(slotProblem(slot({ items: [item("a", "x")] }), LANGS, false)).toBe("delta");
    expect(slotProblem(slot({ min: "2", max: "3", items: [item("a")] }), LANGS, false)).toBeNull();
    expect(slotProblem(slot({ min: "2", max: "3", items: [item("a")] }), LANGS, true)).toBe("few");
    expect(slotProblem(slot({ min: "0", max: "2", items: [] }), LANGS, true)).toBe("few");
    expect(slotProblem(slot({ names: {} }), LANGS, false)).toBe("name");
  });

  it("a published combo needs at least one slot", () => {
    expect(comboProblems(combo({ slots: [] }), LANGS, true).slots).toBe("combos.errors.noSlots");
    expect(comboProblems(combo({ slots: [] }), LANGS, false).slots).toBeUndefined();
  });

  it("lists branch currencies without a price", () => {
    expect(missingCurrencies(combo({ currencyPrices: { SAR: "20" } }), ["SAR", "USD"])).toEqual(["USD"]);
  });
});

describe("price range", () => {
  it("adds the cheapest required picks and the dearest allowed ones", () => {
    const values = combo({
      price: "5",
      slots: [
        slot({ min: "1", max: "1", items: [item("a", "0"), item("b", "1.5")] }),
        slot({ min: "0", max: "2", items: [item("c", "0.5"), item("d", "1"), item("e", "0")] }),
      ],
    });

    expect(priceRange(values)).toEqual({ min: 5, max: 8 });
  });

  it("counts a cheaper (negative) pick", () => {
    expect(priceRange(combo({ price: "5", slots: [slot({ min: "0", max: "1", items: [item("a", "-1")] })] }))).toEqual({ min: 4, max: 5 });
  });

  it("has no range without a price", () => {
    expect(priceRange(combo({ price: "" }))).toBeNull();
  });
});

describe("request bodies", () => {
  it("a new combo is sent whole, as a draft, with its slots", () => {
    const body = comboBody(combo({ categoryId: "cat", branchId: "b1", slots: [slot({ items: [item("cola", "0.5")] })] }), true);

    expect(body).toMatchObject({
      names: { ar: "وجبة" },
      category_id: "cat",
      branch_id: "b1",
      base_price: 5.5,
      status: "draft",
      slots: [{ names: { ar: "المشروب" }, min_select: 1, max_select: 1, sort_order: 0, items: [{ item_id: "cola", price_delta: 0.5, sort_order: 0 }] }],
    });
    expect(body).not.toHaveProperty("sku");
    expect(body).not.toHaveProperty("default_tax_group_code");
  });

  it("an edit sends only changes, clears emptied texts and prices", () => {
    const values = valuesFromCombo(SERVER, [], "ar", (path) => path);
    const body = comboBody({ ...values, names: { ar: "وجبة برغر", en: "" }, currencyPrices: { SAR: "" }, badges: { ar: "" } }, false);

    expect(body.names).toEqual({ en: "" });
    expect(body.currency_prices).toEqual({ SAR: null });
    expect(body.badge_labels).toEqual({ ar: "" });
    expect(body).not.toHaveProperty("channels");
    expect(body).not.toHaveProperty("slots");
    expect(body).not.toHaveProperty("status");
    expect(body.category_id).toBeNull();
  });
});

describe("slot steps on edit", () => {
  it("adds before removing, and replaces a changed difference", () => {
    const values = valuesFromCombo(SERVER, [], "ar", (path) => path);
    const [main, drink] = values.slots;
    const edited: Pick<ComboValues, "slots" | "removedSlotIds"> = {
      slots: [
        { ...main, max: "2", items: [{ ...main.items[0] }, { ...main.items[1], delta: "1.5" }, item("salad", "0.75")] },
        { ...slot({ names: { ar: "حلى" } }), items: [item("cake")] },
      ],
      removedSlotIds: [drink.id!],
    };

    expect(slotSteps(edited)).toEqual([
      { kind: "patch-slot", slotKey: main.key, slotId: "s1", body: { max_select: 2 } },
      { kind: "add-item", slotKey: main.key, slotId: "s1", itemKey: "k-salad", body: { item_id: "salad", price_delta: 0.75, sort_order: 2 } },
      { kind: "add-slot", slotKey: edited.slots[1].key, body: { names: { ar: "حلى" }, min_select: 1, max_select: 1, sort_order: 1, items: [{ item_id: "cake", price_delta: 0, sort_order: 0 }] } },
      { kind: "remove-slot", slotId: "s2" },
      { kind: "remove-item", slotKey: main.key, slotId: "s1", itemId: "daily" },
      { kind: "add-item", slotKey: main.key, slotId: "s1", itemKey: main.items[1].key, body: { item_id: "daily", price_delta: 1.5, sort_order: 1 } },
    ]);
  });

  it("removes items taken out of a saved slot; nothing when unchanged", () => {
    const values = valuesFromCombo(SERVER, [], "ar", (path) => path);

    expect(slotSteps(values)).toEqual([]);

    const [main] = values.slots;

    expect(slotSteps({ slots: [{ ...main, items: [main.items[0]] }, values.slots[1]], removedSlotIds: [] })).toEqual([{ kind: "remove-item", slotKey: main.key, slotId: "s1", itemId: "daily" }]);
  });
});

describe("list and preview", () => {
  it("finds combos by a name in any language", () => {
    expect(filterCombos([SERVER], "burger").map((row) => row.id)).toEqual(["c1"]);
    expect(filterCombos([SERVER], "pizza")).toEqual([]);
  });

  it("previews the combo in the guest menu shape", () => {
    const menu = previewComboMenu(combo({ badges: { ar: "جديد" } }), LANGS, "JOD");

    expect(menu.categories).toEqual([]);
    expect(menu.combos[0]).toMatchObject({ price: "5.5", badge_label: "جديد", available: true });
    expect(menu.combos[0].slots[0].items[0]).toMatchObject({ item_id: "cola", price_delta: "0", modifier_groups: [] });
  });
});
