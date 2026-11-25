import {
  describe,
  expect,
  it,
} from "vitest";

import {
  bookFor,
  pickName,
  scaleIngredients,
  stepsOf,
  type RecipeBookRow,
} from "./kds-recipes";

describe("recipes on the kitchen screen", () => {
  const pasta = {
    yieldQty: 1,
    ingredients: [
      { name: "Pasta", qty: 0.15, unit: "kg", optional: false, notes: null },
      { name: "Sauce", qty: 0.12, unit: "kg", optional: false, notes: null },
    ],
  };

  it("scales the ingredients to the order", () => {
    expect(scaleIngredients(pasta, 2).map((line) => line.qty)).toEqual([0.3, 0.24]);
  });

  it("scales a batch recipe by what one batch makes", () => {
    const sauce = { yieldQty: 5, ingredients: [{ name: "Tomato", qty: 6, unit: "kg", optional: false, notes: null }] };

    expect(scaleIngredients(sauce, 10)[0]?.qty).toBe(12);
  });

  it("splits the steps and drops their numbers", () => {
    expect(stepsOf({ steps: { ar: "1. اسلق الباستا\n2) سخّن الصلصة\n\nقدّم" } }, "ar")).toEqual(["اسلق الباستا", "سخّن الصلصة", "قدّم"]);
    expect(stepsOf({ steps: null }, "ar")).toEqual([]);
  });

  it("reads the name in the screen's language, then Arabic, then English", () => {
    expect(pickName({ en: "Pasta", ar: "باستا" }, "fr")).toBe("باستا");
    expect(pickName({ en: "Pasta" }, "de")).toBe("Pasta");
  });

  it("shows the branch's own copy instead of the one it copies", () => {
    const rows: RecipeBookRow[] = [
      { id: "hq", name: "Pasta", names: null, type: "menu", branchId: null, branchName: null, sourceId: null, forName: null },
      { id: "copy", name: "Pasta", names: null, type: "menu", branchId: "airport", branchName: "Airport", sourceId: "hq", forName: null },
      { id: "other", name: "Soup", names: null, type: "menu", branchId: "downtown", branchName: "Downtown", sourceId: null, forName: null },
    ];

    expect(bookFor(rows, "airport").map((row) => row.id)).toEqual(["copy"]);
    expect(bookFor(rows, "downtown").map((row) => row.id)).toEqual(["hq", "other"]);
  });
});
