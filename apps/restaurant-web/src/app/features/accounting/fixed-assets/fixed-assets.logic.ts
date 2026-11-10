import {
  addMonths,
  fromUnits,
  isDay,
  isMonth,
  monthOf,
  normalAmount,
  optionalAmountProblem,
  positiveProblem,
  reasonProblem,
  textOrUndefined,
  units,
  type Problems,
  type Tone,
} from "../n7-common";

import type {
  AssetCategory,
  AssetSettings,
  AssetStatus,
  DepreciationMethod,
  Disposal,
  DisposalStatus,
  FixedAsset,
} from "./fixed-assets.types";

/*
 * ==========================================
 * FIXED ASSETS — PURE LOGIC (N7 §2)
 * ==========================================
 */
export const ASSET_STATUSES: readonly AssetStatus[] = ["active", "fully_depreciated", "disposal_pending", "disposed"];
export const ASSET_TONE: Record<AssetStatus, Tone> = { active: "success", fully_depreciated: "info", disposal_pending: "warning", disposed: "neutral" };
export const METHODS: readonly DepreciationMethod[] = ["straight_line", "declining_balance"];
export const DISPOSAL_STATUSES: readonly DisposalStatus[] = ["pending", "approved", "rejected", "cancelled"];
export const DISPOSAL_TONE: Record<DisposalStatus, Tone> = { pending: "warning", approved: "success", rejected: "danger", cancelled: "neutral" };
export const MAX_LIFE_MONTHS = 1200;
export const DEFAULT_DECLINING_FACTOR = "2";

// ---------- the asset form ----------
export interface AssetValues {
  branch_id: string;
  category_id: string;
  name: string;
  acquisition_date: string;
  in_service_date: string;
  acquisition_cost: string;
  salvage_value: string;
  useful_life_months: string;
  depreciation_method: DepreciationMethod | "";
  declining_factor: string;
  cost_center_id: string;
  serial_no: string;
  reference: string;
  description: string;
  post_acquisition: boolean;
  offset_account_id: string;
}

export type AssetField =
  | "branch_id"
  | "category_id"
  | "name"
  | "acquisition_date"
  | "in_service_date"
  | "acquisition_cost"
  | "salvage_value"
  | "useful_life_months"
  | "declining_factor"
  | "offset_account_id";

export function assetValues(asset?: FixedAsset | null, branchId = ""): AssetValues {
  return {
    branch_id: asset?.branch_id ?? branchId,
    category_id: asset?.category_id ?? "",
    name: asset?.name ?? "",
    acquisition_date: asset?.acquisition_date ?? "",
    in_service_date: asset?.in_service_date ?? "",
    acquisition_cost: asset ? normalAmount(asset.acquisition_cost) : "",
    salvage_value: asset?.salvage_value ? normalAmount(asset.salvage_value) : "",
    useful_life_months: asset?.useful_life_months ? String(asset.useful_life_months) : "",
    depreciation_method: asset?.depreciation_method ?? "",
    declining_factor: asset?.declining_factor !== undefined && asset?.declining_factor !== null ? String(asset.declining_factor) : "",
    cost_center_id: asset?.cost_center_id ?? "",
    serial_no: asset?.serial_no ?? "",
    reference: asset?.reference ?? "",
    description: asset?.description ?? "",
    post_acquisition: false,
    offset_account_id: "",
  };
}

/*
 * A category's defaults fill the method and
 * the life when the user hasn't typed them.
 */
export function withCategoryDefaults(values: AssetValues, category: AssetCategory | undefined): AssetValues {
  if (!category) return values;

  return {
    ...values,
    depreciation_method: values.depreciation_method || category.default_method || "",
    useful_life_months: values.useful_life_months || (category.default_life_months ? String(category.default_life_months) : ""),
  };
}

const WHOLE = /^\d+$/;
const FACTOR = /^\d+(\.\d{1,4})?$/;

export function assetProblems(values: AssetValues, isNew: boolean): Problems<AssetField> {
  const out: Problems<AssetField> = {};

  if (isNew && !values.branch_id) out.branch_id = "n7.errors.required";
  if (isNew && !values.category_id) out.category_id = "n7.errors.required";
  if (!values.name.trim()) out.name = "n7.errors.required";
  else if (values.name.trim().length > 200) out.name = "n7.errors.tooLong";
  if (!isDay(values.acquisition_date)) out.acquisition_date = "n7.errors.required";
  if (values.in_service_date && !isDay(values.in_service_date)) out.in_service_date = "n7.errors.day";
  else if (isDay(values.in_service_date) && isDay(values.acquisition_date) && values.in_service_date < values.acquisition_date) out.in_service_date = "fixedAssets.errors.serviceBeforeAcquisition";

  const cost = positiveProblem(values.acquisition_cost);

  if (cost) out.acquisition_cost = cost;

  const salvage = optionalAmountProblem(values.salvage_value);

  if (salvage) out.salvage_value = salvage;
  else if (!cost && values.salvage_value.trim() && (units(values.salvage_value) ?? 0n) >= (units(values.acquisition_cost) ?? 0n)) out.salvage_value = "fixedAssets.errors.salvageTooHigh";

  if (values.useful_life_months.trim()) {
    const life = Number(values.useful_life_months);

    if (!WHOLE.test(values.useful_life_months.trim()) || life < 1 || life > MAX_LIFE_MONTHS) out.useful_life_months = "fixedAssets.errors.life";
  }

  if (values.depreciation_method === "declining_balance" && values.declining_factor.trim()) {
    if (!FACTOR.test(values.declining_factor.trim()) || Number(values.declining_factor) <= 0 || Number(values.declining_factor) > 10) out.declining_factor = "fixedAssets.errors.factor";
  }

  if (isNew && values.post_acquisition && !values.offset_account_id) out.offset_account_id = "n7.errors.required";

  return out;
}

/*
 * POST: everything typed. PATCH: only what
 * changed, and never the locked money fields.
 */
export function assetBody(values: AssetValues, before?: FixedAsset | null, locked = false): Record<string, unknown> {
  const full: Record<string, unknown> = {
    name: values.name.trim(),
    acquisition_date: values.acquisition_date,
    in_service_date: values.in_service_date || undefined,
    acquisition_cost: normalAmount(values.acquisition_cost),
    salvage_value: values.salvage_value.trim() ? normalAmount(values.salvage_value) : undefined,
    useful_life_months: values.useful_life_months.trim() ? Number(values.useful_life_months) : undefined,
    depreciation_method: values.depreciation_method || undefined,
    declining_factor: values.depreciation_method === "declining_balance" && values.declining_factor.trim() ? Number(values.declining_factor) : undefined,
    cost_center_id: values.cost_center_id || undefined,
    serial_no: textOrUndefined(values.serial_no),
    reference: textOrUndefined(values.reference),
    description: textOrUndefined(values.description),
  };

  if (!before) {
    const body: Record<string, unknown> = { branch_id: values.branch_id, category_id: values.category_id, ...full };

    if (values.post_acquisition && values.offset_account_id) body.acquisition_posting = { offset_account_id: values.offset_account_id };

    return dropUndefined(body);
  }

  const initial = assetValues(before);
  const out: Record<string, unknown> = {};
  const metadata = ["name", "cost_center_id", "serial_no", "reference", "description"] as const;
  const money = ["acquisition_date", "in_service_date", "acquisition_cost", "salvage_value", "useful_life_months", "depreciation_method", "declining_factor"] as const;

  for (const key of metadata) {
    if (values[key].trim() !== initial[key].trim()) out[key] = values[key].trim() || null;
  }

  if (!locked) {
    for (const key of money) {
      if (String(values[key]).trim() !== String(initial[key]).trim()) out[key] = full[key] ?? null;
    }
  }

  return out;
}

function dropUndefined(body: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

/*
 * Money fields are locked once a depreciation
 * or the purchase entry is posted (409
 * FA_EDIT_LOCKED_AFTER_DEPRECIATION → use
 * adjust-cost).
 */
export function isAssetLocked(asset: Pick<FixedAsset, "financial_locked" | "acquisition_entry_id" | "schedule" | "status">): boolean {
  if (asset.financial_locked) return true;
  if (asset.acquisition_entry_id) return true;
  if (asset.status !== "active") return true;

  return (asset.schedule ?? []).some((row) => row.status === "posted");
}

export const canDispose = (asset: Pick<FixedAsset, "status">) => asset.status === "active" || asset.status === "fully_depreciated";
export const canEditAsset = (asset: Pick<FixedAsset, "status">) => asset.status !== "disposed";

// ---------- schedule preview ----------
export interface PreviewRow {
  month: string;
  amount: string;
  bookValue: string;
}

/*
 * The plan the server will build (estimate
 * only; the real schedule comes back with the
 * saved asset). Straight line: equal months,
 * the last one takes the rounding. Declining
 * balance: factor ÷ life of the book value,
 * never below the salvage value.
 */
export function previewSchedule(values: Pick<AssetValues, "acquisition_date" | "in_service_date" | "acquisition_cost" | "salvage_value" | "useful_life_months" | "depreciation_method" | "declining_factor">): PreviewRow[] {
  const cost = units(values.acquisition_cost);
  const salvage = values.salvage_value.trim() ? units(values.salvage_value) : 0n;
  const life = Number(values.useful_life_months);
  const start = values.in_service_date || values.acquisition_date;

  if (cost === null || salvage === null || cost <= 0n || salvage >= cost || !WHOLE.test(values.useful_life_months.trim()) || life < 1 || life > MAX_LIFE_MONTHS || !isDay(start)) return [];

  const base = cost - salvage;
  const first = monthOf(start);
  const rows: PreviewRow[] = [];
  let book = cost;

  if (values.depreciation_method === "declining_balance") {
    const factor = Number(values.declining_factor.trim() || DEFAULT_DECLINING_FACTOR);

    if (!Number.isFinite(factor) || factor <= 0) return [];

    const scaled = BigInt(Math.round(factor * 10_000));

    for (let index = 0; index < life; index += 1) {
      const remaining = book - salvage;

      if (remaining <= 0n) break;

      let amount = index === life - 1 ? remaining : (book * scaled) / (BigInt(life) * 10_000n);

      if (amount > remaining) amount = remaining;

      book -= amount;
      rows.push({ month: addMonths(first, index), amount: fromUnits(amount), bookValue: fromUnits(book) });
    }

    return rows;
  }

  const monthly = base / BigInt(life);

  for (let index = 0; index < life; index += 1) {
    const amount = index === life - 1 ? book - salvage : monthly;

    book -= amount;
    rows.push({ month: addMonths(first, index), amount: fromUnits(amount), bookValue: fromUnits(book) });
  }

  return rows;
}

// ---------- categories ----------
export interface CategoryValues {
  code: string;
  name_ar: string;
  name_en: string;
  default_method: DepreciationMethod | "";
  default_life_months: string;
  asset_account_id: string;
  accumulated_account_id: string;
  expense_account_id: string;
  gain_loss_account_id: string;
}

export type CategoryField = "code" | "name_ar" | "name_en" | "default_life_months" | "asset_account_id" | "accumulated_account_id" | "expense_account_id";

export function categoryValues(category?: AssetCategory | null): CategoryValues {
  return {
    code: category?.code ?? "",
    name_ar: category?.name_ar ?? "",
    name_en: category?.name_en ?? "",
    default_method: category?.default_method ?? "",
    default_life_months: category?.default_life_months ? String(category.default_life_months) : "",
    asset_account_id: category?.asset_account_id ?? "",
    accumulated_account_id: category?.accumulated_account_id ?? "",
    expense_account_id: category?.expense_account_id ?? "",
    gain_loss_account_id: category?.gain_loss_account_id ?? "",
  };
}

const CODE = /^[A-Za-z0-9._-]{1,30}$/;

export function categoryProblems(values: CategoryValues, isNew: boolean): Problems<CategoryField> {
  const out: Problems<CategoryField> = {};

  if (isNew && !CODE.test(values.code.trim())) out.code = values.code.trim() ? "fixedAssets.errors.code" : "n7.errors.required";
  if (!values.name_ar.trim()) out.name_ar = "n7.errors.required";
  else if (values.name_ar.trim().length > 150) out.name_ar = "n7.errors.tooLong";
  if (values.name_en.trim().length > 150) out.name_en = "n7.errors.tooLong";

  if (values.default_life_months.trim()) {
    const life = Number(values.default_life_months);

    if (!WHOLE.test(values.default_life_months.trim()) || life < 1 || life > MAX_LIFE_MONTHS) out.default_life_months = "fixedAssets.errors.life";
  }

  if (!values.asset_account_id) out.asset_account_id = "n7.errors.required";
  if (!values.accumulated_account_id) out.accumulated_account_id = "n7.errors.required";
  if (!values.expense_account_id) out.expense_account_id = "n7.errors.required";

  return out;
}

export function categoryBody(values: CategoryValues, bookId: string | null, before?: AssetCategory | null): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name_ar: values.name_ar.trim(),
    name_en: values.name_en.trim() || (before ? null : undefined),
    default_method: values.default_method || (before ? null : undefined),
    default_life_months: values.default_life_months.trim() ? Number(values.default_life_months) : before ? null : undefined,
  };

  if (!before || !before.accounts_locked) {
    body.asset_account_id = values.asset_account_id;
    body.accumulated_account_id = values.accumulated_account_id;
    body.expense_account_id = values.expense_account_id;
    body.gain_loss_account_id = values.gain_loss_account_id || (before ? null : undefined);
  }

  if (!before) {
    body.code = values.code.trim();
    if (bookId) body.book_branch_id = bookId;
  }

  return dropUndefined(body);
}

// ---------- settings ----------
export function settingsProblem(settings: Pick<AssetSettings, "job_day">): string | null {
  return Number.isInteger(settings.job_day) && settings.job_day >= 1 && settings.job_day <= 28 ? null : "fixedAssets.errors.jobDay";
}

// ---------- actions ----------
export interface AdjustValues {
  amount: string;
  offset_account_id: string;
  effective_date: string;
  reason: string;
}

export function adjustProblems(values: AdjustValues): Problems<keyof AdjustValues> {
  const out: Problems<keyof AdjustValues> = {};
  const amount = positiveProblem(values.amount);

  if (amount) out.amount = amount;
  if (!values.offset_account_id) out.offset_account_id = "n7.errors.required";
  if (!isDay(values.effective_date)) out.effective_date = "n7.errors.required";

  const reason = reasonProblem(values.reason);

  if (reason) out.reason = reason;

  return out;
}

export const adjustBody = (values: AdjustValues) => ({ amount: normalAmount(values.amount), offset_account_id: values.offset_account_id, effective_date: values.effective_date, reason: values.reason.trim() });

export interface DisposeValues {
  disposal_date: string;
  proceeds: string;
  proceeds_account_id: string;
  reason: string;
}

export function disposeProblems(values: DisposeValues): Problems<keyof DisposeValues> {
  const out: Problems<keyof DisposeValues> = {};

  if (!isDay(values.disposal_date)) out.disposal_date = "n7.errors.required";

  const proceeds = optionalAmountProblem(values.proceeds);

  if (proceeds) out.proceeds = proceeds;
  else if ((units(values.proceeds) ?? 0n) > 0n && !values.proceeds_account_id) out.proceeds_account_id = "fixedAssets.errors.proceedsAccount";

  if (values.reason.trim().length > 500) out.reason = "n7.errors.reasonLong";

  return out;
}

export function disposeBody(values: DisposeValues): Record<string, unknown> {
  const hasProceeds = (units(values.proceeds) ?? 0n) > 0n;

  return dropUndefined({
    disposal_date: values.disposal_date,
    proceeds: hasProceeds ? normalAmount(values.proceeds) : undefined,
    proceeds_account_id: hasProceeds ? values.proceeds_account_id : undefined,
    reason: textOrUndefined(values.reason),
  });
}

/*
 * The approve/reject buttons: the right
 * permission, still pending, and not the one
 * who asked (403 SELF_APPROVAL_NOT_ALLOWED).
 */
export function canDecideDisposal(disposal: Pick<Disposal, "status" | "requested_by">, userId: string | null | undefined, canApprove: boolean): boolean {
  return canApprove && disposal.status === "pending" && Boolean(userId) && disposal.requested_by !== userId;
}

/*
 * No depreciation for a month that hasn't
 * ended (FA_PERIOD_NOT_ENDED).
 */
export function runMonthProblem(month: string, today: string): string | null {
  if (!isMonth(month)) return "n7.errors.required";

  return month >= monthOf(today) ? "fixedAssets.errors.monthNotEnded" : null;
}

export function forecastRangeProblem(from: string, to: string): string | null {
  if (!isMonth(from) || !isMonth(to)) return "n7.errors.required";

  return from > to ? "n7.errors.range" : null;
}

/*
 * Forecast rows → one row per month with a
 * total and the amount of each branch.
 */
export function forecastByMonth(rows: readonly { period_month: string; branch_id?: string | null; amount: string }[]): { month: string; total: string; branches: Record<string, string> }[] {
  const months = new Map<string, { total: bigint; branches: Map<string, bigint> }>();

  for (const row of rows) {
    const entry = months.get(row.period_month) ?? { total: 0n, branches: new Map<string, bigint>() };
    const amount = units(row.amount) ?? 0n;
    const branch = row.branch_id ?? "";

    entry.total += amount;
    entry.branches.set(branch, (entry.branches.get(branch) ?? 0n) + amount);
    months.set(row.period_month, entry);
  }

  return [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, entry]) => ({ month, total: fromUnits(entry.total), branches: Object.fromEntries([...entry.branches.entries()].map(([key, value]) => [key, fromUnits(value)])) }));
}
