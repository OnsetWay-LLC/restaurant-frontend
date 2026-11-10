import { describe, expect, it } from "vitest";

import {
  reasonText,
} from "../digital/digital-logic";

import {
  formatMenuPrice,
  formatPriceDelta,
  toUnits,
} from "./money";

import {
  badgeText,
  buildMenuView,
  directionOf,
  layerCount,
} from "./menu-model";

import type {
  ComboView,
  ItemView,
} from "./menu-model";

import {
  createSampleMenu,
} from "./sample-menu";

import {
  cartReducer,
  cartTotals,
  comboGroups,
  defaultSelection,
  EMPTY_CART,
  lineKey,
  pickedOptions,
  selectionProblems,
  toggleOption,
  unitPrice,
} from "../cart/cart";

import {
  itemHeight,
  paginate,
  printLayout,
  withMeasured,
} from "../print/paginate";

import {
  qrPath,
} from "../print/qr";

const menu = createSampleMenu({ menuLanguages: ["ar", "en"], currencyCode: "JOD" });

describe("menu prices", () => {
  it("reads 4-decimal strings without floats", () => {
    expect(toUnits("3.5000")).toBe(35000n);
    expect(toUnits("0.25")).toBe(2500n);
    expect(toUnits("-1")).toBe(-10000n);
    expect(toUnits("abc")).toBeNull();
    expect(toUnits(null)).toBeNull();
  });

  it("prints like a menu: no needless decimals, Latin digits", () => {
    expect(formatMenuPrice("3.0000", "USD", "en")).toBe("$3");
    expect(formatMenuPrice("1.7500", "USD", "en")).toBe("$1.75");
    expect(formatMenuPrice("2.5000", "USD", "en")).toBe("$2.50");
    expect(formatMenuPrice("1.7500", "JOD", "ar")).toMatch(/1[.,٫]75/);
    expect(formatMenuPrice("1.7500", "JOD", "ar")).not.toMatch(/[٠-٩]/);
    expect(formatMenuPrice(null, "JOD", "en")).toBe("");
  });

  it("shows add-on differences with a sign", () => {
    expect(formatPriceDelta(5000n, "USD", "en")).toBe("+$0.50");
    expect(formatPriceDelta(-5000n, "USD", "en")).toBe("−$0.50");
    expect(formatPriceDelta(0n, "USD", "en")).toBe("");
  });
});

describe("menu view", () => {
  it("picks the reader's language and direction", () => {
    const ar = buildMenuView(menu, "ar");
    const en = buildMenuView(menu, "en");

    expect(ar.dir).toBe("rtl");
    expect(en.dir).toBe("ltr");
    expect(ar.sections[0].name).toBe("القهوة");
    expect(en.sections[0].name).toBe("Coffee");
    expect(en.sections[0].items[0].price).toBe(17500n);
    expect(en.sections[0].art).toBe("coffee");
    expect(directionOf("he-IL")).toBe("rtl");
  });

  it("flattens sub-categories under their parent's name", () => {
    const nested = structuredClone(menu);
    const drinks = nested.categories[1];

    nested.categories[0].children = [{ ...drinks, id: "hot-sub", items: drinks.items.slice(0, 1), children: [] }];

    const view = buildMenuView(nested, "en");
    const sub = view.sections.find((section) => section.id === "hot-sub");

    expect(sub?.parentName).toBe("Coffee");
  });

  it("keeps sold-out items greyed on screen, drops them on paper", () => {
    const soldOut = structuredClone(menu);

    soldOut.categories[0].items[0].available = false;
    soldOut.categories[0].items[0].unavailable_reason = "suspended";

    expect(buildMenuView(soldOut, "en").sections[0].items[0].available).toBe(false);
    expect(buildMenuView(soldOut, "en", { includeUnavailable: false }).sections[0].items).toHaveLength(3);
  });

  it("collects featured items and combos", () => {
    const view = buildMenuView(menu, "en");

    expect(view.featured[0].kind).toBe("combo");
    expect(view.featured.map((entry) => entry.name)).toContain("Classic beef burger");
  });
  it("shows the badge in the reader's language (M1 v2.1 §3.2)", () => {
    const en = buildMenuView(menu, "en");
    const ar = buildMenuView(menu, "ar");

    const badgeOf = (view: typeof en) => view.sections.flatMap((section) => section.items).find((item) => item.id === "sample-cappuccino")?.badge;

    expect(badgeOf(en)).toBe("Bestseller");
    expect(badgeOf(ar)).toBe("الأكثر مبيعًا");
    expect(en.combos[0].badge).toBe("Save 1.5");
    expect(badgeText({ badge_labels: { ar: "جديد" }, badge_label: "جديد" }, "en", ["ar", "en"])).toBe("جديد");
    expect(badgeText({ badge_labels: null, badge_label: "قديم" }, "en", ["ar"])).toBe("قديم");
    expect(badgeText({ badge_labels: {}, badge_label: null }, "en", ["ar"])).toBeNull();
  });

  it("repeats a layer 1 to 5 times (M1 v2.1 §3.5)", () => {
    expect(layerCount(null)).toBe(1);
    expect(layerCount(5)).toBe(5);
    expect(layerCount(9)).toBe(5);
    expect(layerCount(0)).toBe(1);
    expect(layerCount(2.5)).toBe(1);
  });
});

describe("choosing add-ons", () => {
  const view = buildMenuView(menu, "en");
  const cappuccino = view.sections[0].items[1] as ItemView;
  const burger = view.sections[2].items[0] as ItemView;
  const combo = view.combos[0] as ComboView;

  it("opens with the defaults ticked", () => {
    expect(defaultSelection(cappuccino)).toEqual({ "sample-group-size": ["sample-size-m"] });
  });

  it("one-choice groups switch, many-choice groups tick up to the max", () => {
    let selection = defaultSelection(burger);

    selection = toggleOption(burger.groups, selection, "sample-group-doneness", "sample-done-well");
    expect(selection["sample-group-doneness"]).toEqual(["sample-done-well"]);

    // required one-choice group: tapping the picked one keeps it
    selection = toggleOption(burger.groups, selection, "sample-group-doneness", "sample-done-well");
    expect(selection["sample-group-doneness"]).toEqual(["sample-done-well"]);

    for (const id of ["sample-extra-cheese", "sample-extra-jalapeno", "sample-extra-no-onion"]) {
      selection = toggleOption(burger.groups, selection, "sample-group-extras", id);
    }

    expect(selection["sample-group-extras"]).toHaveLength(3);
    selection = toggleOption(burger.groups, selection, "sample-group-extras", "sample-extra-cheese");
    expect(selection["sample-group-extras"]).toHaveLength(2);
  });

  it("waits for required choices and prices the unit", () => {
    expect(selectionProblems(burger.groups, {})).toEqual(["sample-group-doneness"]);

    const selection = toggleOption(burger.groups, defaultSelection(burger), "sample-group-extras", "sample-extra-cheese");

    expect(selectionProblems(burger.groups, selection)).toEqual([]);
    expect(unitPrice(burger, burger.groups, selection)).toBe(65000n + 5000n);
    expect(pickedOptions(burger.groups, selection).map((option) => option.name)).toEqual(["Medium", "Extra cheese"]);
  });

  it("a combo: slots are groups, the picked burger brings its add-ons", () => {
    let selection = defaultSelection(combo);

    // single-choice burger slot ticked for the guest, its default doneness too
    expect(selection["sample-slot-burger"]).toEqual(["sample-classic-burger"]);

    const groups = comboGroups(combo, selection);

    expect(groups.map((group) => group.name)).toEqual(["Burger", "Doneness", "Extras", "Drink"]);
    expect(selectionProblems(groups, selection)).toEqual(["sample-slot-drink"]);

    selection = toggleOption(groups, selection, "sample-slot-drink", "sample-iced-latte");

    expect(selectionProblems(comboGroups(combo, selection), selection)).toEqual([]);
    // 8.50 + iced latte upgrade 0.50
    expect(unitPrice(combo, comboGroups(combo, selection), selection)).toBe(90000n);
  });
});

describe("cart", () => {
  const line = (itemId: string, qty: number, optionId?: string) => ({
    itemId,
    kind: "item" as const,
    name: itemId,
    unitPrice: 20000n,
    options: optionId ? [{ groupId: "g", optionId, name: optionId, delta: 0n }] : [],
    qty,
    imageUrl: null,
    art: null,
  });

  it("merges the same item with the same choices", () => {
    let cart = cartReducer(EMPTY_CART, { type: "add", line: line("latte", 1, "oat") });

    cart = cartReducer(cart, { type: "add", line: line("latte", 2, "oat") });
    cart = cartReducer(cart, { type: "add", line: line("latte", 1, "almond") });

    expect(cart.lines).toHaveLength(2);
    expect(cart.lines[0].qty).toBe(3);
    expect(cartTotals(cart)).toEqual({ count: 4, subtotal: 80000n });
  });

  it("changes, removes and caps quantities", () => {
    let cart = cartReducer(EMPTY_CART, { type: "add", line: line("tea", 1) });
    const key = lineKey("tea", []);

    cart = cartReducer(cart, { type: "setQty", key, qty: 500 });
    expect(cart.lines[0].qty).toBe(99);

    cart = cartReducer(cart, { type: "setQty", key, qty: 0 });
    expect(cart.lines).toHaveLength(0);
  });
});

describe("printed pages", () => {
  const view = buildMenuView(menu, "en", { includeUnavailable: false });
  const show = { showImages: false, showDescriptions: true, categoryStyle: "title" as const };

  it("fits the sample on two A4 pages, the contact band on the last", () => {
    const pages = paginate(view.sections, printLayout("editorial", { pageSize: "a4", includeQr: true }), { ...show, secondLanguage: true });

    expect(pages).toHaveLength(2);
    expect(pages[0].footer).toBeNull();
    expect(pages[1].footer).not.toBeNull();
    expect(pages[0].columns).toHaveLength(2);
  });

  it("goes on to more pages, never leaving a title alone", () => {
    const big = structuredClone(menu);

    for (const category of big.categories) {
      category.items = [...category.items, ...category.items, ...category.items].map((item, index) => ({ ...item, id: `${item.id}-${index}` }));
    }

    const layout = printLayout("app", { pageSize: "a5", includeQr: true });
    const pages = paginate(buildMenuView(big, "en").sections, layout, { ...show, showImages: true });

    expect(pages.length).toBeGreaterThan(2);
    expect(pages[pages.length - 1].footer).not.toBeNull();

    for (const page of pages) {
      for (const column of page.columns) {
        expect(column.used).toBeLessThanOrEqual(page.first ? layout.firstHeight : layout.height);

        const last = column.blocks[column.blocks.length - 1];

        if (last) {
          expect(last.kind).toBe("item");
        }
      }
    }

    // every item printed exactly once
    const printed = pages.flatMap((page) => page.columns.flatMap((column) => column.blocks.filter((block) => block.kind === "item")));

    expect(printed).toHaveLength(big.categories.reduce((sum, category) => sum + category.items.length, 0));
  });

  it("never overfills a column, whatever the template and options", () => {
    for (const template of ["editorial", "split", "app", "luxe", "pastel", "trifold"] as const) {
      for (const pageSize of ["a4", "a5", "letter"] as const) {
        for (const options of [
          { ...show, showImages: true, categoryStyle: "title_image" as const, secondLanguage: true },
          { ...show, showImages: false, secondLanguage: false },
        ]) {
          const layout = printLayout(template, { pageSize, includeQr: true });

          for (const page of paginate(view.sections, layout, options)) {
            const height = page.first ? layout.firstHeight : layout.height;

            for (const column of page.columns) {
              expect(column.used, `${template} ${pageSize}`).toBeLessThanOrEqual(height + 0.01);
            }
          }
        }
      }
    }
  });

  it("the contact band goes across, else under one column, else its own page", () => {
    const layout = printLayout("editorial", { pageSize: "a4", includeQr: true });
    const one = (id: string, items: number) => ({
      id,
      name: id,
      parentName: null,
      imageUrl: null,
      art: null,
      items: Array.from({ length: items }, (_, index) => ({ ...view.sections[0].items[0], id: `${id}-${index}`, description: "" })),
    });

    expect(paginate([one("a", 4)], layout, show)[0].footer).toEqual({ placement: "wide" });

    // a long column next to a short one: the band sits under the short one
    const lopsided = paginate([one("a", 30), one("b", 3)], layout, show);
    const last = lopsided[lopsided.length - 1];

    expect(last.footer?.placement).toBe("column");
  });

  it("the split design leaves room for its brand panel; the tri-fold is landscape in three", () => {
    const split = printLayout("split", { pageSize: "a4", includeQr: true });
    const editorial = printLayout("editorial", { pageSize: "a4", includeQr: true });

    expect(split.panel).toBeGreaterThan(0);
    expect(split.columnWidth).toBeLessThan(editorial.columnWidth);
    expect(split.footer).toBe(false);

    const trifold = printLayout("trifold", { pageSize: "a5", includeQr: true });

    expect(trifold.landscape).toBe(true);
    expect(trifold.columns).toBe(3);
    expect(trifold.page.width).toBeGreaterThan(trifold.page.height);
    expect(trifold.masthead).toBe(false);

    const pages = paginate(view.sections, trifold, show);

    expect(pages.every((page) => page.footer === null)).toBe(true);
  });

  it("photos and long descriptions take more room", () => {
    const base = itemHeight("short", 80, show);

    expect(itemHeight("x".repeat(300), 80, show)).toBeGreaterThan(base);
    expect(itemHeight("short", 80, { ...show, showImages: true })).toBeGreaterThanOrEqual(16);
    expect(itemHeight("x".repeat(300), 80, { ...show, showDescriptions: false })).toBe(base - 0 - (base - itemHeight("", 80, show)));
  });
});

describe("printing with real heights", () => {
  const view = buildMenuView(menu, "en", { includeUnavailable: false });
  const show = { showImages: false, showDescriptions: true, categoryStyle: "title" as const };
  const layout = printLayout("editorial", { pageSize: "a4", includeQr: true });

  it("measured heights replace the estimates", () => {
    const tall = Object.fromEntries(view.sections.flatMap((section) => section.items.map((item) => [item.id, 60])));
    const sizes = { masthead: 40, continued: 6, titles: {}, items: tall, footerWide: 30, footerColumn: 40 };
    const pages = paginate(view.sections, layout, show, sizes);

    // 16 items × 60 mm can't fit one page
    expect(pages.length).toBeGreaterThan(2);
    expect(withMeasured(layout, sizes).firstHeight).toBe(layout.height - 40);
    expect(withMeasured(layout, null)).toBe(layout);
  });
});

describe("QR", () => {
  it("encodes the menu link as square modules", () => {
    const { size, path } = qrPath("https://onsetway.example/menu/AB01");

    expect(size).toBeGreaterThanOrEqual(21);
    expect(size % 4).toBe(1);
    expect(path.startsWith("M")).toBe(true);
  });
});

describe("why something can't be ordered", () => {
  const t = (key: string) => key;
  const combo = (unavailableReason: string) => ({ kind: "combo", available: false, unavailableReason }) as unknown as Parameters<typeof reasonText>[0];

  it("a combo missing a required part says so (weekly edits v2 §3)", () => {
    expect(reasonText(combo("component_unavailable"), t)).toBe("reason.component_unavailable");
    expect(reasonText(combo("outside_schedule"), t)).toBe("reason.outside_schedule");
    expect(reasonText(combo("price_missing"), t)).toBe("reason.unavailable");
  });
});
