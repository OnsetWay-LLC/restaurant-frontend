import {
  describe,
  expect,
  it,
} from "vitest";

import {
  moveCategory,
  parentChoices,
  type Category,
} from "./categories/categories";

import {
  canPublish,
  checklist,
  emptyItem,
  itemBody,
  itemProblems,
  moveToCover,
  pendingBody,
  previewMenu,
  scheduleToEdit,
  valuesFromItem,
  type ItemValues,
  type MenuItemDetail,
  type PendingImage,
} from "./items/items";

import {
  channelRows,
  futureIso,
  priceProblem,
} from "./items/item-extras";

import {
  hasItems,
} from "../settings/menu-branding/components/use-sample-menu";

import {
  imageProblem,
  namesBody,
  namesError,
  pickName,
  rowsFromWindows,
  scheduleProblem,
  windowsFromRows,
} from "./menu-common";

import {
  createBody,
  editPlan,
  groupProblem,
  groupValues,
  newOption,
  type GroupValues,
  type ModifierGroup,
} from "./modifiers/modifiers";

const cat = (id: string, patch: Partial<Category> = {}): Category => ({ id, branch_id: null, parent_category_id: null, name: id, level: 1, sort_order: 0, status: "active", item_count: 0, children: [], ...patch });

describe("names per menu language (v2.0 §1.3)", () => {
  it("shows the reader's language, then the main one", () => {
    expect(pickName({ name: "x", names: { ar: "برجر", en: "Burger" } }, "en", "ar")).toBe("Burger");
    expect(pickName({ name: "x", names: { ar: "برجر" } }, "de", "ar")).toBe("برجر");
    expect(pickName({ name: "x" }, "de")).toBe("x");
  });

  it("requires the main language only", () => {
    expect(namesError({ en: "Burger" }, ["ar", "en"], 120)).toBe("shared.errors.primaryName");
    expect(namesError({ ar: "برجر" }, ["ar", "en"], 120)).toBeNull();
    expect(namesError({ ar: "x".repeat(121) }, ["ar"], 120)).toBe("shared.errors.tooLong");
  });

  it("a new row sends what's filled; an edit only what changed", () => {
    expect(namesBody({ ar: " برجر ", en: "" })).toEqual({ ar: "برجر" });
    expect(namesBody({ ar: "برجر", en: "" }, { ar: "برجر", en: "Burger" })).toEqual({ en: "" });
  });
});

describe("images", () => {
  it("takes png, jpeg and webp up to 5 MB", () => {
    expect(imageProblem({ type: "image/png", size: 100 })).toBeNull();
    expect(imageProblem({ type: "image/gif", size: 100 })).toBe("shared.errors.imageType");
    expect(imageProblem({ type: "image/png", size: 6 * 1024 * 1024 })).toBe("shared.errors.imageSize");
  });
});

describe("schedule", () => {
  it("groups days with the same time, and back", () => {
    const rows = rowsFromWindows([
      { day_of_week: 1, start_time: "10:00", end_time: "22:00" },
      { day_of_week: 0, start_time: "10:00", end_time: "22:00" },
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.days).toEqual([0, 1]);
    expect(windowsFromRows(rows)).toHaveLength(2);
  });

  it("an end before the start runs past midnight", () => {
    expect(windowsFromRows([{ key: "k", days: [4], start: "22:00", end: "02:00" }])).toEqual([{ day_of_week: 4, start_time: "22:00", end_time: "02:00", crosses_midnight: true }]);
  });

  it("wants days and real times", () => {
    expect(scheduleProblem([{ key: "k", days: [], start: "10:00", end: "22:00" }])).toBe("shared.errors.noDays");
    expect(scheduleProblem([{ key: "k", days: [1], start: "25:00", end: "22:00" }])).toBe("shared.errors.time");
    expect(scheduleProblem([])).toBeNull();
  });
});

describe("categories (§3)", () => {
  const tree = [
    cat("a", { sort_order: 0, children: [cat("a1", { parent_category_id: "a", level: 2, children: [cat("a11", { parent_category_id: "a1", level: 3 })] })] }),
    cat("b", { sort_order: 1, status: "inactive" }),
    cat("c", { sort_order: 2, branch_id: "x" }),
  ];

  it("moves among its siblings only", () => {
    expect(moveCategory(tree, "c", -1)).toEqual([{ id: "a", sort_order: 0 }, { id: "c", sort_order: 1 }, { id: "b", sort_order: 2 }]);
    expect(moveCategory(tree, "a", -1)).toBeNull();
    expect(moveCategory(tree, "a1", 1)).toBeNull();
  });

  it("a parent is active, under level 3, and the right branch", () => {
    expect(parentChoices(tree, null).map((row) => row.id)).toEqual(["a", "a1"]);
    expect(parentChoices(tree, "x").map((row) => row.id)).toEqual(["a", "a1", "c"]);
  });
});

describe("add-on groups (§5)", () => {
  const option = (names = { ar: "صغير" }) => ({ ...newOption(), names });
  const values: GroupValues = { names: { ar: "الحجم" }, min: "1", max: "1", required: true, active: true, options: [option()] };

  it("checks the rules", () => {
    expect(groupProblem(values, ["ar"])).toBeNull();
    expect(groupProblem({ ...values, min: "2" }, ["ar"])).toBe("modifiers.errors.range");
    expect(groupProblem({ ...values, min: "0" }, ["ar"])).toBe("modifiers.errors.required");
    expect(groupProblem({ ...values, options: [] }, ["ar"])).toBe("modifiers.errors.noOptions");
    expect(groupProblem({ ...values, max: "2", min: "1" }, ["ar"])).toBe("modifiers.errors.maxOptions");
    expect(groupProblem({ ...values, options: [{ ...option(), isDefault: true }, { ...option(), isDefault: true }] }, ["ar"])).toBe("modifiers.errors.defaults");
  });

  it("a price may be negative, but must be a number", () => {
    expect(groupProblem({ ...values, options: [{ ...option(), price: "-0.5" }] }, ["ar"])).toBeNull();
    expect(groupProblem({ ...values, options: [{ ...option(), price: "abc" }] }, ["ar"])).toBe("modifiers.errors.price");
  });

  it("new groups send numbers and order", () => {
    expect(createBody({ ...values, options: [{ ...option(), price: "0,5" }] }).options).toEqual([{ names: { ar: "صغير" }, price_delta: 0.5, is_default: false, sort_order: 0 }]);
  });

  const group: ModifierGroup = {
    id: "g",
    name: "الحجم",
    names: { ar: "الحجم" },
    min_select: 0,
    max_select: 1,
    is_required: false,
    status: "active",
    options: [
      { id: "o1", name: "a", names: { ar: "a" }, price_delta: "0.0000", is_default: true, sort_order: 0, status: "active" },
      { id: "o2", name: "b", names: { ar: "b" }, price_delta: "1.0000", is_default: false, sort_order: 1, status: "active" },
    ],
  };

  it("an edit sends only what changed", () => {
    const start = groupValues(group, "ar");

    expect(editPlan(start, group, "ar")).toEqual({ group: null, added: [], changed: [] });

    const plan = editPlan({ ...start, max: "2", options: [start.options[0]!, { ...start.options[1]!, price: "2" }, option()] }, group, "ar");

    expect(plan.group).toEqual({ max_select: 2 });
    expect(plan.changed).toEqual([{ id: "o2", body: { price_delta: 2 } }]);
    expect(plan.added).toHaveLength(1);
  });

  it("turning a default off goes first, so the limit holds on the way", () => {
    const start = groupValues(group, "ar");
    const plan = editPlan({ ...start, options: [{ ...start.options[1]!, isDefault: true }, { ...start.options[0]!, isDefault: false }] }, group, "ar");

    expect(plan.changed[0]?.body.is_default).toBe(false);
  });
});

describe("items (§4)", () => {
  const good: ItemValues = { ...emptyItem(), names: { ar: "برغر" }, categoryId: "c", price: "3.5" };

  it("wants a name, a category and a real price", () => {
    expect(itemProblems(good, ["ar"])).toEqual({});
    expect(itemProblems(emptyItem(), ["ar"])).toMatchObject({ names: "shared.errors.primaryName", category: "items.errors.category", price: "items.errors.price" });
    expect(itemProblems({ ...good, price: "0" }, ["ar"]).price).toBe("items.errors.price");
    expect(itemProblems({ ...good, sku: "a b" }, ["ar"]).sku).toBe("items.errors.sku");
    expect(itemProblems({ ...good, calories: "20001" }, ["ar"]).calories).toBe("items.errors.calories");
  });

  it("an open price replaces the base price and needs limits in order", () => {
    const open = { ...good, isOpenPrice: true, price: "" };

    expect(itemProblems(open, ["ar"]).range).toBe("items.errors.limits");
    expect(itemProblems({ ...open, min: "5", max: "1" }, ["ar"]).range).toBe("items.errors.range");
    expect(itemProblems({ ...open, min: "1", max: "5" }, ["ar"])).toEqual({});
    expect(itemBody({ ...open, min: "1", max: "5" }, true)).toMatchObject({ is_open_price: true, min_amount: 1, max_amount: 5 });
    expect(itemBody({ ...open, min: "1", max: "5" }, true)).not.toHaveProperty("base_price");
  });

  it("barcodes are valid and don't repeat", () => {
    const row = { key: "a", barcode: "123", type: "other" as const, isPrimary: true, saved: false };

    expect(itemProblems({ ...good, barcodes: [{ ...row, barcode: "1" }] }, ["ar"]).barcodes).toBe("items.errors.barcode");
    expect(itemProblems({ ...good, barcodes: [row, { ...row, key: "b" }] }, ["ar"]).barcodes).toBe("items.errors.barcodeRepeated");
  });

  it("publishing needs only the required rows, and each extra currency", () => {
    expect(canPublish(checklist(good, ["ar"], []))).toBe(true);
    expect(canPublish(checklist(emptyItem(), ["ar"], []))).toBe(false);
    expect(canPublish(checklist(good, ["ar"], ["SAR"]))).toBe(false);
    expect(canPublish(checklist({ ...good, currencyPrices: { SAR: "17.5" } }, ["ar"], ["SAR"]))).toBe(true);
    expect(checklist(good, ["ar"], [])).toHaveLength(8);
  });

  it("what isn't in the contract stays out of the item's body", () => {
    const body = itemBody(good, true);

    expect(body).not.toHaveProperty("channels");
    expect(body).not.toHaveProperty("builder");
    expect(pendingBody({ ...good, builder: "burger", channels: ["kiosk"] })).toEqual({ channels: ["kiosk"], builder: "burger" });
    expect(pendingBody(good).builder).toBeNull();
  });

  it("the cover is the first picture", () => {
    const image = (key: string) => ({ key }) as PendingImage;

    expect(moveToCover([image("a"), image("b"), image("c")], "c").map((row) => row.key)).toEqual(["c", "a", "b"]);
  });

  it("the preview is the item as a guest gets it", () => {
    const menu = previewMenu({ ...good, featured: true }, { languages: ["ar"], currency: "JOD", categoryName: "برغر", groups: [] });
    const item = menu.categories[0]?.items[0];

    expect(item).toMatchObject({ name: "برغر", price: "3.5", is_featured: true, is_open_price: false, available: true });
  });
});

describe("an item the server has (§4, §6–§8)", () => {
  const detail = {
    id: "i1", branch_id: null, category_id: "c", name: "برغر", names: { ar: "برغر", en: "Burger" }, descriptions: { ar: "لذيذ" }, sku: "B-1",
    base_price: "3.5000", is_open_price: false, min_amount: null, max_amount: null, default_tax_group_code: "STD", status: "active", sort_order: 2,
    is_featured: true, badge_label: "جديد", calories: 600, allergens: ["gluten"], has_image: true, image_url: "/a.jpg",
    images: [{ id: "p2", image_url: "/b.jpg", sort_order: 1, is_primary: false }, { id: "p1", image_url: "/a.jpg", sort_order: 0, is_primary: true }],
    barcodes: [{ id: "b1", barcode: "123456", barcode_type: "ean13", is_primary: true }],
    modifier_groups: [], currency_prices: { SAR: "17.5000" },
  } as unknown as MenuItemDetail;

  it("fills the form, cover first and prices plain", () => {
    const values = valuesFromItem(detail, [{ day_of_week: 1, start_time: "10:00", end_time: "12:00" }], (path) => `http://x${path}`);

    expect(values).toMatchObject({ id: "i1", price: "3.5", taxCode: "STD", sortOrder: "2", badge: "جديد", calories: "600", currencyPrices: { SAR: "17.5" }, scheduleSaved: true });
    expect(values.images.map((row) => row.id)).toEqual(["p1", "p2"]);
    expect(values.images[0]?.url).toBe("http://x/a.jpg");
    expect(values.barcodes[0]).toMatchObject({ saved: true, id: "b1" });
    expect(values.schedule[0]?.days).toEqual([1]);
  });

  it("an edit sends only changed names and clears emptied ones", () => {
    const values = valuesFromItem(detail, [], (path) => path);
    const body = itemBody({ ...values, names: { ar: "برغر", en: "" }, currencyPrices: { SAR: "" } }, false);

    expect(body.names).toEqual({ en: "" });
    expect(body).not.toHaveProperty("descriptions");
    expect(body.currency_prices).toEqual({ SAR: null });
    expect(body).not.toHaveProperty("branch_id");
    expect(itemBody(values, false)).not.toHaveProperty("names");
  });

  it("edits the item's own hours, not its category's", () => {
    const window = { day_of_week: 0, start_time: "09:00", end_time: "10:00" };

    expect(scheduleToEdit({ windows: [window], source: "category" })).toEqual([]);
    expect(scheduleToEdit({ windows: [window], source: "general" })).toEqual([window]);
    expect(scheduleToEdit({ windows: [window], general_windows: [] })).toEqual([]);
  });

  it("lists every channel and checks prices", () => {
    const rows = channelRows({ item_id: "i1", is_open_price: false, base_price: "3.5000", channels: [{ channel: "delivery", price: "4.0000", effective_price: "4.0000" }], branch_overrides: [] });

    expect(rows).toHaveLength(6);
    expect(rows.find((row) => row.channel === "delivery")?.price).toBe("4.0000");
    expect(rows.find((row) => row.channel === "kiosk")).toMatchObject({ price: null, effective_price: "3.5000" });
    expect(priceProblem("0")).toBe("items.errors.price");
    expect(priceProblem("2,5")).toBeNull();
  });

  it("a back-on-sale time must be in the future", () => {
    const now = new Date("2026-11-02T10:00:00Z");

    expect(futureIso("2026-11-01T10:00", now)).toBeNull();
    expect(futureIso("2026-12-01T10:00", now)).not.toBeNull();
    expect(futureIso("", now)).toBeNull();
  });

  it("the branding preview uses real items only when there are some", () => {
    const category = { items: [], children: [] } as unknown as MenuItemDetail;

    expect(hasItems({ categories: [category] } as never)).toBe(false);
    expect(hasItems({ categories: [{ items: [], children: [{ items: [{}], children: [] }] }] } as never)).toBe(true);
    expect(hasItems(null)).toBe(false);
  });
});
