import { describe, expect, it } from "vitest";

import {
  mapBranding,
  toBrandingBody,
} from "../branding/branding-mapper";

import {
  createDefaultBranding,
} from "../branding/branding-defaults";

import type {
  MenuBrandingVersionDto,
} from "../branding/branding.types";

import {
  defaultSelection,
  selectionProblems,
  toggleOption,
  unitPrice,
} from "../cart/cart";

import {
  buildMenuView,
} from "../menu/menu-model";

import type {
  ItemView,
} from "../menu/menu-model";

import {
  createSampleMenu,
} from "../menu/sample-menu";

import {
  buildBurger,
  buildGlass,
  buildPizza,
} from "./build-logic";

import {
  BUILDER_GROUPS,
  builderGroupDtos,
  defaultSetup,
  groupLimit,
  ingredientsOf,
} from "./ingredients";

import {
  BUILDER_KINDS,
  toppingSpots,
} from "./layer-art";

const ALL = Object.fromEntries(BUILDER_KINDS.map((kind) => [kind, defaultSetup(kind)]));
const offering = (offered: string[]) => ({ offered, prices: {}, limits: {} });
const selectionProblemsOf = (item: ItemView) => selectionProblems(item.groups, defaultSelection(item));
const view = buildMenuView(createSampleMenu({ builders: ALL }), "en");
const find = (id: string) => view.sections.flatMap((section) => section.items).find((item) => item.id === id) as ItemView;

describe("build your burger", () => {
  const burger = find("sample-build-burger");

  it("is marked buildable and every option knows its layer", () => {
    expect(burger.builder).toBe("burger");
    expect(burger.groups.every((group) => group.options.every((option) => option.layer?.art))).toBe(true);
  });

  it("stacks the default picks bottom to top, between the chosen bun", () => {
    const built = buildBurger(burger.groups, defaultSelection(burger));

    expect(built.bun).toBe("bun_brioche");
    expect(built.layers.map((layer) => layer.art)).toEqual(["patty_beef", "cheese_cheddar", "lettuce", "tomato"]);
  });

  it("a double patty adds two layers, the black bun swaps the bun, and the price follows", () => {
    let selection = defaultSelection(burger);

    selection = toggleOption(burger.groups, selection, "burger-patty", "burger_double");
    selection = toggleOption(burger.groups, selection, "burger-bun", "burger_brown");

    const built = buildBurger(burger.groups, selection);

    expect(built.bun).toBe("bun_brown");
    expect(built.layers.filter((layer) => layer.art === "patty_beef")).toHaveLength(2);
    // 5 + cheddar 0.5 + double 2.5 + brown bun 0.5
    expect(unitPrice(burger, burger.groups, selection)).toBe(85000n);
  });
});

describe("build your pizza", () => {
  const pizza = find("sample-build-pizza");

  it("sauce, cheese, then the toppings picked", () => {
    let selection = defaultSelection(pizza);

    expect(buildPizza(pizza.groups, selection)).toMatchObject({ sauce: "sauce_tomato", cheese: true, toppings: [] });

    selection = toggleOption(pizza.groups, selection, "pizza-meat", "pizza_pepperoni");
    selection = toggleOption(pizza.groups, selection, "pizza-topping", "pizza_olive");
    selection = toggleOption(pizza.groups, selection, "pizza-sauce", "pizza_white");

    const built = buildPizza(pizza.groups, selection);

    expect(built.sauce).toBe("sauce_white");
    expect(built.toppings.map((topping) => topping.art)).toEqual(["pepperoni", "olive"]);
  });

  it("toppings land on the same spots each time, inside the crust", () => {
    const spots = toppingSpots("pizza_pepperoni");

    expect(spots).toEqual(toppingSpots("pizza_pepperoni"));
    expect(spots).not.toEqual(toppingSpots("pizza_olive"));

    for (const spot of spots) {
      expect(Math.hypot(spot.x - 0.5, spot.y - 0.5)).toBeLessThan(0.43);
    }
  });
});

describe("the other kinds", () => {
  it("a sandwich stacks between its bread", () => {
    const sandwich = find("sample-build-sandwich");
    const built = buildBurger(sandwich.groups, defaultSelection(sandwich), "bread_baguette");

    expect(built.bun).toBe("bread_baguette");
    expect(built.layers.map((layer) => layer.art)).toContain("turkey");
  });

  it("a drink fills its glass, ice and cream go on top", () => {
    const drink = find("sample-build-drink");
    let selection = defaultSelection(drink);

    expect(buildGlass(drink.groups, selection)).toMatchObject({ ice: true, top: false });

    selection = toggleOption(drink.groups, selection, "drink-extra", "drink_cream");

    const built = buildGlass(drink.groups, selection);

    expect(built.fills.map((fill) => fill.art)).toEqual(["liquid_espresso", "liquid_milk"]);
    expect(built.top).toBe(true);
  });

  it("ice cream piles up its scoops", () => {
    const sundae = find("sample-build-dessert");
    let selection = defaultSelection(sundae);

    selection = toggleOption(sundae.groups, selection, "dessert-scoop", "dessert_pistachio");
    selection = toggleOption(sundae.groups, selection, "dessert-sauce", "dessert_choc_sauce");

    const built = buildGlass(sundae.groups, selection);

    expect(built.fills.map((fill) => fill.art)).toEqual(["scoop_vanilla", "scoop_pistachio"]);
    expect(built.drips).toEqual(["sauce_choc"]);
  });
});

describe("the owner's choice of ingredients", () => {
  it("only offered ingredients become options", () => {
    const groups = builderGroupDtos("pizza", offering(["pizza_tomato", "pizza_mozzarella", "pizza_basil"]));

    expect(groups.find((group) => group.id === "pizza-topping")?.options.map((option) => option.id)).toEqual(["pizza_basil"]);
  });

  it("a required group keeps one choice even when everything is hidden, and it starts picked", () => {
    const groups = builderGroupDtos("burger", offering(["burger_sesame"]));
    const bun = groups.find((group) => group.id === "burger-bun")!;
    const patty = groups.find((group) => group.id === "burger-patty")!;

    expect(bun.options.map((option) => [option.id, option.is_default])).toEqual([["burger_sesame", true]]);
    expect(patty.options).toHaveLength(1);
    expect(groups.some((group) => group.id === "burger-veg")).toBe(false);
  });

  it("no sample build section when nothing is offered", () => {
    const menu = createSampleMenu();

    expect(menu.categories.some((category) => category.id === "sample-cat-build")).toBe(false);
  });

  it("the wire keeps known kinds and ingredients only", () => {
    const body = toBrandingBody(createDefaultBranding());
    const dto = {
      ...body,
      version: 1,
      status: "draft",
      digital: { ...body.digital, builders: { drink: ["drink_matcha", "nope"], spaceship: ["x"] } },
    } as unknown as MenuBrandingVersionDto;

    expect(mapBranding(dto).digital.builders).toEqual({ drink: { offered: ["drink_matcha"], prices: {}, limits: {} } });
    expect(ingredientsOf("drink").some((ingredient) => ingredient.key === "drink_matcha")).toBe(true);
  });
});

describe("the ingredient library", () => {
  it("every ingredient has its own key", () => {
    const keys = BUILDER_KINDS.flatMap((kind) => ingredientsOf(kind).map((ingredient) => ingredient.key));

    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("the owner's limits and prices", () => {
  const toppings = BUILDER_GROUPS.pizza.find((group) => group.id === "topping")!;

  it("6 toppings offered, the guest may pick only 3", () => {
    const setup = { ...defaultSetup("pizza"), limits: { topping: { min: 0, max: 3 } } };
    const group = builderGroupDtos("pizza", setup).find((entry) => entry.id === "pizza-topping")!;

    expect(group.max_select).toBe(3);
    expect(group.is_required).toBe(false);
  });

  it("a limit never goes past what's offered, and a must-choose group keeps 1", () => {
    const two = { offered: ["pizza_olive", "pizza_basil"], prices: {}, limits: { topping: { min: 3, max: 9 } } };

    expect(groupLimit("pizza", toppings, two)).toEqual({ min: 2, max: 2 });

    const bun = BUILDER_GROUPS.burger.find((group) => group.id === "bun")!;

    expect(groupLimit("burger", bun, { ...defaultSetup("burger"), limits: { bun: { min: 0, max: 1 } } }).min).toBe(1);
  });

  it("at least 2 makes the group required and starts with 2 picked", () => {
    const setup = { ...defaultSetup("pizza"), limits: { topping: { min: 2, max: 4 } } };
    const pizza = buildMenuView(createSampleMenu({ builders: { pizza: setup } }), "en").sections[0].items[0] as ItemView;
    const group = pizza.groups.find((entry) => entry.id === "pizza-topping")!;

    expect(group).toMatchObject({ min: 2, max: 4, required: true });
    expect(defaultSelection(pizza)["pizza-topping"]).toHaveLength(2);
  });

  it("the owner's price replaces the library's", () => {
    const setup = { ...defaultSetup("pizza"), prices: { pizza_olive: "0.9000" } };
    const olive = builderGroupDtos("pizza", setup).flatMap((group) => group.options).find((option) => option.id === "pizza_olive");

    expect(olive?.price_delta).toBe("0.9000");
  });

  it("the wire keeps sane prices and limits, and reads the first drafts' plain lists", () => {
    const body = toBrandingBody(createDefaultBranding());
    const dto = {
      ...body,
      version: 1,
      status: "draft",
      digital: {
        ...body.digital,
        builders: {
          burger: ["burger_beef"],
          pizza: { offered: ["pizza_olive"], prices: { pizza_olive: "1.25", pizza_basil: "abc" }, limits: { topping: { min: 0, max: 3 }, size: { min: 2, max: 1 }, nope: { min: 0, max: 1 } } },
        },
      },
    } as unknown as MenuBrandingVersionDto;

    expect(mapBranding(dto).digital.builders).toEqual({
      burger: { offered: ["burger_beef"], prices: {}, limits: {} },
      pizza: { offered: ["pizza_olive"], prices: { pizza_olive: "1.2500" }, limits: { topping: { min: 0, max: 3 } } },
    });
  });
});

describe("pizza sizes", () => {
  it("starts small, grows with each size, and the price follows", () => {
    const pizza = find("sample-build-pizza");
    let selection = defaultSelection(pizza);

    expect(buildPizza(pizza.groups, selection)).toMatchObject({ size: "size_s", scale: 0.7 });

    const base = unitPrice(pizza, pizza.groups, selection)!;
    const scales = ["pizza_m", "pizza_l", "pizza_xl"].map((size) => {
      selection = toggleOption(pizza.groups, selection, "pizza-size", size);

      return buildPizza(pizza.groups, selection).scale;
    });

    expect(scales).toEqual([0.8, 0.9, 1]);
    expect(unitPrice(pizza, pizza.groups, selection)! - base).toBe(45000n);
  });
});

describe("the big library", () => {
  it("every kind has a wide choice in every group, each ingredient drawable", () => {
    for (const kind of BUILDER_KINDS) {
      for (const group of BUILDER_GROUPS[kind]) {
        expect(ingredientsOf(kind).filter((ingredient) => ingredient.group === group.id).length).toBeGreaterThanOrEqual(2);
      }
    }

    expect(BUILDER_KINDS.flatMap((kind) => ingredientsOf(kind)).length).toBeGreaterThan(700);
  });

  it("the crust and the sauce colour come through", () => {
    const pizza = find("sample-build-pizza");
    let selection = defaultSelection(pizza);

    selection = toggleOption(pizza.groups, selection, "pizza-crust", "pizza_stuffed");
    selection = toggleOption(pizza.groups, selection, "pizza-sauce", "pizza_pesto");

    expect(buildPizza(pizza.groups, selection)).toMatchObject({ crust: "crust_stuffed", sauce: "sauce_pesto" });
  });
});

describe("the 12 new dishes", () => {
  it("every kind has a sample dish that starts buildable", () => {
    for (const kind of BUILDER_KINDS) {
      const item = find(`sample-build-${kind}`);

      expect(item?.builder).toBe(kind);
      expect(selectionProblemsOf(item)).toEqual([]);
    }
  });

  it("pasta starts as spaghetti marinara, a double espresso fills twice", () => {
    const pasta = find("sample-build-pasta");

    expect(buildPizza(pasta.groups, defaultSelection(pasta))).toMatchObject({ base: "base_spaghetti", sauce: "sauce_tomato" });

    const coffee = find("sample-build-coffee");
    const selection = toggleOption(coffee.groups, defaultSelection(coffee), "coffee-coffee", "coffee_double");

    expect(buildGlass(coffee.groups, selection).fills.map((fill) => fill.art)).toEqual(["liquid_espresso", "liquid_espresso", "liquid_milk"]);
  });

  it("a wrap rolls in its tortilla, a hot dog sits in its bun", () => {
    const wrap = find("sample-build-wrap");
    const hotdog = find("sample-build-hotdog");

    expect(buildBurger(wrap.groups, defaultSelection(wrap), "bread_tortilla").bun).toBe("bread_tortilla");
    expect(buildBurger(hotdog.groups, defaultSelection(hotdog), "bread_hotdog").layers.map((layer) => layer.art)).toContain("sausage");
  });
});
