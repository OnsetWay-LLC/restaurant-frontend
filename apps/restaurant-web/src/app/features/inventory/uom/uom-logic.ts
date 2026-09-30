import {
  z,
} from "zod";

import {
  parseQty,
  readQtyInput,
} from "../inventory-format";

import {
  DENSITY_SOURCES,
  OPERATIONAL_ROLES,
  UOM_DIMENSIONS,
  type Density,
  type DensityDto,
  type DefaultUnits,
  type DefaultUnitsDto,
  type FactorHistoryDto,
  type FactorVersion,
  type ItemUnit,
  type ItemUnitDto,
  type Unit,
  type UnitDto,
  type UomCategory,
  type UomCategoryDto,
} from "./uom.types";

/* ==========================================
 * MAPPERS
 * ========================================== */

export function mapCategory(dto: UomCategoryDto): UomCategory {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    dimension: dto.dimension,
    baseUnitId: dto.canonical_base_unit_id ?? null,
    isSystem: dto.is_system_defined,
    isActive: dto.is_active,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at ?? null,
  };
}

export function mapUnit(dto: UnitDto): Unit {
  return {
    id: dto.id,
    categoryId: dto.category_id,
    code: dto.code,
    name: dto.name,
    symbol: dto.symbol ?? null,
    factorToCategoryBase: dto.factor_to_category_base,
    decimalPlaces: dto.decimal_places,
    allowFractional: dto.allow_fractional,
    isSystem: dto.is_system_defined,
    isActive: dto.is_active,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at ?? null,
  };
}

export function mapItemUnit(dto: ItemUnitDto): ItemUnit {
  return {
    id: dto.id,
    itemId: dto.item_id,
    unitId: dto.unit_id,
    roles: dto.roles ?? [],
    parentLinkId: dto.parent_item_unit_id ?? null,
    levelOrder: dto.level_order ?? 0,
    factorToParent: dto.factor_to_parent ?? null,
    factorToBase: dto.factor_to_base,
    showDualDisplay: Boolean(dto.show_dual_display),
    dualDisplayUnitId: dto.dual_display_unit_id ?? null,
    effectiveFrom: dto.effective_from,
    effectiveTo: dto.effective_to ?? null,
    revisionReason: dto.revision_reason ?? null,
    isActive: dto.is_active !== false,
  };
}

export function mapDefaultUnits(dto: DefaultUnitsDto): DefaultUnits {
  return {
    purchase: dto.purchase_unit_id ?? null,
    issue: dto.issue_unit_id ?? null,
    sale: dto.sale_unit_id ?? null,
  };
}

export function mapFactorVersion(dto: FactorHistoryDto): FactorVersion {
  return {
    id: dto.id,
    factorToBase: dto.factor_to_base,
    effectiveFrom: dto.effective_from,
    effectiveTo: dto.effective_to ?? null,
    reason: dto.revision_reason ?? null,
  };
}

export function mapDensity(dto: DensityDto): Density {
  return {
    value: dto.density_value,
    massUnitId: dto.mass_unit_id,
    volumeUnitId: dto.volume_unit_id,
    source: dto.source,
    effectiveFrom: dto.effective_from,
  };
}

/* ==========================================
 * NAMES
 * ==========================================
 *
 * The Backend keeps one English `name` per
 * unit (§1). System units with a well-known
 * code get a name in the user's language
 * (restaurant/uom → systemUnits.<CODE>);
 * custom units keep the name people gave.
 */
export const KNOWN_UNIT_CODES = [
  "KG",
  "G",
  "MG",
  "L",
  "ML",
  "PIECE",
  "PCS",
  "DOZEN",
  "BOX",
  "CARTON",
  "PACK",
  "BOTTLE",
  "CAN",
  "BAG",
  "M",
  "CM",
  "LB",
  "OZ",
] as const;

export const KNOWN_CATEGORY_CODES = [
  "WEIGHT",
  "VOLUME",
  "COUNT",
  "LENGTH",
  "AREA",
  "TIME",
] as const;

export type Translate = (key: string, options?: Record<string, unknown>) => string;

export interface UnitLabel {
  name: string;

  /*
   * Symbol for quantities ("kg", "كغ").
   */
  short: string;
}

export function unitLabel(unit: Pick<Unit, "code" | "name" | "symbol" | "isSystem">, t: Translate): UnitLabel {
  const code = unit.code.toUpperCase();
  const known = unit.isSystem && (KNOWN_UNIT_CODES as readonly string[]).includes(code);

  const short = unit.symbol?.trim() || unit.name;

  return known
    ? {
        name: t(`systemUnits.${code}.name`, { defaultValue: unit.name }),
        short: t(`systemUnits.${code}.short`, { defaultValue: short }),
      }
    : { name: unit.name, short };
}

export function categoryLabel(
  category: Pick<UomCategory, "code" | "name" | "isSystem">,
  t: Translate,
): string {
  const code = category.code.toUpperCase();

  return category.isSystem && (KNOWN_CATEGORY_CODES as readonly string[]).includes(code)
    ? t(`systemCategories.${code}`, { defaultValue: category.name })
    : category.name;
}

/* ==========================================
 * ITEM UNITS
 * ========================================== */

/*
 * The links in force today (history
 * versions have an end date), base first,
 * then by level and size.
 */
export function currentLinks(links: readonly ItemUnit[]): ItemUnit[] {
  return links
    .filter((link) => link.effectiveTo === null && link.isActive)
    .sort(
      (a, b) =>
        Number(b.roles.includes("base")) - Number(a.roles.includes("base")) ||
        a.levelOrder - b.levelOrder ||
        parseQty(a.factorToBase) - parseQty(b.factorToBase),
    );
}

export function baseLinkOf(links: readonly ItemUnit[]): ItemUnit | undefined {
  return links.find((link) => link.roles.includes("base"));
}

/*
 * Which linked unit fits a movement: receive
 * → a "purchase" unit, issue / waste → an
 * "issue" unit, otherwise the base unit.
 */
export function suggestedUnitFor(
  movementType: string,
  links: readonly ItemUnit[],
  baseUnitId: string,
): string {
  const role = movementType === "receive" ? "purchase" : movementType === "issue" || movementType === "waste" ? "issue" : null;

  const match = role ? links.find((link) => link.roles.includes(role)) : undefined;

  return match?.unitId ?? baseUnitId;
}

export function operationalRolesOf(link: Pick<ItemUnit, "roles">) {
  return OPERATIONAL_ROLES.filter((role) => link.roles.includes(role));
}

/* ==========================================
 * QUANTITY RULES PER UNIT (§17)
 * ==========================================
 *
 * decimal_places caps the decimals (the API
 * takes 4 at most); allow_fractional = false
 * means whole numbers only (12.7 pieces is
 * rejected — never rounded silently).
 */
export interface QtyRule {
  decimals: number;
  whole: boolean;
}

export function qtyRuleOf(unit: Pick<Unit, "decimalPlaces" | "allowFractional"> | undefined): QtyRule {
  if (!unit) {
    return { decimals: 4, whole: false };
  }

  return {
    whole: !unit.allowFractional,
    decimals: unit.allowFractional ? Math.max(0, Math.min(4, unit.decimalPlaces)) : 0,
  };
}

/*
 * null = fine, else an i18n key
 * (restaurant/inventory).
 */
export function checkQtyForUnit(raw: string, rule: QtyRule): string | null {
  const qty = readQtyInput(raw);

  if (qty === null) {
    return null;
  }

  const decimals = raw.trim().replace(",", ".").split(".")[1]?.length ?? 0;

  if (rule.whole && decimals > 0) {
    return "movements.form.errors.wholeOnly";
  }

  if (decimals > rule.decimals) {
    return "movements.form.errors.tooManyDecimals";
  }

  return null;
}

/* ==========================================
 * FORMS (messages = keys in restaurant/uom)
 * ========================================== */

function positiveNumber(message: string) {
  return z
    .string()
    .trim()
    .min(1, "form.errors.required")
    .refine((value) => {
      const number = Number(value.replace(",", "."));

      return Number.isFinite(number) && number > 0;
    }, message);
}

export function readNumber(value: string): number {
  return Number(value.trim().replace(",", "."));
}

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, "form.errors.nameRequired").max(100, "form.errors.tooLong"),
  dimension: z.enum(UOM_DIMENSIONS),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export const unitFormSchema = z
  .object({
    categoryId: z.string().min(1, "units.form.errors.categoryRequired"),
    name: z.string().trim().min(1, "form.errors.nameRequired").max(100, "form.errors.tooLong"),
    symbol: z.string().trim().min(1, "units.form.errors.symbolRequired").max(20, "form.errors.tooLong"),
    factor: positiveNumber("form.errors.positive"),
    decimals: z.number().int().min(0).max(6),
    allowFractional: z.boolean(),
  });

export type UnitFormValues = z.infer<typeof unitFormSchema>;

export const itemUnitFormSchema = z
  .object({
    mode: z.enum(["simple", "compound"]),
    unitId: z.string().min(1, "itemUnits.add.errors.unitRequired"),
    parentLinkId: z.string(),
    factor: positiveNumber("form.errors.positive"),
    roles: z.array(z.enum(OPERATIONAL_ROLES)),
  })
  .superRefine((values, context) => {
    if (values.mode === "compound" && !values.parentLinkId) {
      context.addIssue({
        code: "custom",
        path: ["parentLinkId"],
        message: "itemUnits.add.errors.parentRequired",
      });
    }
  });

export type ItemUnitFormValues = z.infer<typeof itemUnitFormSchema>;

export const reviseFactorSchema = z.object({
  factor: positiveNumber("form.errors.positive"),
  reason: z
    .string()
    .trim()
    .min(3, "itemUnits.revise.errors.reason")
    .max(255, "form.errors.tooLong"),
});

export type ReviseFactorValues = z.infer<typeof reviseFactorSchema>;

export const densityFormSchema = z.object({
  value: positiveNumber("form.errors.positive"),
  massUnitId: z.string().min(1, "density.errors.massRequired"),
  volumeUnitId: z.string().min(1, "density.errors.volumeRequired"),
  source: z.enum(DENSITY_SOURCES),
});

export type DensityFormValues = z.infer<typeof densityFormSchema>;

/*
 * PATCH bodies carry only what changed
 * (an empty PATCH is a 400 *_UPDATE_EMPTY).
 */
export function changedFields<T extends Record<string, unknown>>(
  before: T,
  after: T,
): Partial<T> {
  const patch: Partial<T> = {};

  for (const key of Object.keys(after) as (keyof T)[]) {
    if (after[key] !== before[key]) {
      patch[key] = after[key];
    }
  }

  return patch;
}
