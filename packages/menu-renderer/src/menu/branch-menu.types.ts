/*
 * ==========================================
 * BRANCH MENU (Menu v2.0 §2.14)
 * ==========================================
 *
 * GET /menu/branch-menu?branch_id=&channel=&include_unavailable=
 *
 * M1 v2.1 §3.3: items carry is_featured,
 * badge_label(s), sort_order and builder;
 * combos carry badge_labels. An item or combo
 * not sold on the channel is left out by the
 * server (not `available: false`).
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
   * "Build your order" (M1 v2.1 §3.5): the
   * layer this option adds to the dish on
   * screen. layer_art is a front key (not
   * checked by the server: unknown = ignored),
   * layer_count 1–5, layer_image_url read-only
   * (/uploads/menu/modifier-layers/…).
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

  /*
   * Proposed (backend request): every picture of
   * the item, the main one first. Without it
   * the menu shows image_url only.
   */
  images?: string[] | null;
  is_open_price: boolean;
  price: string | null;
  min_amount: string | null;
  max_amount: string | null;
  price_source: string;
  tax_group_code: string | null;
  available: boolean;
  unavailable_reason: ItemUnavailableReason | null;

  /*
   * The menu shows them as a ribbon (M1 v2.1
   * §3.3). badge_label = the first language
   * of badge_labels.
   */
  is_featured?: boolean;
  badge_label?: string | null;
  badge_labels?: LocalizedText | null;
  sort_order?: number;
  modifier_groups: BranchMenuModifierGroupDto[];

  /*
   * Shown being built while options are
   * picked (M1 v2.1 §3.4; null = plain item).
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
  badge_labels?: LocalizedText | null;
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
