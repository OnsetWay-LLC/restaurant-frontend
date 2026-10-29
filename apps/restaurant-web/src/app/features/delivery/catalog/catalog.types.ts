/*
 * ==========================================
 * PLATFORM PRICE LISTS + ITEM MATCHING
 * (DLV v1 §6–§7)
 * ==========================================
 *
 * Part 5c. A price list per company — general
 * or for one branch — built from the
 * delivery prices of the menu plus a markup,
 * rounded; draft → published → archived.
 * Then the company's own catalogue matched to
 * our items (one-to-one or a meal made of
 * several).
 */

// ---------- §6 price lists ----------
export const PRICE_LIST_STATUSES = ["draft", "published", "archived"] as const;

export type PriceListStatus = (typeof PRICE_LIST_STATUSES)[number];

export type MarkupMode = "percent" | "amount" | "none";

export const ROW_KINDS = ["item", "combo", "modifier"] as const;

export type RowKind = (typeof ROW_KINDS)[number];

export interface PriceListDto {
  id: string;
  provider_id: string;
  provider_name: string | null;
  branch_id: string | null;
  branch_name: string | null;
  name: string;
  markup_mode: MarkupMode;
  markup_percent: string | null;
  markup_amount: string | null;
  rounding_step: string | null;
  currency_code: string;
  status: PriceListStatus;
  version_no: number;
  effective_from: string | null;
  generated_at: string | null;
  published_at: string | null;
  counts: { items: number; combos: number; modifiers: number; overrides: number };
}

export interface PriceList {
  id: string;
  providerId: string;
  providerName: string | null;
  branchId: string | null;
  branchName: string | null;
  name: string;
  markupMode: MarkupMode;
  markupPercent: number | null;
  markupAmount: number | null;
  roundingStep: number | null;
  currency: string;
  status: PriceListStatus;
  version: number;
  effectiveFrom: string | null;
  generatedAt: string | null;
  publishedAt: string | null;
  counts: { items: number; combos: number; modifiers: number; overrides: number };
}

export interface SavePriceListDto {
  branch_id?: string | null;
  name: string;
  markup_mode: MarkupMode;
  markup_percent?: number | null;
  markup_amount?: number | null;
  rounding_step?: number | null;
  currency_code?: string | null;
  effective_from?: string | null;
}

export interface PriceRowDto {
  id: string;
  kind: RowKind;
  menu_item_id: string | null;
  combo_id: string | null;
  modifier_option_id: string | null;
  name: string;
  names?: Record<string, string> | null;
  group_name: string | null;
  base_price: string;
  price: string;
  is_override: boolean;
  is_orphaned: boolean;
  below_base: boolean;
}

export interface PriceRow {
  id: string;
  kind: RowKind;
  name: string;
  groupName: string | null;
  basePrice: number;
  price: number;
  isOverride: boolean;
  isOrphaned: boolean;
  belowBase: boolean;
}

export interface PriceRowParams {
  kind?: RowKind;
  overridden?: boolean;
  orphaned?: boolean;
  belowBase?: boolean;
  search?: string;
  page: number;
  limit: number;
}

export interface GenerateSummaryDto {
  items: number;
  combos: number;
  modifiers: number;
  overrides_kept: number;
  orphaned: number;
  open_price_skipped: number;
  missing_price: { kind: RowKind; id: string; name: string }[];
  modifiers_skipped_currency: boolean;
}

/*
 * The rows named by DLV_PRICE_LIST_ORPHANED /
 * DLV_PRICE_BELOW_BASE.
 */
export interface ProblemRow {
  id: string;
  kind: RowKind;
  name: string;
  basePrice: number | null;
  price: number | null;
}

// ---------- §7 item matching ----------
export type CatalogKind = "item" | "modifier";

export interface CatalogEntryDto {
  id: string;
  code: string;
  name: string;
  price: string | null;
  kind?: CatalogKind;
  branch_id?: string | null;
  mapped?: boolean;
}

export interface CatalogEntry {
  id: string;
  code: string;
  name: string;
  price: number | null;
  mapped: boolean;
}

export interface CatalogImportEntry {
  code: string;
  name: string;
  price?: number;
}

export type TargetType = "menu_item" | "combo" | "modifier_option";

export interface SuggestionDto {
  catalog_id: string;
  provider_code: string;
  provider_name: string;
  best: { target_type: TargetType; target_id: string; name: string; score: number } | null;
  alternatives: { target_type: TargetType; target_id: string; name: string; score: number }[];
}

export interface MappingComponentDto {
  menu_item_id: string | null;
  combo_id: string | null;
  name: string | null;
  quantity: string | number;
  status?: string | null;
  archived?: boolean;
}

export interface MappingDto {
  id: string;
  kind: CatalogKind;
  branch_id?: string | null;
  branch_name?: string | null;
  provider_code: string;
  provider_name: string | null;
  mapping_type: "one_to_one" | "composite";
  match_source: "manual" | "suggested_confirmed";
  similarity_score: string | number | null;
  status: "active" | "void";
  components: MappingComponentDto[];
  modifier_option: { id: string; name: string | null } | null;
  broken: boolean;
}

export interface Mapping {
  id: string;
  kind: CatalogKind;
  branchName: string | null;
  code: string;
  providerName: string | null;
  type: "one_to_one" | "composite";
  source: "manual" | "suggested_confirmed";
  score: number | null;
  isActive: boolean;
  components: { name: string; quantity: number; broken: boolean }[];
  modifierName: string | null;
  broken: boolean;
}

export interface SaveMappingDto {
  branch_id?: string | null;
  kind: CatalogKind;
  provider_code: string;
  provider_name?: string | null;
  mapping_type: "one_to_one" | "composite";
  components?: { menu_item_id?: string; combo_id?: string; quantity: number }[];
  modifier_option_id?: string;
  similarity_score?: number;
}

export interface CoverageDto {
  catalog_total: number;
  mapped: number;
  catalog_unmapped: CatalogEntryDto[];
  broken: MappingDto[];
  system_not_on_platform: { target_type: "menu_item" | "combo"; id: string; name: string }[];
}
