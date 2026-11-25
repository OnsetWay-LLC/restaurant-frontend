import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  useAllUnits,
} from "../inventory/uom/uom.queries";

import {
  unitLabel,
} from "../inventory/uom/uom-logic";

import {
  useMenuLanguages,
} from "../menu/use-menu-languages";

import {
  recipeName,
} from "./recipes-logic";

import {
  menuGet,
  menuSend,
  menuUpload,
  type Names,
} from "../menu/menu-common";

/*
 * ==========================================
 * RECIPES — SHARED (RCP v1.4 + v1.5)
 * ==========================================
 *
 * Every recipe query lives under ["recipes", …].
 * A write refreshes recipes and the menu (cost
 * per channel, Auto 86 pauses, an item's recipe).
 * Quantities go out as numbers and come back as
 * strings.
 */
export const RCP = {
  settingsView: "rcp.settings.view",
  settingsConfigure: "rcp.settings.configure",
  settingsCost: "rcp.settings.configure_cost",
  view: "rcp.recipe.view",
  create: "rcp.recipe.create",
  update: "rcp.recipe.update",
  productionCreate: "rcp.production.create",
  productionView: "rcp.production.view",
  auditView: "rcp.recipe_audit.view",
} as const;

export type RecipeType = "menu" | "prep";
export type RecipeStatus = "draft" | "active" | "archived";
export type VersionStatus = "draft" | "pending_approval" | "approved" | "superseded";
export type CostLevel = "ok" | "warning" | "critical";

// ---------- settings (§2, §13, v1.5 §3.1) ----------
export interface KitchenSettings {
  approver_role_codes: string[];
  food_cost_warning_pct: string;
  food_cost_critical_pct: string;
  substitute_approval_pct: string;
  yield_variance_warning_pts: string;
  auto_86_interval_minutes?: number;
  auto_86_last_run_at?: string | null;
  available_roles: { code: string; name: string }[];
  updated_at?: string | null;
}

// ---------- recipes (§3, v1.5 §3.3) ----------
export interface RecipeRow {
  id: string;
  recipe_type: RecipeType;
  name: string;
  /* Q2 §1: the name in each menu language. */
  names?: Names | null;
  menu_item_id: string | null;
  menu_item_name: string | null;
  output_item_id: string | null;
  output_item_name: string | null;
  branch_id: string | null;
  branch_name: string | null;
  source_recipe_id: string | null;
  status: RecipeStatus;
  current_version_id: string | null;
  current_version_no: number | null;
  open_version_no: number | null;
  open_version_status: VersionStatus | null;
  source_version_no?: number | null;
  source_current_version_no?: number | null;
  source_outdated?: boolean | null;
  updated_at?: string;
}

export interface IngredientLine {
  id: string;
  inventory_item_id: string;
  item_name: string;
  item_sku?: string | null;
  net_qty: string;
  uom_id: string;
  uom_code: string;
  shrinkage_pct: string | null;
  gross_qty: string;
  base_qty: string;
  base_uom_id?: string;
  base_uom_code: string;
  is_optional: boolean;
  sort_order: number;
  notes: string | null;
  prep_recipe_id: string | null;
  prep_recipe_name: string | null;
  warnings: string[];
}

export interface VersionDetail {
  id: string;
  recipe_id: string;
  version_no: number;
  status: VersionStatus;
  yield_qty: string;
  yield_uom_id: string;
  yield_uom_code: string;
  expected_yield_pct: string | null;
  total_input_qty: string | null;
  total_output_qty: string | null;
  actual_yield_pct: string | null;
  portion_size: string | null;
  portion_uom_id: string | null;
  /* Q2 §4 */
  portion_uom_code?: string | null;
  portion_tolerance_pct: string | null;
  portion_min: string | null;
  portion_max: string | null;
  notes: string | null;
  rejection_reason: string | null;
  submitted_by: string | null;
  submitted_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at?: string;
  levels: number;
  warnings: string[];
  ingredients: IngredientLine[];
  /* Q2 §2: on the open version only. */
  can_approve?: boolean;
}

export interface RecipeDetail extends RecipeRow {
  current_version: VersionDetail | null;
  open_version: VersionDetail | null;
}

export interface IngredientOption {
  id: string;
  sku: string;
  name: string;
  base_uom_id: string;
  base_uom_code: string;
  moving_avg_cost: string;
  prep_recipe_id: string | null;
  prep_recipe_name: string | null;
}

export interface PendingApproval {
  recipe_id: string;
  recipe_name: string;
  recipe_names?: Names | null;
  recipe_type: RecipeType;
  branch_id: string | null;
  branch_name: string | null;
  version_id: string;
  version_no: number;
  submitted_by: string;
  submitted_by_name: string;
  submitted_at: string;
  is_new_recipe: boolean;
  can_approve: boolean;
}

// ---------- cost (§8, v1.5 §3.4, §3.8) ----------
export interface CostLine {
  ingredient_id: string;
  inventory_item_id: string;
  item_name: string;
  is_optional: boolean;
  base_qty: string;
  base_uom_code: string;
  unit_cost: string;
  unit_cost_source: "inventory_average" | "sub_recipe" | "missing";
  line_cost: string;
  sub_recipe: RecipeCost | null;
}

export interface FoodCost {
  channel: string;
  price: string | null;
  food_cost_pct: string | null;
  level: CostLevel | null;
}

export interface RecipeCost {
  recipe_id: string;
  recipe_name: string;
  recipe_names?: Names | null;
  recipe_type: RecipeType;
  version_id: string;
  version_no: number;
  version_status: VersionStatus;
  output_qty: string;
  output_uom_code: string;
  cost_total: string;
  cost_per_unit: string;
  cost_complete: boolean;
  warnings: string[];
  lines: CostLine[];
  food_cost: FoodCost[] | null;
  thresholds: { warning_pct: string; critical_pct: string };
  currency_code?: string;
  currency_mismatch?: boolean;
}

export interface CostComparison {
  current: RecipeCost | null;
  proposed: RecipeCost | null;
  cost_per_unit_diff: string | null;
  cost_per_unit_diff_pct: string | null;
}

export interface CostSnapshot {
  id: string;
  version_no: number;
  reason: "approval" | "manual_recalc";
  cost_total: string;
  cost_per_unit: string;
  cost_complete: boolean;
  computed_at: string;
}

export interface CostReport {
  branch_id: string | null;
  channel: string;
  thresholds: { warning_pct: string; critical_pct: string };
  rows: {
    recipe_id: string;
    recipe_name: string;
    recipe_names?: Names | null;
    is_branch_copy: boolean;
    menu_item_id: string;
    menu_item_name: string;
    cost_per_unit: string;
    cost_complete: boolean;
    price: string | null;
    price_source: string | null;
    food_cost_pct: string | null;
    level: CostLevel | null;
    currency_code: string;
    price_currency_code: string | null;
    currency_mismatch: boolean;
  }[];
}

// ---------- add-on ingredients (§9) ----------
export interface OptionIngredients {
  modifier_option_id: string;
  option_name: string;
  group_name: string;
  lines: {
    id: string;
    inventory_item_id: string;
    item_name: string;
    direction: "add" | "remove";
    net_qty: string;
    uom_id: string;
    uom_code: string;
    shrinkage_pct: string | null;
    base_qty: string;
    base_uom_code: string;
    unit_cost: string;
    line_cost: string;
    cost_missing: boolean;
  }[];
  cost_added: string;
  cost_removed: string;
  net_cost: string;
}

// ---------- substitutes (§10, v1.5 §3.5) ----------
export interface Substitute {
  id: string;
  recipe_id: string;
  original_item_id: string;
  original_item_name: string;
  substitute_item_id: string;
  substitute_item_name: string;
  conversion_ratio: string;
  status: "approved" | "pending_approval" | "rejected";
  notes: string | null;
  created_by: string;
  approved_by: string | null;
  rejection_reason?: string | null;
  original_cost: string | null;
  substitute_cost: string | null;
  cost_delta: string | null;
  cost_delta_pct: string | null;
  usable: boolean;
  /* Q2 §3 */
  can_approve?: boolean;
}

// ---------- batches (§11, v1.5 §3.6) ----------
export interface ProductionPreview {
  recipe_id: string;
  recipe_name: string;
  recipe_names?: Names | null;
  is_branch_copy: boolean;
  version_no: number;
  output_item_name: string;
  planned_qty: string;
  qty_uom_code: string;
  output_base_qty: string;
  base_uom_code: string;
  lines: {
    inventory_item_id: string;
    item_name: string;
    is_optional: boolean;
    required_qty: string;
    base_uom_code: string;
    on_hand: string;
    shortage: string;
    unit_cost: string;
    estimated_cost: string;
    cost_missing: boolean;
  }[];
  estimated_cost: string;
  estimated_unit_cost: string;
  can_produce: boolean;
}

export interface Production {
  id: string;
  production_no: string;
  recipe_id: string;
  recipe_name: string;
  recipe_names?: Names | null;
  version_no: number;
  branch_name: string | null;
  warehouse_id: string;
  warehouse_name: string;
  output_item_name: string;
  planned_qty: string;
  actual_qty: string;
  qty_uom_code: string;
  output_base_qty: string;
  base_uom_code: string;
  yield_pct: string;
  total_cost: string;
  unit_cost: string;
  cost_complete: boolean;
  expiry_date: string;
  notes: string | null;
  produced_at: string;
  currency_code?: string;
  reversed_at?: string | null;
  reverse_reason?: string | null;
  lines?: { id: string; item_name: string; base_qty: string; base_uom_code: string; total_cost: string }[];
  warnings?: string[];
}

// ---------- spec card (§12, v1.5 §3.7) ----------
export interface SpecCard {
  recipe_id: string;
  version_id: string;
  version_no: number;
  version_status: VersionStatus;
  has_card: boolean;
  photo_url: string | null;
  plating_instructions?: Names | null;
  plating_instructions_ar: string | null;
  plating_instructions_en: string | null;

  /*
   * Asked from the backend (2026-11-17): the
   * cooking steps, one per line, in each menu
   * language. Absent = the server doesn't keep
   * them yet (the field shows as not
   * connected).
   */
  preparation_steps?: Names | null;
  serving_vessel: string | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  total_time_minutes: number | null;
  yield_qty: string | null;
  yield_uom_code: string | null;
  portion_size: string | null;
  portion_uom_code: string | null;
  portion_min: string | null;
  portion_max: string | null;
  updated_at?: string | null;
}

// ---------- Auto 86 (§13) ----------
export interface MissingStock {
  inventory_item_id: string;
  item_name: string;
  base_uom_code: string;
  required_qty: string;
  on_hand: string;
  shortfall: string;
}

export interface RecipeAvailability {
  recipe_id: string;
  menu_item_name: string | null;
  auto_86_enabled: boolean;
  interval_minutes: number;
  last_run_at: string | null;
  branches: {
    branch_id: string;
    branch_name: string;
    is_branch_copy: boolean;
    auto_86_enabled: boolean;
    can_make: boolean;
    missing: MissingStock[];
    suspended: boolean;
    suspended_by_auto: boolean;
  }[];
  recent_events: {
    id: string;
    branch_name: string;
    action_taken: "disabled" | "enabled";
    trigger: "schedule" | "manual" | "production" | "setting";
    missing: MissingStock[];
    checked_at: string;
  }[];
}

// ---------- history (§14) ----------
export interface AuditEvent {
  event_type: string;
  occurred_at: string;
  actor_name: string | null;
  version_no: number | null;
  details: Record<string, unknown>;
}

export interface Change {
  field: string;
  before: string | number | null;
  after: string | number | null;
}

export interface VersionCompare {
  from: { id: string; version_no: number; status: VersionStatus };
  to: { id: string; version_no: number; status: VersionStatus };
  fields: Change[];
  ingredients: {
    added: { inventory_item_id: string; item_name: string; net_qty: string; uom_code: string }[];
    removed: { inventory_item_id: string; item_name: string; net_qty: string; uom_code: string }[];
    changed: { inventory_item_id: string; item_name: string; changes: Change[] }[];
  };
  spec_card: Change[];
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ---------- plumbing ----------
export function useRcpQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["recipes", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

export function useRcpMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["recipes"] });
      await client.invalidateQueries({ queryKey: ["menu"] });
    },
  });
}

const r = (id: string) => `/recipes/${id}`;
const v = (id: string, versionId: string) => `${r(id)}/versions/${versionId}`;

// settings
export const useKitchenSettings = (enabled = true) => useRcpQuery(["settings"], () => menuGet<KitchenSettings>("/recipes/settings"), enabled);
export const useSaveKitchenSettings = () => useRcpMutation((body: Record<string, unknown>) => menuSend<KitchenSettings>("put", "/recipes/settings", body));

// recipes
export const useRecipes = (params: Record<string, unknown>, enabled = true) => useRcpQuery(["list", params], () => menuGet<RecipeRow[]>("/recipes", params), enabled);
export const useRecipe = (id: string) => useRcpQuery(["detail", id], () => menuGet<RecipeDetail>(r(id)), Boolean(id));
export const useIngredientOptions = (search: string, enabled = true) => useRcpQuery(["ingredients", search], () => menuGet<IngredientOption[]>("/recipes/ingredient-options", { search }), enabled);
export const useCreateRecipe = () => useRcpMutation((body: Record<string, unknown>) => menuSend<RecipeDetail>("post", "/recipes", body));
export const useRenameRecipe = () => useRcpMutation(({ id, names }: { id: string; names: Names }) => menuSend<RecipeDetail>("patch", r(id), { names }));
export const useArchiveRecipe = () => useRcpMutation((id: string) => menuSend<RecipeDetail>("post", `${r(id)}/archive`));
export const useBranchCopy = () => useRcpMutation(({ id, branchId }: { id: string; branchId: string }) => menuSend<RecipeDetail>("post", `${r(id)}/branch-copies`, { branch_id: branchId }));
export const useRevertToHeadOffice = () => useRcpMutation((id: string) => menuSend<RecipeDetail>("post", `${r(id)}/revert-to-head-office`));

// versions (§4, §5)
export const useVersions = (id: string) => useRcpQuery(["versions", id], () => menuGet<VersionDetail[]>(`${r(id)}/versions`), Boolean(id));
export const useNewVersion = () => useRcpMutation((id: string) => menuSend<VersionDetail>("post", `${r(id)}/versions`));
export const usePatchVersion = () => useRcpMutation(({ id, versionId, body }: { id: string; versionId: string; body: Record<string, unknown> }) => menuSend<VersionDetail>("patch", v(id, versionId), body));
export const useDeleteVersion = () => useRcpMutation(({ id, versionId }: { id: string; versionId: string }) => menuSend<RecipeDetail>("delete", v(id, versionId)));
export const useAddIngredient = () => useRcpMutation(({ id, versionId, body }: { id: string; versionId: string; body: Record<string, unknown> }) => menuSend<VersionDetail>("post", `${v(id, versionId)}/ingredients`, body));
export const usePatchIngredient = () => useRcpMutation(({ id, versionId, lineId, body }: { id: string; versionId: string; lineId: string; body: Record<string, unknown> }) => menuSend<VersionDetail>("patch", `${v(id, versionId)}/ingredients/${lineId}`, body));
export const useDeleteIngredient = () => useRcpMutation(({ id, versionId, lineId }: { id: string; versionId: string; lineId: string }) => menuSend<VersionDetail>("delete", `${v(id, versionId)}/ingredients/${lineId}`));
export type VersionStep = "submit" | "withdraw" | "approve" | "reject";
export const useVersionStep = () => useRcpMutation(({ id, versionId, step, reason }: { id: string; versionId: string; step: VersionStep; reason?: string }) => menuSend<unknown>("post", `${v(id, versionId)}/${step}`, step === "reject" ? { reason } : undefined));
export const usePendingApprovals = (enabled = true) => useRcpQuery(["pending"], () => menuGet<PendingApproval[]>("/recipes/pending-approvals"), enabled);
export const useCompareVersions = (id: string, fromId: string, toId: string) => useRcpQuery(["compare", id, fromId, toId], () => menuGet<VersionCompare>(`${r(id)}/versions/compare`, { from_version_id: fromId, to_version_id: toId }), Boolean(id && fromId && toId && fromId !== toId));

// cost (§8, v1.5 §3.4)
export const useRecipeCost = (id: string, versionId?: string) => useRcpQuery(["cost", id, versionId ?? null], () => menuGet<RecipeCost>(`${r(id)}/cost`, { version_id: versionId }), Boolean(id));
export const useCostComparison = (id: string, enabled = true) => useRcpQuery(["cost-compare", id], () => menuGet<CostComparison>(`${r(id)}/cost-comparison`), Boolean(id) && enabled);
export const useCostSnapshots = (id: string) => useRcpQuery(["snapshots", id], () => menuGet<CostSnapshot[]>(`${r(id)}/cost-snapshots`), Boolean(id));
export const useRecalculate = () => useRcpMutation((id: string) => menuSend<RecipeCost>("post", `${r(id)}/cost/recalculate`));
export const useCostReport = (params: Record<string, unknown>) => useRcpQuery(["cost-report", params], () => menuGet<CostReport>("/recipes/cost-report", params));

// add-on ingredients (§9)
export const useOptionIngredients = (optionId: string) => useRcpQuery(["option", optionId], () => menuGet<OptionIngredients>(`/recipes/modifier-options/${optionId}/ingredients`), Boolean(optionId));
export const useSaveOptionIngredients = () => useRcpMutation(({ optionId, lines }: { optionId: string; lines: Record<string, unknown>[] }) => menuSend<OptionIngredients>("put", `/recipes/modifier-options/${optionId}/ingredients`, { lines }));

// substitutes (§10)
export const useSubstitutes = (id: string) => useRcpQuery(["substitutes", id], () => menuGet<Substitute[]>(`${r(id)}/substitutes`), Boolean(id));
export const useAddSubstitute = () => useRcpMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => menuSend<Substitute>("post", `${r(id)}/substitutes`, body));
export const useSubstituteStep = () =>
  useRcpMutation(({ id, substituteId, step, reason }: { id: string; substituteId: string; step: "approve" | "reject" | "delete"; reason?: string }) =>
    step === "delete" ? menuSend<unknown>("delete", `${r(id)}/substitutes/${substituteId}`) : menuSend<unknown>("post", `${r(id)}/substitutes/${substituteId}/${step}`, step === "reject" ? { reason } : undefined),
  );

// batches (§11, v1.5 §3.6)
export const useProductionPreview = (params: { recipe_id: string; warehouse_id: string; planned_qty: number }, enabled: boolean) =>
  useRcpQuery(["preview", params], () => menuGet<ProductionPreview>("/recipes/production/preview", params), enabled);
export const useProduce = () => useRcpMutation(({ body, key }: { body: Record<string, unknown>; key: string }) => menuSend<Production>("post", "/recipes/production", body, key));
export const useProductions = (params: Record<string, unknown>) => useRcpQuery(["productions", params], () => menuGet<Paged<Production>>("/recipes/production", params));
export const useProductionDetail = (id: string) => useRcpQuery(["production", id], () => menuGet<Production>(`/recipes/production/${id}`), Boolean(id));
export const useReverseProduction = () => useRcpMutation(({ id, reason }: { id: string; reason: string }) => menuSend<Production>("post", `/recipes/production/${id}/reverse`, { reason }));

// spec card (§12)
export const useSpecCard = (id: string, versionId?: string) => useRcpQuery(["card", id, versionId ?? null], () => menuGet<SpecCard>(`${r(id)}/spec-card`, { version_id: versionId }), Boolean(id));
const cardQuery = (versionId?: string) => (versionId ? `?version_id=${versionId}` : "");
export const useSaveSpecCard = () => useRcpMutation(({ id, versionId, body }: { id: string; versionId?: string; body: Record<string, unknown> }) => menuSend<SpecCard>("put", `${r(id)}/spec-card${cardQuery(versionId)}`, body));
export const useSpecPhoto = () =>
  useRcpMutation(({ id, versionId, file }: { id: string; versionId?: string; file: File | null }) =>
    file ? menuUpload<SpecCard>(`${r(id)}/spec-card/photo${cardQuery(versionId)}`, file) : menuSend<SpecCard>("delete", `${r(id)}/spec-card/photo${cardQuery(versionId)}`),
  );

// Auto 86 (§13)
export const useRecipeAvailability = (id: string, enabled = true) => useRcpQuery(["availability", id], () => menuGet<RecipeAvailability>(`${r(id)}/availability`), Boolean(id) && enabled);
export const useAuto86 = () => useRcpMutation(({ id, enabled }: { id: string; enabled: boolean }) => menuSend<RecipeAvailability>("patch", `${r(id)}/auto-86-settings`, { enabled }));
export const useCheckNow = () => useRcpMutation(() => menuSend<{ ran: boolean; checked: number; disabled: number; enabled: number }>("post", "/recipes/availability/check"));

// history (§14)
export const useAuditTrail = (id: string, params: Record<string, unknown>, enabled = true) => useRcpQuery(["audit", id, params], () => menuGet<Paged<AuditEvent>>(`${r(id)}/audit-trail`, params), Boolean(id) && enabled);

/*
 * A unit's short name for a code the server
 * sent (codes stay hidden).
 */
export function useUnitLabel(): (code: string | null | undefined) => string {
  const all =
    useAllUnits();

  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  return (code) => {
    if (!code) return "";

    const unit = (all.data ?? []).find((row) => row.code === code);

    return unit ? unitLabel(unit, t).short : code.toLowerCase();
  };
}

/*
 * Q2 §1: shows a recipe's name in the reader's
 * language (rows with name/names or
 * recipe_name/recipe_names).
 */
export function useRecipeName(): (row: Parameters<typeof recipeName>[0]) => string {
  const languages =
    useMenuLanguages();

  const language =
    i18n.resolvedLanguage ?? "en";

  return (row) => recipeName(row, language, languages[0]);
}
