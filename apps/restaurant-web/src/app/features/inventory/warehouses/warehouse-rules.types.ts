/*
 * ==========================================
 * WAREHOUSE RULES, OCCUPANCY & ACCESS
 * ==========================================
 *
 * W4 TRF/WHS §8 (FR-WHS-003…006, BR-WHS-12).
 * Permissions are checked on the warehouse's
 * branch (the restaurant's own warehouse
 * needs a restaurant-wide role).
 *
 * - rules: temperature range, capacity (+ its
 *   unit), allowed items mode, negative stock
 * - allowed items: the list strict mode
 *   enforces on stock coming IN
 * - occupancy: for display only (never blocks
 *   a receipt)
 * - access grants: one valid grant makes the
 *   warehouse restricted — only "operate"
 *   holders post manual / transfer / count
 *   movements on it (POS, purchasing and
 *   production are not affected)
 */
export const ALLOWED_ITEMS_MODES = [
  "off",
  "warn",
  "strict",
] as const;

export type AllowedItemsMode = (typeof ALLOWED_ITEMS_MODES)[number];

export interface WarehouseRulesDto {
  temp_min: string | number | null;
  temp_max: string | number | null;
  max_capacity: string | number | null;
  capacity_unit_id: string | null;
  allowed_items_mode: AllowedItemsMode;
  allow_negative_stock: boolean;
}

export interface WarehouseRules {
  tempMin: string | null;
  tempMax: string | null;
  maxCapacity: string | null;
  capacityUnitId: string | null;
  allowedItemsMode: AllowedItemsMode;
  allowNegativeStock: boolean;
}

export interface WarehouseRulesForm {
  tempMin: string;
  tempMax: string;
  maxCapacity: string;
  capacityUnitId: string;
  allowedItemsMode: AllowedItemsMode;
  allowNegativeStock: boolean;
}

export interface WarehouseRulesPatchDto {
  temp_min?: number | null;
  temp_max?: number | null;
  max_capacity?: number | null;
  capacity_unit_id?: string | null;
  allowed_items_mode?: AllowedItemsMode;
  allow_negative_stock?: boolean;
}

export interface AllowedItemDto {
  item_id?: string;
  id?: string;
  item_name?: string | null;
  name?: string | null;
}

export interface AllowedItem {
  itemId: string;
  name: string | null;
}

export type OccupancyStatus = "ok" | "warning" | "full" | "not_configured";

export interface OccupancyDto {
  max_capacity: string | number | null;
  capacity_unit_id: string | null;
  occupied: string | number | null;
  occupancy_percent: string | number | null;
  status: OccupancyStatus;
  items_counted: number | null;
  items_not_convertible: number | null;
}

export interface Occupancy {
  maxCapacity: string | null;
  capacityUnitId: string | null;
  occupied: string | null;
  percent: number | null;
  status: OccupancyStatus;
  itemsCounted: number;
  itemsNotConvertible: number;
}

export const ACCESS_LEVELS = [
  "view",
  "operate",
] as const;

export type AccessLevel = (typeof ACCESS_LEVELS)[number];

export interface AccessGrantDto {
  id: string;
  user_id: string;
  user_full_name?: string | null;
  full_name?: string | null;
  username?: string | null;
  access_level: AccessLevel;
  expires_at: string | null;
  created_at?: string | null;
}

export interface AccessGrant {
  id: string;
  userId: string;
  userName: string | null;
  level: AccessLevel;
  expiresAt: string | null;
}

export interface AccessGrantForm {
  userId: string;
  level: AccessLevel;

  /*
   * <input type="date"> or "" (no end).
   */
  expiresOn: string;
}

export interface CreateAccessGrantDto {
  user_id: string;
  access_level: AccessLevel;
  expires_at?: string;
}
