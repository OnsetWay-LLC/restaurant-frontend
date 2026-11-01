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
