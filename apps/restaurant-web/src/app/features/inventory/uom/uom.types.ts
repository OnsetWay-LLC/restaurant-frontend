/*
 * ==========================================
 * UNITS OF MEASURE
 * ==========================================
 *
 * UOM-contract.md v1.1
 *
 *   category  Weight, Volume, Count…
 *   unit      kg, g, L, carton… (a factor to
 *             its category's base)
 *   item unit a unit linked to one item:
 *             base (factor 1), alternates,
 *             packs inside packs (compound)
 *
 * The Backend does every conversion
 * (POST /units-of-measure/convert); the
 * frontend never repeats the maths (§1, §22).
 * Factors arrive as strings ("1000.000000").
 */
export const UOM_DIMENSIONS = [
  "weight",
  "volume",
  "count",
  "length",
  "area",
  "time",
  "other",
] as const;

export type UomDimension = (typeof UOM_DIMENSIONS)[number];

export const ITEM_UNIT_ROLES = [
  "base",
  "alternate",
  "purchase",
  "issue",
  "sale",
] as const;

export type ItemUnitRole = (typeof ITEM_UNIT_ROLES)[number];

/*
 * Roles people choose for an extra unit
 * (base is set by the system, alternate is
 * always on).
 */
export const OPERATIONAL_ROLES = [
  "purchase",
  "issue",
  "sale",
] as const satisfies readonly ItemUnitRole[];

export type OperationalRole = (typeof OPERATIONAL_ROLES)[number];

export const DENSITY_SOURCES = [
  "manual",
  "lab_measured",
  "supplier_provided",
] as const;

export type DensitySource = (typeof DENSITY_SOURCES)[number];

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

/* ---------- categories (§3) ---------- */

export interface UomCategoryDto {
  id: string;
  code: string;
  name: string;
  dimension: UomDimension;
  canonical_base_unit_id: string | null;
  is_system_defined: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface UomCategory {
  id: string;

  /*
   * Technical: sent to the API, never shown.
   */
  code: string;

  name: string;
  dimension: UomDimension;
  baseUnitId: string | null;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface CategoryListParams {
  page: number;
  limit: number;
  dimension?: UomDimension;
}

export interface CreateCategoryRequestDto {
  code: string;
  name: string;
  dimension: UomDimension;
}

export interface UpdateCategoryRequestDto {
  name?: string;
  is_active?: boolean;
}

/* ---------- units (§4) ---------- */

export interface UnitDto {
  id: string;
  category_id: string;
  code: string;
  name: string;
  symbol: string | null;
  factor_to_category_base: string;
  decimal_places: number;
  allow_fractional: boolean;
  is_system_defined: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface Unit {
  id: string;
  categoryId: string;

  /*
   * Technical: sent to the API, never shown.
   */
  code: string;

  name: string;
  symbol: string | null;
  factorToCategoryBase: string;
  decimalPlaces: number;
  allowFractional: boolean;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface UnitListParams {
  page: number;
  limit: number;
  categoryId?: string;
  isActive?: boolean;
}

export interface CreateUnitRequestDto {
  category_id: string;
  code: string;
  name: string;
  symbol: string;
  factor_to_category_base: number;
  decimal_places: number;
  allow_fractional: boolean;
}

export interface UpdateUnitRequestDto {
  name?: string;
  symbol?: string;
  decimal_places?: number;
  allow_fractional?: boolean;
  is_active?: boolean;
}

/* ---------- item units (§5–§10, §16) ---------- */

export interface ItemUnitDto {
  id: string;
  item_id: string;
  unit_id: string;
  roles: ItemUnitRole[];
  parent_item_unit_id: string | null;
  level_order: number;
  factor_to_parent: string | null;
  factor_to_base: string;
  decimal_places_override: number | null;
  show_dual_display: boolean;
  dual_display_unit_id: string | null;
  effective_from: string;
  effective_to: string | null;
  revision_reason: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface ItemUnit {
  /*
   * The link id (unitLinkId in the API).
   */
  id: string;
  itemId: string;
  unitId: string;
  roles: ItemUnitRole[];
  parentLinkId: string | null;
  levelOrder: number;
  factorToParent: string | null;
  factorToBase: string;
  showDualDisplay: boolean;
  dualDisplayUnitId: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  revisionReason: string | null;
  isActive: boolean;
}

/*
 * Simple: relative to the base unit.
 * Compound: inside another linked unit
 * (the Backend works out factor_to_base).
 */
export type AddItemUnitRequestDto =
  | {
      unit_id: string;
      factor_to_base: number;
      roles: ItemUnitRole[];
    }
  | {
      unit_id: string;
      parent_item_unit_id: string;
      factor_to_parent: number;
      roles: ItemUnitRole[];
    };

export interface DefaultUnitsDto {
  item_id: string;
  purchase_unit_id: string | null;
  issue_unit_id: string | null;
  sale_unit_id: string | null;
}

export interface DefaultUnits {
  purchase: string | null;
  issue: string | null;
  sale: string | null;
}

/*
 * PUT: a missing field = unchanged; null
 * clears it (§10.2).
 */
export type SetDefaultUnitsRequestDto = Partial<Omit<DefaultUnitsDto, "item_id">>;

export interface ReviseFactorResponseDto {
  item: Partial<ItemUnitDto>;
  created_new_version: boolean;
  warning: string | null;
}

export interface FactorHistoryDto {
  id: string;
  unit_id: string;
  factor_to_base: string;
  effective_from: string;
  effective_to: string | null;
  revision_reason: string | null;
}

export interface FactorVersion {
  id: string;
  factorToBase: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  reason: string | null;
}

export interface DisplaySettingsRequestDto {
  show_dual_display: boolean;
  dual_display_unit_id?: string;
}

/* ---------- conversion (§11, §15) ---------- */

export interface ConvertRequestDto {
  item_id: string;
  from_unit_id: string;
  to_unit_id: string;
  qty: number;
}

export interface ConvertResultDto {
  item_id: string;
  from_unit_code: string;
  to_unit_code: string;
  qty_input: number;
  qty_converted: number;
  conversion_path: string[];
}

/* ---------- density (§14) ---------- */

export interface DensityDto {
  id: string;
  item_id: string;
  density_value: string;
  mass_unit_id: string;
  volume_unit_id: string;
  source: DensitySource;
  effective_from: string;
  effective_to: string | null;
}

export interface Density {
  value: string;
  massUnitId: string;
  volumeUnitId: string;
  source: DensitySource;
  effectiveFrom: string;
}

export interface SetDensityRequestDto {
  density_value: number;
  mass_unit_id: string;
  volume_unit_id: string;
  source: DensitySource;
}
