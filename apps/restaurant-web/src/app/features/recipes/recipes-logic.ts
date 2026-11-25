import {
  toApiError,
} from "@onsetway/api-client";

import type {
  Names,
} from "../menu/menu-common";

import type {
  CostLevel,
  RecipeDetail,
  SpecCard,
  VersionDetail,
} from "./recipes-common";

/*
 * ==========================================
 * RECIPES — PAGE RULES (no requests)
 * ==========================================
 */
const NUMBER = /^\d+([.,]\d{1,6})?$/;

export function toNum(value: string): number {
  return Number(value.trim().replace(",", "."));
}

export function isPositive(value: string): boolean {
  return NUMBER.test(value.trim()) && toNum(value) > 0;
}

/*
 * A number in [min, max]; empty is fine when
 * the field is optional.
 */
export function inRange(value: string, min: number, max: number, optional = true): boolean {
  if (!value.trim()) return optional;

  return NUMBER.test(value.trim()) && toNum(value) >= min && toNum(value) <= max;
}

/*
 * "150.000000" → "150", "0.0600" → "0.06".
 */
export function plainQty(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";

  const number = Number(value);

  return Number.isFinite(number) ? String(Number(number.toFixed(4))) : String(value);
}

/*
 * Costs come with up to 6 decimals; the price
 * formatter takes the 4-decimal money format.
 */
export function money4(value: string | number | null | undefined): string {
  const number = Number(value);

  return Number.isFinite(number) ? number.toFixed(4) : "0.0000";
}

export function levelTone(level: CostLevel | null | undefined): "success" | "warning" | "danger" | "neutral" {
  return level === "ok" ? "success" : level === "warning" ? "warning" : level === "critical" ? "danger" : "neutral";
}

// ---------- the version being worked on ----------
/*
 * The version on screen: the open one (draft or
 * waiting), else the approved one.
 */
export function shownVersion(recipe: RecipeDetail): VersionDetail | null {
  return recipe.open_version ?? recipe.current_version;
}

export type VersionAction = "edit" | "submit" | "withdraw" | "approve" | "reject" | "discard" | "newVersion";

/*
 * What the bar under the header offers. The
 * server still checks who may do what.
 */
export function versionActions(recipe: RecipeDetail, { canUpdate, canApprove }: { canUpdate: boolean; canApprove: boolean }): VersionAction[] {
  if (recipe.status === "archived") return [];

  const open = recipe.open_version;
  const out: VersionAction[] = [];

  if (open?.status === "draft" && canUpdate) out.push("edit", "submit");
  if (open?.status === "draft" && canUpdate && recipe.current_version) out.push("discard");
  if (open?.status === "pending_approval") {
    if (canUpdate) out.push("withdraw");
    if (canApprove) out.push("approve", "reject");
  }
  if (!open && recipe.current_version && canUpdate) out.push("newVersion");

  return out;
}

// ---------- yield and portion ----------
export interface YieldValues {
  yieldQty: string;
  yieldUomId: string;
  expected: string;
  input: string;
  output: string;
  portion: string;
  portionUomId: string;
  tolerance: string;
  notes: string;
}

export function yieldValues(version: VersionDetail | null): YieldValues {
  return {
    yieldQty: plainQty(version?.yield_qty ?? "1"),
    yieldUomId: version?.yield_uom_id ?? "",
    expected: plainQty(version?.expected_yield_pct),
    input: plainQty(version?.total_input_qty),
    output: plainQty(version?.total_output_qty),
    portion: plainQty(version?.portion_size),
    portionUomId: version?.portion_uom_id ?? "",
    tolerance: plainQty(version?.portion_tolerance_pct ?? "5"),
    notes: version?.notes ?? "",
  };
}

export type YieldField = "yieldQty" | "yieldUomId" | "expected" | "io" | "portion" | "tolerance";

export function yieldProblems(values: YieldValues): Partial<Record<YieldField, string>> {
  const out: Partial<Record<YieldField, string>> = {};

  if (!isPositive(values.yieldQty)) out.yieldQty = "errors.positive";
  if (!values.yieldUomId) out.yieldUomId = "errors.unit";
  if (!inRange(values.expected, 0, 100)) out.expected = "errors.percent";
  if (Boolean(values.input.trim()) !== Boolean(values.output.trim())) out.io = "errors.ioBoth";
  else if (values.input.trim() && (!isPositive(values.input) || !isPositive(values.output))) out.io = "errors.positive";
  if (Boolean(values.portion.trim()) !== Boolean(values.portionUomId)) out.portion = "errors.portionBoth";
  else if (values.portion.trim() && !isPositive(values.portion)) out.portion = "errors.positive";
  if (!inRange(values.tolerance, 0, 50)) out.tolerance = "errors.tolerance";

  return out;
}

const num = (value: string) => (value.trim() ? toNum(value) : null);

/*
 * New recipe: what's filled. Edit: every field,
 * `null` clears (the contract's PATCH rules).
 */
export function yieldBody(values: YieldValues, isNew: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    yield_qty: toNum(values.yieldQty),
    yield_uom_id: values.yieldUomId,
    expected_yield_pct: num(values.expected),
    total_input_qty: num(values.input),
    total_output_qty: num(values.output),
    portion_size: num(values.portion),
    portion_uom_id: values.portionUomId || null,
    portion_tolerance_pct: num(values.tolerance),
    notes: values.notes.trim() || null,
  };

  return isNew ? Object.fromEntries(Object.entries(body).filter(([, value]) => value !== null)) : body;
}

// ---------- ingredient lines ----------
export interface LineValues {
  itemId: string;
  qty: string;
  uomId: string;
  shrinkage: string;
  optional: boolean;
  notes: string;
}

export const emptyLine = (): LineValues => ({ itemId: "", qty: "", uomId: "", shrinkage: "", optional: false, notes: "" });

export function lineProblems(line: LineValues): Partial<Record<"item" | "qty" | "uom" | "shrinkage", string>> {
  const out: Partial<Record<"item" | "qty" | "uom" | "shrinkage", string>> = {};

  if (!line.itemId) out.item = "errors.item";
  if (!isPositive(line.qty)) out.qty = "errors.positive";
  if (!line.uomId) out.uom = "errors.unit";
  if (!inRange(line.shrinkage, 0, 99.99)) out.shrinkage = "errors.shrinkage";

  return out;
}

export function lineBody(line: LineValues, isNew: boolean): Record<string, unknown> {
  return {
    ...(isNew ? { inventory_item_id: line.itemId } : {}),
    net_qty: toNum(line.qty),
    uom_id: line.uomId,
    ...(line.shrinkage.trim() ? { shrinkage_pct: toNum(line.shrinkage) } : isNew ? {} : { shrinkage_pct: 0 }),
    is_optional: line.optional,
    notes: line.notes.trim() || (isNew ? undefined : null),
  };
}

// ---------- add-on option lines (§9) ----------
export interface OptionLineValues extends LineValues {
  key: string;
  direction: "add" | "remove";
}

/*
 * At most 50 lines, every line complete, and
 * the same item only once per direction.
 */
export function optionLinesProblem(lines: readonly OptionLineValues[]): string | null {
  if (lines.length > 50) return "errors.tooManyLines";
  if (lines.some((line) => Object.keys(lineProblems(line)).length)) return "errors.lineIncomplete";

  const seen = new Set<string>();

  for (const line of lines) {
    const id = `${line.itemId}|${line.direction}`;

    if (seen.has(id)) return "errors.lineRepeated";
    seen.add(id);
  }

  return null;
}

export function optionLinesBody(lines: readonly OptionLineValues[]): Record<string, unknown>[] {
  return lines.map((line) => ({
    inventory_item_id: line.itemId,
    direction: line.direction,
    net_qty: toNum(line.qty),
    uom_id: line.uomId,
    ...(line.shrinkage.trim() ? { shrinkage_pct: toNum(line.shrinkage) } : {}),
  }));
}

// ---------- settings ----------
export interface SettingsValues {
  approvers: string[];
  warning: string;
  critical: string;
  substitute: string;
  yieldGap: string;
  interval: string;
}

export function settingsProblems(values: SettingsValues): Partial<Record<keyof SettingsValues, string>> {
  const out: Partial<Record<keyof SettingsValues, string>> = {};

  if (!values.approvers.length) out.approvers = "errors.approvers";
  if (!inRange(values.warning, 0, 100, false)) out.warning = "errors.percent";
  if (!inRange(values.critical, 0, 100, false)) out.critical = "errors.percent";
  else if (inRange(values.warning, 0, 100, false) && toNum(values.warning) > toNum(values.critical)) out.critical = "errors.thresholdOrder";
  if (!inRange(values.substitute, 0, 100, false)) out.substitute = "errors.percent";
  if (!inRange(values.yieldGap, 0, 100, false)) out.yieldGap = "errors.percent";
  if (!/^\d+$/.test(values.interval.trim()) || toNum(values.interval) < 1 || toNum(values.interval) > 1440) out.interval = "errors.interval";

  return out;
}

/*
 * Only what this person may change: an
 * accountant sends cost fields only, else the
 * server refuses the whole request.
 */
export function settingsBody(values: SettingsValues, { kitchen, cost }: { kitchen: boolean; cost: boolean }): Record<string, unknown> {
  return {
    ...(kitchen ? { approver_role_codes: values.approvers, yield_variance_warning_pts: toNum(values.yieldGap), auto_86_interval_minutes: toNum(values.interval) } : {}),
    ...(cost ? { food_cost_warning_pct: toNum(values.warning), food_cost_critical_pct: toNum(values.critical), substitute_approval_pct: toNum(values.substitute) } : {}),
  };
}

// ---------- spec card (§12) ----------
/*
 * The instructions per menu language (v1.5
 * §3.7), falling back to the older ar/en fields.
 */
export function instructionsOf(card: SpecCard): Names {
  const names: Names = { ...(card.plating_instructions ?? {}) };

  if (!names.ar && card.plating_instructions_ar) names.ar = card.plating_instructions_ar;
  if (!names.en && card.plating_instructions_en) names.en = card.plating_instructions_en;

  return names;
}

/*
 * Only what changed; an emptied text or time is
 * sent as `null` (it clears).
 */
export function cardBody(before: SpecCard, values: { instructions: Names; vessel: string; prep: string; cook: string; steps?: Names }): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const old = instructionsOf(before);
  const changed: Record<string, string | null> = {};

  for (const code of new Set([...Object.keys(old), ...Object.keys(values.instructions)])) {
    const next = (values.instructions[code] ?? "").trim();

    if (next !== (old[code] ?? "")) changed[code] = next || null;
  }

  if (Object.keys(changed).length) body.plating_instructions = changed;

  /*
   * Steps only once the server keeps them
   * (the card carries the field).
   */
  if (values.steps && before.preparation_steps !== undefined) {
    const oldSteps = before.preparation_steps ?? {};
    const stepsChanged: Record<string, string | null> = {};

    for (const code of new Set([...Object.keys(oldSteps), ...Object.keys(values.steps)])) {
      const next = (values.steps[code] ?? "").trim();

      if (next !== (oldSteps[code] ?? "")) stepsChanged[code] = next || null;
    }

    if (Object.keys(stepsChanged).length) body.preparation_steps = stepsChanged;
  }
  if (values.vessel.trim() !== (before.serving_vessel ?? "")) body.serving_vessel = values.vessel.trim() || null;

  const time = (value: string) => (value.trim() ? Number(value) : null);

  if (time(values.prep) !== before.prep_time_minutes) body.prep_time_minutes = time(values.prep);
  if (time(values.cook) !== before.cook_time_minutes) body.cook_time_minutes = time(values.cook);

  return body;
}

// ---------- Auto 86 (§13) ----------
export type BranchState = "available" | "auto" | "manual" | "short";

/*
 * The badge for one branch: paused by the
 * check, paused by hand, short but still on sale
 * (Auto 86 off), or fine.
 */
export function branchState(row: { suspended: boolean; suspended_by_auto: boolean; can_make: boolean }): BranchState {
  if (row.suspended) return row.suspended_by_auto ? "auto" : "manual";

  return row.can_make ? "available" : "short";
}

// ---------- history (§14) ----------
export const EVENT_TYPES = [
  "recipe_created",
  "recipe_archived",
  "branch_copy_created",
  "version_created",
  "version_submitted",
  "version_rejected",
  "version_approved",
  "spec_card_updated",
  "substitute_added",
  "substitute_approved",
  "cost_snapshot",
  "auto_86_setting",
  "auto_86_item",
  "batch_produced",
] as const;

/*
 * Q2 §1: a recipe's name in the reader's
 * language, then the main one, then the old
 * single name. Works for a recipe (name/names)
 * and for rows that carry recipe_name/recipe_names.
 */
export function recipeName(
  row: { name?: string | null; names?: Names | null; recipe_name?: string | null; recipe_names?: Names | null },
  language: string,
  primary?: string,
): string {
  const names = row.names ?? row.recipe_names ?? {};
  const fallback = row.name ?? row.recipe_name ?? "";

  return names[language] || (primary ? names[primary] : "") || fallback || Object.values(names).find(Boolean) || "";
}

/*
 * What went into the pot, in the yield unit:
 * the ingredients' net quantities that can be
 * converted to it (same kind of unit: g/kg,
 * ml/l). Lines in other kinds (pieces) are
 * left out; null when none can be counted.
 */
export function ingredientsInputTotal(
  lines: readonly { net_qty: string; uom_id: string }[],
  yieldUomId: string,
  units: readonly { id: string; categoryId: string; factorToCategoryBase: string }[],
): number | null {
  const target = units.find((unit) => unit.id === yieldUomId);

  if (!target || !Number(target.factorToCategoryBase)) return null;

  let total = 0;
  let counted = 0;

  for (const line of lines) {
    const unit = units.find((row) => row.id === line.uom_id);
    const qty = Number(line.net_qty);

    if (!unit || unit.categoryId !== target.categoryId || !Number.isFinite(qty)) continue;

    total += (qty * Number(unit.factorToCategoryBase)) / Number(target.factorToCategoryBase);
    counted += 1;
  }

  return counted ? Math.round(total * 10000) / 10000 : null;
}

/*
 * 409 ORDER_CLOSED_REOPEN_FIRST (2026-11): the
 * batch belongs to a closed production order —
 * reopen the order first (that reverses its
 * variance entry). The order's number, or ""
 * when the server didn't send it; null = some
 * other error.
 */
export function closedOrderOf(error: unknown): string | null {
  const apiError = toApiError(error);

  if (apiError.code !== "ORDER_CLOSED_REOPEN_FIRST") return null;

  const orderNo = apiError.data?.order_no;

  return typeof orderNo === "string" || typeof orderNo === "number" ? String(orderNo) : "";
}
