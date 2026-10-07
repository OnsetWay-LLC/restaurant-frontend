import { describe, expect, it } from "vitest";

import { codeFromName } from "../../lib/random-code";

import {
  buildItemPatch,
  itemFormSchema,
  NEW_ITEM,
  normalizeSku,
  suggestSku,
  toCreateItemRequest,
} from "./items/item-logic";

import {
  baseLinkOf,
  categoryFormSchema,
  categoryLabel,
  changedFields,
  checkQtyForUnit,
  currentLinks,
  itemUnitFormSchema,
  mapItemUnit,
  mapUnit,
  qtyRuleOf,
  reviseFactorSchema,
  suggestedUnitFor,
  unitFormSchema,
  unitLabel,
} from "./uom/uom-logic";

import type { ItemUnit, ItemUnitDto } from "./uom/uom.types";

/*
 * Fake t(): "systemUnits.KG.name" → "ar:KG"
 * so we can see which key was used.
 */
const t = (key: string, options?: Record<string, unknown>) =>
  key.startsWith("systemUnits.") || key.startsWith("systemCategories.")
    ? `ar:${key.split(".")[1]}${key.endsWith(".short") ? ".s" : ""}`
    : String(options?.defaultValue ?? key);

describe("items (Inventory — Items.md)", () => {
  it("SKU: upper-case, no spaces, 64 max (as the server saves it)", () => {
    expect(normalizeSku("olive oil 1l")).toBe("OLIVE-OIL-1L");
    expect(normalizeSku("x".repeat(80))).toHaveLength(64);
  });

  it("SKU suggestion from the name; random for non-Latin names", () => {
    expect(suggestSku("Extra Virgin Olive Oil")).toBe("EXTRA-VIRGIN-OLIVE-OIL");
    expect(suggestSku("Crème brûlée")).toBe("CREME-BRULEE");
    expect(suggestSku("سكر")).toMatch(/^ITEM-[A-Z2-9]{4}$/);
  });

  it("create request: branch only for a branch item, SKU normalised", () => {
    expect(
      toCreateItemRequest({
        ...NEW_ITEM,
        name: " Sugar ",
        sku: "sugar white",
        baseUomId: "kg",
      }),
    ).toEqual({
      sku: "SUGAR-WHITE",
      name: "Sugar",
      base_uom_id: "kg",
      costing_method: "weighted_average",
      allow_negative_stock: false,
    });

    expect(
      toCreateItemRequest({
        ...NEW_ITEM,
        name: "Tomatoes",
        sku: "TOM",
        baseUomId: "kg",
        scope: "branch",
        branchId: "b1",
        costingMethod: "fifo",
      }),
    ).toMatchObject({ branch_id: "b1", costing_method: "fifo" });
  });

  it("form: a branch item needs its branch", () => {
    const base = { ...NEW_ITEM, name: "Rice", sku: "RICE", baseUomId: "kg" };

    expect(itemFormSchema.safeParse(base).success).toBe(true);
    expect(itemFormSchema.safeParse({ ...base, scope: "branch" }).success).toBe(false);
    expect(itemFormSchema.safeParse({ ...base, sku: "" }).success).toBe(false);
  });

  it("patch: only what changed (empty = nothing to send)", () => {
    const item = { name: "Rice", sku: "RICE" };

    expect(buildItemPatch(item, { name: "Rice", sku: "rice" })).toEqual({});
    expect(buildItemPatch(item, { name: "Basmati rice", sku: "RICE" })).toEqual({
      name: "Basmati rice",
    });
    expect(buildItemPatch(item, { name: "Rice", sku: "rice 5kg" })).toEqual({ sku: "RICE-5KG" });
  });
});

const dto = (over: Partial<ItemUnitDto>): ItemUnitDto => ({
  id: "l",
  item_id: "cola",
  unit_id: "pc",
  roles: ["base"],
  parent_item_unit_id: null,
  level_order: 0,
  factor_to_parent: "1.000000",
  factor_to_base: "1.000000",
  decimal_places_override: null,
  show_dual_display: false,
  dual_display_unit_id: null,
  effective_from: "2026-09-01T00:00:00Z",
  effective_to: null,
  revision_reason: null,
  is_active: true,
  created_at: "2026-09-01T00:00:00Z",
  updated_at: null,
  ...over,
});

describe("units of measure (UOM-contract.md)", () => {
  const links: ItemUnit[] = [
    dto({ id: "carton", unit_id: "ctn", roles: ["alternate", "purchase"], level_order: 2, factor_to_base: "240.000000" }),
    dto({ id: "old", unit_id: "ctn", roles: ["alternate"], effective_to: "2026-09-10T00:00:00Z" }),
    dto({ id: "box", unit_id: "box", roles: ["alternate", "issue"], level_order: 1, factor_to_base: "24.000000" }),
    dto({ id: "base" }),
  ].map(mapItemUnit);

  it("links in force: history versions dropped, base first then by level", () => {
    expect(currentLinks(links).map((link) => link.id)).toEqual(["base", "box", "carton"]);
    expect(baseLinkOf(links)?.unitId).toBe("pc");
  });

  it("suggested unit follows the movement type", () => {
    const current = currentLinks(links);

    expect(suggestedUnitFor("receive", current, "pc")).toBe("ctn");
    expect(suggestedUnitFor("issue", current, "pc")).toBe("box");
    expect(suggestedUnitFor("waste", current, "pc")).toBe("box");
    expect(suggestedUnitFor("adjustment", current, "pc")).toBe("pc");
    expect(suggestedUnitFor("receive", [], "kg")).toBe("kg");
  });

  it("quantity rules: whole numbers and decimals per unit (§17)", () => {
    const piece = qtyRuleOf({ decimalPlaces: 0, allowFractional: false });
    const liter = qtyRuleOf({ decimalPlaces: 2, allowFractional: true });

    expect(checkQtyForUnit("12", piece)).toBeNull();
    expect(checkQtyForUnit("12.7", piece)).toBe("movements.form.errors.wholeOnly");
    expect(checkQtyForUnit("3.35", liter)).toBeNull();
    expect(checkQtyForUnit("3,335", liter)).toBe("movements.form.errors.tooManyDecimals");

    /*
     * The API never takes more than 4.
     */
    expect(qtyRuleOf({ decimalPlaces: 6, allowFractional: true }).decimals).toBe(4);
    expect(qtyRuleOf(undefined)).toEqual({ decimals: 4, whole: false });
  });

  it("system units get a name in the user's language; custom keep theirs", () => {
    const kg = mapUnit({
      id: "kg",
      category_id: "w",
      code: "KG",
      name: "Kilogram",
      symbol: "kg",
      factor_to_category_base: "1.000000",
      decimal_places: 3,
      allow_fractional: true,
      is_system_defined: true,
      is_active: true,
      created_at: "",
      updated_at: null,
    });

    expect(unitLabel(kg, t)).toEqual({ name: "ar:KG", short: "ar:KG.s" });
    expect(unitLabel({ ...kg, code: "BAG_25KG", name: "25 kg bag", symbol: "bag25", isSystem: false }, t)).toEqual({
      name: "25 kg bag",
      short: "bag25",
    });
    expect(unitLabel({ ...kg, symbol: null, code: "X", isSystem: true }, t)).toEqual({
      name: "Kilogram",
      short: "Kilogram",
    });
    expect(categoryLabel({ code: "WEIGHT", name: "Weight", isSystem: true }, t)).toBe("ar:WEIGHT");
  });

  it("forms: positive factors, compound needs a parent, reason ≥ 3", () => {
    const unit = { categoryId: "w", name: "Bag", symbol: "bag", factor: "25", decimals: 0, allowFractional: false };

    expect(unitFormSchema.safeParse(unit).success).toBe(true);
    expect(unitFormSchema.safeParse({ ...unit, factor: "0" }).success).toBe(false);
    expect(unitFormSchema.safeParse({ ...unit, factor: "-2" }).success).toBe(false);

    const link = { mode: "compound", unitId: "ctn", parentLinkId: "", factor: "10", roles: ["purchase"] };

    expect(itemUnitFormSchema.safeParse(link).success).toBe(false);
    expect(itemUnitFormSchema.safeParse({ ...link, parentLinkId: "box" }).success).toBe(true);
    expect(itemUnitFormSchema.safeParse({ ...link, mode: "simple" }).success).toBe(true);

    expect(reviseFactorSchema.safeParse({ factor: "20", reason: "ok" }).success).toBe(false);
    expect(reviseFactorSchema.safeParse({ factor: "20", reason: "Supplier" }).success).toBe(true);

    expect(categoryFormSchema.safeParse({ name: "Packaging", dimension: "count" }).success).toBe(true);
    expect(categoryFormSchema.safeParse({ name: "X", dimension: "weight-ish" }).success).toBe(false);
  });

  it("PATCH bodies carry only changed fields", () => {
    expect(changedFields({ name: "Bag", decimal_places: 0 }, { name: "Bag", decimal_places: 2 })).toEqual({
      decimal_places: 2,
    });
    expect(changedFields({ name: "Bag" }, { name: "Bag" })).toEqual({});
  });

  it("hidden codes from names; random for non-Latin names", () => {
    expect(codeFromName("25 Kg Bag", { prefix: "UNIT" })).toBe("25_KG_BAG");
    expect(codeFromName("كيس", { prefix: "UNIT" })).toMatch(/^UNIT_[A-Z2-9]{6}$/);
    expect(codeFromName("Packaging", { prefix: "CAT", attempt: 1 })).toMatch(/^PACKAGING_[A-Z2-9]{4}$/);
  });
});
