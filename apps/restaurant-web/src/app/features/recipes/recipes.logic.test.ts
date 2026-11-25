import {
  describe,
  expect,
  it,
} from "vitest";

import type {
  RecipeDetail,
  SpecCard,
  VersionDetail,
} from "./recipes-common";

import {
  closedOrderOf,
  branchState,
  recipeName,
  cardBody,
  emptyLine,
  instructionsOf,
  levelTone,
  ingredientsInputTotal,
  lineBody,
  lineProblems,
  optionLinesProblem,
  plainQty,
  settingsBody,
  settingsProblems,
  shownVersion,
  versionActions,
  yieldBody,
  yieldProblems,
  yieldValues,
  type OptionLineValues,
} from "./recipes-logic";

const version = (status: VersionDetail["status"], no = 1) => ({ id: `v${no}`, version_no: no, status, ingredients: [] }) as unknown as VersionDetail;

const recipe = (patch: Partial<RecipeDetail>) => ({ id: "r", status: "active", current_version: null, open_version: null, ...patch }) as RecipeDetail;

describe("versions and approval (RCP §4, §5)", () => {
  it("shows the open version first, else the approved one", () => {
    expect(shownVersion(recipe({ current_version: version("approved"), open_version: version("draft", 2) }))?.version_no).toBe(2);
    expect(shownVersion(recipe({ current_version: version("approved") }))?.status).toBe("approved");
  });

  it("a draft is edited and sent; a new recipe's only draft can't be deleted", () => {
    expect(versionActions(recipe({ status: "draft", open_version: version("draft") }), { canUpdate: true, canApprove: false })).toEqual(["edit", "submit"]);
    expect(versionActions(recipe({ current_version: version("approved"), open_version: version("draft", 2) }), { canUpdate: true, canApprove: false })).toContain("discard");
  });

  it("waiting: the writer takes it back, an approver approves or sends back", () => {
    const waiting = recipe({ open_version: version("pending_approval") });

    expect(versionActions(waiting, { canUpdate: true, canApprove: false })).toEqual(["withdraw"]);
    expect(versionActions(waiting, { canUpdate: false, canApprove: true })).toEqual(["approve", "reject"]);
  });

  it("an approved recipe opens a new draft; an archived one does nothing", () => {
    expect(versionActions(recipe({ current_version: version("approved") }), { canUpdate: true, canApprove: true })).toEqual(["newVersion"]);
    expect(versionActions(recipe({ status: "archived", current_version: version("approved") }), { canUpdate: true, canApprove: true })).toEqual([]);
  });
});

describe("yield and portion (§3, v1.2)", () => {
  const good = { ...yieldValues(null), yieldUomId: "pc" };

  it("input and output, and portion and unit, go together", () => {
    expect(yieldProblems(good)).toEqual({});
    expect(yieldProblems({ ...good, input: "10" }).io).toBe("errors.ioBoth");
    expect(yieldProblems({ ...good, portion: "250" }).portion).toBe("errors.portionBoth");
    expect(yieldProblems({ ...good, tolerance: "60" }).tolerance).toBe("errors.tolerance");
    expect(yieldProblems({ ...good, yieldQty: "0" }).yieldQty).toBe("errors.positive");
  });

  it("a new recipe sends what's filled; an edit clears with null", () => {
    expect(yieldBody(good, true)).toEqual({ yield_qty: 1, yield_uom_id: "pc", portion_tolerance_pct: 5 });
    expect(yieldBody(good, false)).toMatchObject({ portion_size: null, portion_uom_id: null, total_input_qty: null, notes: null });
  });

  it("server numbers read plainly", () => {
    expect(plainQty("150.000000")).toBe("150");
    expect(plainQty("0.0600")).toBe("0.06");
    expect(plainQty(null)).toBe("");
  });
});

describe("ingredient lines (§4, §9)", () => {
  const line = { ...emptyLine(), itemId: "i", qty: "150", uomId: "g" };

  it("needs an item, a quantity and a unit; waste under 100%", () => {
    expect(lineProblems(emptyLine())).toMatchObject({ item: "errors.item", qty: "errors.positive", uom: "errors.unit" });
    expect(lineProblems({ ...line, shrinkage: "100" }).shrinkage).toBe("errors.shrinkage");
    expect(lineProblems({ ...line, shrinkage: "15" })).toEqual({});
  });

  it("the item is only sent when adding", () => {
    expect(lineBody({ ...line, shrinkage: "15" }, true)).toMatchObject({ inventory_item_id: "i", net_qty: 150, uom_id: "g", shrinkage_pct: 15 });
    expect(lineBody(line, false)).not.toHaveProperty("inventory_item_id");
  });

  it("an add-on option lists an item once per direction", () => {
    const row = (key: string, direction: "add" | "remove"): OptionLineValues => ({ ...line, key, direction });

    expect(optionLinesProblem([row("a", "add"), row("b", "remove")])).toBeNull();
    expect(optionLinesProblem([row("a", "add"), row("b", "add")])).toBe("errors.lineRepeated");
    expect(optionLinesProblem([{ ...row("a", "add"), qty: "" }])).toBe("errors.lineIncomplete");
  });
});

describe("kitchen settings (§2, v1.5 §3.1)", () => {
  const values = { approvers: ["OWNER"], warning: "30", critical: "40", substitute: "10", yieldGap: "10", interval: "5" };

  it("warning comes before critical, and the check runs every 1–1440 minutes", () => {
    expect(settingsProblems(values)).toEqual({});
    expect(settingsProblems({ ...values, warning: "50" }).critical).toBe("errors.thresholdOrder");
    expect(settingsProblems({ ...values, interval: "0" }).interval).toBe("errors.interval");
    expect(settingsProblems({ ...values, approvers: [] }).approvers).toBe("errors.approvers");
  });

  it("an accountant sends the cost fields only", () => {
    expect(Object.keys(settingsBody(values, { kitchen: false, cost: true })).sort()).toEqual(["food_cost_critical_pct", "food_cost_warning_pct", "substitute_approval_pct"]);
    expect(settingsBody(values, { kitchen: true, cost: false })).toHaveProperty("approver_role_codes");
  });
});

describe("cost, spec card and Auto 86 (§8, §12, §13)", () => {
  it("food cost levels have colours", () => {
    expect(levelTone("ok")).toBe("success");
    expect(levelTone("critical")).toBe("danger");
    expect(levelTone(null)).toBe("neutral");
  });

  it("the card sends only changes, and clears with null", () => {
    const card = { plating_instructions: null, plating_instructions_ar: "الخبز تحت", plating_instructions_en: null, serving_vessel: "صحن", prep_time_minutes: 5, cook_time_minutes: null } as SpecCard;

    expect(instructionsOf(card)).toEqual({ ar: "الخبز تحت" });
    expect(cardBody(card, { instructions: { ar: "الخبز تحت" }, vessel: "صحن", prep: "5", cook: "" })).toEqual({});
    expect(cardBody(card, { instructions: { ar: "", en: "Bun" }, vessel: "", prep: "7", cook: "10" })).toEqual({ plating_instructions: { ar: null, en: "Bun" }, serving_vessel: null, prep_time_minutes: 7, cook_time_minutes: 10 });
  });

  it("each branch reads paused by the check, by hand, short or fine", () => {
    expect(branchState({ suspended: true, suspended_by_auto: true, can_make: false })).toBe("auto");
    expect(branchState({ suspended: true, suspended_by_auto: false, can_make: true })).toBe("manual");
    expect(branchState({ suspended: false, suspended_by_auto: false, can_make: false })).toBe("short");
    expect(branchState({ suspended: false, suspended_by_auto: false, can_make: true })).toBe("available");
  });
});

describe("recipeName (Q2 §1)", () => {
  it("prefers the reader's language, then the main one, then the old name", () => {
    expect(recipeName({ name: "صلصة", names: { ar: "صلصة", en: "Sauce" } }, "en", "ar")).toBe("Sauce");
    expect(recipeName({ name: "صلصة", names: { ar: "صلصة" } }, "en", "ar")).toBe("صلصة");
    expect(recipeName({ recipe_name: "Old", recipe_names: null }, "en", "ar")).toBe("Old");
    expect(recipeName({ recipe_name: "Old", recipe_names: { en: "New" } }, "en")).toBe("New");
  });
});

describe("ingredientsInputTotal (2026-11-17)", () => {
  const units = [
    { id: "kg", categoryId: "mass", factorToCategoryBase: "1000" },
    { id: "g", categoryId: "mass", factorToCategoryBase: "1" },
    { id: "l", categoryId: "volume", factorToCategoryBase: "1000" },
    { id: "pc", categoryId: "count", factorToCategoryBase: "1" },
  ];

  it("adds the same kind of unit, in the yield unit", () => {
    expect(ingredientsInputTotal([{ net_qty: "6", uom_id: "kg" }, { net_qty: "100", uom_id: "g" }], "kg", units)).toBe(6.1);
  });

  it("leaves out other kinds and returns null when nothing counts", () => {
    expect(ingredientsInputTotal([{ net_qty: "6", uom_id: "kg" }, { net_qty: "0.5", uom_id: "l" }, { net_qty: "2", uom_id: "pc" }], "kg", units)).toBe(6);
    expect(ingredientsInputTotal([{ net_qty: "2", uom_id: "pc" }], "kg", units)).toBeNull();
    expect(ingredientsInputTotal([], "kg", units)).toBeNull();
  });
});

describe("preparation steps on the spec card (2026-11-17)", () => {
  const card = { plating_instructions: {}, plating_instructions_ar: null, plating_instructions_en: null, serving_vessel: null, prep_time_minutes: null, cook_time_minutes: null } as unknown as Parameters<typeof cardBody>[0];
  const values = { instructions: {}, vessel: "", prep: "", cook: "", steps: { ar: "اسلق الباستا" } };

  it("sends the steps only once the server keeps them", () => {
    expect(cardBody(card, values)).toEqual({});
    expect(cardBody({ ...card, preparation_steps: null }, values)).toEqual({ preparation_steps: { ar: "اسلق الباستا" } });
  });
});

describe("production batch reverse guard (2026-11)", () => {
  const error = (data: Record<string, unknown>) => ({ isAxiosError: true, response: { status: 409, data } });

  it("a closed production order: reopen it first, with its number", () => {
    expect(closedOrderOf(error({ code: "ORDER_CLOSED_REOPEN_FIRST", message: "x", order_no: "PO-0012" }))).toBe("PO-0012");
    expect(closedOrderOf(error({ code: "ORDER_CLOSED_REOPEN_FIRST", message: "x" }))).toBe("");
    expect(closedOrderOf(error({ code: "INSUFFICIENT_STOCK", message: "x" }))).toBeNull();
    expect(closedOrderOf(new Error("x"))).toBeNull();
  });
});
