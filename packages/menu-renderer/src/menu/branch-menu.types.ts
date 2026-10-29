/*
 * ==========================================
 * BRANCH MENU (Menu v2.0 §2.14)
 * ==========================================
 *
 * GET /menu/branch-menu?branch_id=&channel=&include_unavailable=
 *
 * What a guest can order in one branch and
 * channel. Both menus (digital and print)
 * render from this shape, so the preview with
 * sample data and the real menu go through
 * the same code.
 */

import type {
  BuilderKind,
} from "../builder/layer-art";

import type {
  LocalizedText,
} from "../branding/branding.types";

export const SALES_CHANNELS = ["dine_in", "takeaway", "delivery", "drive_thru", "kiosk", "qr_order"] as const;

export type SalesChannel = (typeof SALES_CHANNELS)[number];

export const ALLERGENS = [
  "gluten",
  "dairy",
  "eggs",
  "nuts",
  "peanuts",
  "fish",
  "shellfish",
  "soy",
  "sesame",
  "mustard",
  "celery",
  "sulphites",
] as const;

export type Allergen = (typeof ALLERGENS)[number];

export type ItemUnavailableReason =
  | "item_not_active"
  | "other_branch"
  | "suspended"
  | "outside_schedule"
  | "price_missing"
  | "modifier_unavailable";

/*
 * component_unavailable (weekly edits v2 §3):
 * a slot the guest must fill has nothing
 * available in this branch (checked down
 * through combos inside combos).
 */
export type ComboUnavailableReason = "outside_schedule" | "price_missing" | "slot_unavailable" | "component_unavailable";

export interface BranchMenuOptionDto {
  id: string;
  name: string;
  names: LocalizedText;
  price_delta: string;
  is_default: boolean;
  sort_order: number;

  /*
   * "Build your order" (front proposal, see
   * builder/layer-art.ts): the layer this
   * option adds to the dish on screen.
   */
  layer_art?: string | null;
  layer_image_url?: string | null;
  layer_count?: number | null;
}

export interface BranchMenuModifierGroupDto {
  id: string;
  name: string;
  names: LocalizedText;
  min_select: number;
  max_select: number;
  is_required: boolean;
  display_order: number;
  options: BranchMenuOptionDto[];
}

export interface BranchMenuItemDto {
  id: string;
  name: string;
  names: LocalizedText;
  description: string | null;
  descriptions: LocalizedText;
  sku: string | null;
  calories: number | null;
  allergens: Allergen[];
  has_image: boolean;
  image_url: string | null;
  is_open_price: boolean;
  price: string | null;
  min_amount: string | null;
  max_amount: string | null;
  price_source: string;
  tax_group_code: string | null;
  available: boolean;
  unavailable_reason: ItemUnavailableReason | null;

  /*
   * Menu v1.1 list fields, kept on the item:
   * the menu shows them as a ribbon.
   */
  is_featured?: boolean;
  badge_label?: string | null;
  modifier_groups: BranchMenuModifierGroupDto[];

  /*
   * Shown being built while options are
   * picked (front proposal).
   */
  builder?: BuilderKind | null;
}

export interface BranchMenuCategoryDto {
  id: string;
  name: string;
  names: LocalizedText;
  has_image: boolean;
  image_url: string | null;
  level: number;
  sort_order: number;
  items: BranchMenuItemDto[];
  children: BranchMenuCategoryDto[];
}

export interface BranchMenuSlotItemDto {
  item_id: string;
  name: string;
  names: LocalizedText;
  price_delta: string;
  available: boolean;
  modifier_groups: BranchMenuModifierGroupDto[];
}

export interface BranchMenuSlotDto {
  id: string;
  name: string;
  names: LocalizedText;
  min_select: number;
  max_select: number;
  items: BranchMenuSlotItemDto[];
}

export interface BranchMenuComboDto {
  id: string;
  name: string;
  names: LocalizedText;
  description: string | null;
  descriptions: LocalizedText;
  category_id: string | null;
  sku: string | null;
  calories: number | null;
  allergens: Allergen[];
  has_image: boolean;
  image_url: string | null;
  base_price: string;
  price: string | null;
  price_source: string;
  tax_group_code: string | null;
  sort_order: number;
  is_featured: boolean;
  badge_label: string | null;
  available: boolean;
  unavailable_reason: ComboUnavailableReason | null;
  slots: BranchMenuSlotDto[];
}

export interface BranchMenuDto {
  branch_id: string;
  channel: SalesChannel;
  currency_code: string;
  menu_languages: string[];
  menu_version: number;
  local_time: string;
  local_day_of_week: number;
  categories: BranchMenuCategoryDto[];
  combos: BranchMenuComboDto[];
}
