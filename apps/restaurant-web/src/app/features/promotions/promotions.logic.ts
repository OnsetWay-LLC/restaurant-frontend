import {
  codeFromName,
} from "../../lib/random-code";

/*
 * ==========================================
 * PROMOTIONS — PURE RULES (PRM v1.0)
 * ==========================================
 *
 * No React here: lifecycle, the wizard's values
 * ↔ request bodies, checks and small readers for
 * replies the contract doesn't spell out.
 */

// ---------- lists (§1, §2) ----------
export const PROMO_STATUSES = ["draft", "pending_approval", "approved", "scheduled", "active", "paused", "expired", "archived", "rejected"] as const;
export type PromoStatus = (typeof PROMO_STATUSES)[number];

export const PROMO_TYPES = [
  "percentage_discount",
  "fixed_amount_discount",
  "fixed_price",
  "bogo",
  "cross_item",
  "second_item_discount",
  "tiered_discount",
  "free_gift",
  "free_delivery",
  "loyalty_multiplier",
  "coupon",
  "bundle",
  "combo",
] as const;
export type PromoType = (typeof PROMO_TYPES)[number];

export const EXCLUSIVITY = ["stackable", "exclusive_in_group", "exclusive_global"] as const;
export type Exclusivity = (typeof EXCLUSIVITY)[number];

export const STACK_BASIS = ["original", "post_discount"] as const;
export type StackBasis = (typeof STACK_BASIS)[number];

export const CHANNELS = [
  "dine_in",
  "takeaway",
  "delivery",
  "delivery_own",
  "delivery_aggregator",
  "kiosk",
  "mobile_app",
  "web_ordering",
  "call_center",
  "drive_thru",
  "qr_order",
] as const;
export type Channel = (typeof CHANNELS)[number];

export const ORDER_TYPES = ["dine_in", "takeaway", "delivery", "drive_thru", "kiosk", "qr_order"] as const;

export const PAYMENT_METHODS = ["cash", "card", "cheque", "on_account", "credit", "wallet"] as const;

export const CONDITION_TYPES = [
  "cart_subtotal",
  "cart_item_count",
  "item_in_cart",
  "category_in_cart",
  "item_quantity",
  "channel",
  "branch",
  "order_type",
  "day_of_week",
  "time_range",
  "date_range",
  "customer_segment",
  "customer_first_order",
  "payment_method",
  "coupon_code",
  "loyalty_tier",
] as const;
export type ConditionType = (typeof CONDITION_TYPES)[number];

export const COMPARE_OPERATORS = ["gte", "gt", "eq", "lte", "lt"] as const;
export type CompareOperator = (typeof COMPARE_OPERATORS)[number];

export const BENEFIT_TYPES = [
  "percentage_discount",
  "fixed_amount_discount",
  "fixed_price",
  "free_item",
  "free_delivery",
  "points_multiplier",
  "bonus_points",
  "bogo",
  "cross_item",
  "second_item_discount",
] as const;
export type BenefitType = (typeof BENEFIT_TYPES)[number];

export const BENEFIT_SCOPES = ["order", "item", "category"] as const;
export type BenefitScope = (typeof BENEFIT_SCOPES)[number];

export const SELECTIONS = ["cheapest", "most_expensive", "same_item", "customer_choice"] as const;
export const GROUP_POLICIES = ["cheapest_matched", "most_expensive_matched"] as const;

export const TIER_BENEFITS = ["percentage_discount", "fixed_amount_discount", "free_delivery"] as const;
export const TIER_BASIS = ["subtotal", "eligible_items_subtotal"] as const;

export const CUSTOMER_SCOPE_TYPES = ["customer_segment", "is_first_order", "has_birthday_within_days", "lifetime_spend_gte", "specific_customer", "loyalty_tier"] as const;
export type CustomerScopeType = (typeof CUSTOMER_SCOPE_TYPES)[number];

export const LIMIT_TYPES = [
  "max_total_redemptions",
  "max_redemptions_per_customer",
  "max_redemptions_per_customer_per_day",
  "max_redemptions_per_day",
  "max_redemptions_per_branch",
  "min_order_amount",
  "max_order_amount",
  "min_items_count",
  "budget_amount",
  "max_total_discount_amount",
] as const;
export type LimitType = (typeof LIMIT_TYPES)[number];

export const MONEY_LIMITS: readonly LimitType[] = ["min_order_amount", "max_order_amount", "budget_amount", "max_total_discount_amount"];

export const COUPON_KINDS = ["single_use", "multi_use", "customer_specific"] as const;
export type CouponKind = (typeof COUPON_KINDS)[number];

export const COUPON_STATUSES = ["active", "disabled", "redeemed", "exhausted", "expired"] as const;

export const EXCEPTION_TYPES = ["extend_window", "extra_local_discount", "new_local_promotion"] as const;
export type ExceptionType = (typeof EXCEPTION_TYPES)[number];

export const EXCEPTION_STATUSES = ["pending", "approved", "rejected"] as const;

export const APPLICATION_STATUSES = ["pending", "committed", "reversed", "reversal"] as const;

export const VARIANCE_STATUSES = ["pending_review", "accepted", "disputed"] as const;

export const GRANULARITIES = ["day", "week", "month"] as const;

type Tone = "neutral" | "primary" | "info" | "success" | "warning" | "danger";

export const STATUS_TONE: Record<PromoStatus, Tone> = {
  draft: "neutral",
  pending_approval: "warning",
  approved: "info",
  scheduled: "info",
  active: "success",
  paused: "warning",
  expired: "neutral",
  archived: "neutral",
  rejected: "danger",
};

export function statusTone(status: string | null | undefined): Tone {
  return (STATUS_TONE as Record<string, Tone>)[status ?? ""] ?? "neutral";
}

// ---------- shared checks ----------
export const AMOUNT = /^\d{1,14}(\.\d{1,4})?$/;
const WHOLE = /^\d+$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const isAmount = (value: string) => AMOUNT.test(value.trim());

export function wholeIn(value: string, min: number, max: number): boolean {
  const text = value.trim();

  if (!WHOLE.test(text)) return false;

  const number = Number(text);

  return number >= min && number <= max;
}

export function percentOk(value: string): boolean {
  return isAmount(value) && Number(value) > 0 && Number(value) <= 100;
}

export const toggleIn = <T>(list: readonly T[], value: T): T[] => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

let keySeq = 0;

export function rowKey(prefix = "row"): string {
  keySeq += 1;

  return `${prefix}-${keySeq}`;
}

/*
 * "2026-11-10T09:30" (the browser's local time)
 * → ISO, and back.
 */
export function localToIso(local: string): string | undefined {
  if (!local.trim()) return undefined;

  const date = new Date(local);

  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function isoToLocal(iso: string | null | undefined): string {
  if (!iso) return "";

  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return "";

  const pad = (value: number) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/*
 * Hidden promotion code (§2: required, A–Z 0–9
 * _ -, 2–60). Made from the English name, else
 * the Arabic one gives "PROMO_XXXXXX".
 */
export const PROMO_CODE = /^[A-Z0-9][A-Z0-9_-]{1,59}$/;

export function promoCode(nameEn: string, nameAr: string, attempt = 0): string {
  return codeFromName(nameEn.trim() || nameAr, { prefix: "PROMO", attempt, max: 40 });
}

// ---------- lifecycle (§1) ----------
export type LifecycleAction = "edit" | "delete" | "submit" | "approve" | "approveFinance" | "reject" | "publish" | "pause" | "resume" | "archive" | "newVersion";

export interface ApprovalState {
  needsFinance: boolean;
  operationsDone: boolean;
  financeDone: boolean;
}

/*
 * What the screen offers in each state; the
 * server still decides (409 on a bad move).
 */
export function lifecycleActions(status: string, approvals: ApprovalState = { needsFinance: false, operationsDone: false, financeDone: false }): LifecycleAction[] {
  switch (status) {
    case "draft":
      return ["edit", "submit", "delete"];
    case "rejected":
      return ["edit", "submit"];
    case "pending_approval": {
      const out: LifecycleAction[] = [];

      if (!approvals.operationsDone) out.push("approve");
      if (approvals.needsFinance && !approvals.financeDone) out.push("approveFinance");
      out.push("reject");

      return out;
    }
    case "approved":
      return ["publish"];
    case "scheduled":
    case "active":
      return ["pause", "newVersion"];
    case "paused":
      return ["resume", "archive", "newVersion"];
    case "expired":
      return ["archive", "newVersion"];
    default:
      return [];
  }
}

export const isEditableStatus = (status: string) => status === "draft" || status === "rejected";

/*
 * GET /promotions/:id/approvals isn't spelled
 * out: read the usual names defensively.
 */
export function readApprovals(data: unknown): ApprovalState & { rows: { stage: string; by: string | null; at: string | null; comment: string | null }[] } {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const list = Array.isArray(box.items) ? box.items : Array.isArray(box.approvals) ? box.approvals : Array.isArray(data) ? data : [];
  const rows = (list as Record<string, unknown>[]).map((row) => ({
    stage: String(row.stage ?? row.approval_type ?? row.kind ?? "operations"),
    by: typeof row.approved_by_name === "string" ? row.approved_by_name : typeof row.approver_name === "string" ? row.approver_name : null,
    at: typeof row.approved_at === "string" ? row.approved_at : typeof row.created_at === "string" ? row.created_at : null,
    comment: typeof row.comment === "string" ? row.comment : typeof row.finance_justification_note === "string" ? row.finance_justification_note : null,
  }));
  const has = (stage: string) => rows.some((row) => row.stage.includes(stage));

  return {
    needsFinance: Boolean(box.requires_finance_approval ?? box.needs_finance ?? box.requires_finance ?? false),
    operationsDone: Boolean(box.operations_approved ?? box.operations_approved_at ?? has("operation")),
    financeDone: Boolean(box.finance_approved ?? box.finance_approved_at ?? has("finance")),
    rows,
  };
}

export function rejectProblem(reason: string): string | null {
  const length = reason.trim().length;

  return length < 3 ? "errors.reasonShort" : length > 500 ? "errors.tooLong" : null;
}

export function pauseProblem(reason: string): string | null {
  const length = reason.trim().length;

  return length < 3 ? "errors.reasonShort" : length > 300 ? "errors.tooLong" : null;
}

export function rollbackProblem(reason: string): string | null {
  const length = reason.trim().length;

  return length < 5 ? "errors.reasonShort5" : length > 500 ? "errors.tooLong" : null;
}

/*
 * Publish answers that ask for a second try.
 */
export type PublishRetry = "confirm" | "override" | "simulate" | null;

export function publishRetry(code: string | null): PublishRetry {
  if (code === "PRM_MARGIN_CONFIRM_REQUIRED") return "confirm";
  if (code === "PRM_MARGIN_OVERRIDE_REQUIRED") return "override";
  if (code === "PRM_SIMULATION_REQUIRED") return "simulate";

  return null;
}

// ---------- the wizard (§2) ----------
export interface ConditionValues {
  key: string;
  type: ConditionType;
  operator: CompareOperator;
  amount: string;
  ids: string[];
  minQty: string;
  from: string;
  to: string;
  text: string;
  flag: boolean;
}

export function newCondition(type: ConditionType = "cart_subtotal"): ConditionValues {
  return { key: rowKey("cond"), type, operator: "gte", amount: "", ids: [], minQty: "1", from: "", to: "", text: "", flag: true };
}

export interface BenefitValues {
  key: string;
  benefit_type: BenefitType;
  scope: BenefitScope;
  value: string;
  maxDiscount: string;
  maxPerOrder: string;
  itemIds: string[];
  categoryIds: string[];
  buyQty: string;
  getQty: string;
  getPercent: string;
  selection: (typeof SELECTIONS)[number];
  maxRepeats: string;
  triggerItemIds: string[];
  triggerMinQty: string;
  grantQty: string;
  groupSize: string;
  discountedPerGroup: string;
  policy: (typeof GROUP_POLICIES)[number];
  maxCoveredFee: string;
  quantity: string;
}

/*
 * The benefit that fits each type, picked first.
 */
export const DEFAULT_BENEFIT: Record<PromoType, BenefitType> = {
  percentage_discount: "percentage_discount",
  fixed_amount_discount: "fixed_amount_discount",
  fixed_price: "fixed_price",
  bogo: "bogo",
  cross_item: "cross_item",
  second_item_discount: "second_item_discount",
  tiered_discount: "percentage_discount",
  free_gift: "free_item",
  free_delivery: "free_delivery",
  loyalty_multiplier: "points_multiplier",
  coupon: "percentage_discount",
  bundle: "fixed_price",
  combo: "fixed_price",
};

export function newBenefit(type: BenefitType = "percentage_discount"): BenefitValues {
  return {
    key: rowKey("ben"),
    benefit_type: type,
    scope: "order",
    value: "",
    maxDiscount: "",
    maxPerOrder: "",
    itemIds: [],
    categoryIds: [],
    buyQty: "1",
    getQty: "1",
    getPercent: "100",
    selection: "cheapest",
    maxRepeats: "",
    triggerItemIds: [],
    triggerMinQty: "1",
    grantQty: "1",
    groupSize: "2",
    discountedPerGroup: "1",
    policy: "cheapest_matched",
    maxCoveredFee: "",
    quantity: "1",
  };
}

export interface TierValues {
  key: string;
  min_amount: string;
  benefit_type: (typeof TIER_BENEFITS)[number];
  value: string;
  basis: (typeof TIER_BASIS)[number];
}

export const newTier = (): TierValues => ({ key: rowKey("tier"), min_amount: "", benefit_type: "percentage_discount", value: "", basis: "subtotal" });

export interface SlotValues {
  key: string;
  name_ar: string;
  name_en: string;
  required_qty: string;
  is_mandatory: boolean;
  items: { menu_item_id: string; upcharge: string }[];
}

export const newSlot = (): SlotValues => ({ key: rowKey("slot"), name_ar: "", name_en: "", required_qty: "1", is_mandatory: true, items: [] });

export interface WindowRow {
  key: string;
  days: number[];
  start: string;
  end: string;
}

export interface ExcludedDate {
  key: string;
  date: string;
  reason: string;
}

export interface CustomerScopeValues {
  key: string;
  condition_type: CustomerScopeType;
  value: string;
  ids: string[];
}

export interface LimitValues {
  key: string;
  limit_type: LimitType;
  limit_value: string;
}

export interface WizardValues {
  name_ar: string;
  name_en: string;
  description: string;
  promo_type: PromoType;
  apply_on: "item" | "order";
  requires_coupon: boolean;
  item_ids: string[];
  category_ids: string[];
  bundle_price: string;
  max_applications: string;
  hint_threshold: string;
  rule_label: string;
  combinator: "and" | "or";
  conditions: ConditionValues[];
  benefits: BenefitValues[];
  tiers: TierValues[];
  slots: SlotValues[];
  valid_from: string;
  valid_to: string;
  windows: WindowRow[];
  excluded_dates: ExcludedDate[];
  all_channels: boolean;
  channels: string[];
  all_branches: boolean;
  branch_ids: string[];
  excluded_branch_ids: string[];
  customer_scopes: CustomerScopeValues[];
  limits: LimitValues[];
  no_limits_confirmed: boolean;
  priority: string;
  exclusivity: Exclusivity;
  stacking_group: string;
  stack_basis: StackBasis;
}

export function emptyWizard(type: PromoType = "percentage_discount"): WizardValues {
  return {
    name_ar: "",
    name_en: "",
    description: "",
    promo_type: type,
    apply_on: "order",
    requires_coupon: type === "coupon",
    item_ids: [],
    category_ids: [],
    bundle_price: "",
    max_applications: "",
    hint_threshold: "",
    rule_label: "",
    combinator: "and",
    conditions: [],
    benefits: [newBenefit(DEFAULT_BENEFIT[type])],
    tiers: type === "tiered_discount" ? [newTier()] : [],
    slots: type === "bundle" || type === "combo" ? [newSlot()] : [],
    valid_from: "",
    valid_to: "",
    windows: [],
    excluded_dates: [],
    all_channels: true,
    channels: [],
    all_branches: true,
    branch_ids: [],
    excluded_branch_ids: [],
    customer_scopes: [],
    limits: [],
    no_limits_confirmed: false,
    priority: "100",
    exclusivity: "stackable",
    stacking_group: "",
    stack_basis: "original",
  };
}

export const usesTiers = (type: PromoType) => type === "tiered_discount";
export const usesSlots = (type: PromoType) => type === "bundle" || type === "combo";
export const usesBundlePrice = (type: PromoType) => type === "bundle" || type === "combo" || type === "fixed_price";

export const WIZARD_STEPS = ["basics", "rule", "schedule", "where", "limits", "stacking", "review"] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];

export type Problems = Record<string, string>;

function conditionProblem(row: ConditionValues): string | null {
  switch (row.type) {
    case "cart_subtotal":
      return isAmount(row.amount) ? null : "errors.amount";
    case "cart_item_count":
      return wholeIn(row.amount, 1, 100000) ? null : "errors.whole";
    case "item_in_cart":
    case "category_in_cart":
    case "item_quantity":
      if (!row.ids.length) return "errors.pickOne";

      return wholeIn(row.minQty, 1, 1000) ? null : "errors.whole";
    case "channel":
    case "branch":
    case "order_type":
    case "day_of_week":
    case "customer_segment":
    case "payment_method":
    case "loyalty_tier":
      return row.ids.length ? null : "errors.pickOne";
    case "time_range":
      return TIME.test(row.from) && TIME.test(row.to) ? null : "errors.time";
    case "date_range":
      if (!DAY.test(row.from) || !DAY.test(row.to)) return "errors.date";

      return row.from <= row.to ? null : "errors.period";
    case "coupon_code":
      return row.text.trim().length >= 3 ? null : "errors.couponCode";
    default:
      return null;
  }
}

function benefitProblem(row: BenefitValues): string | null {
  const percentKind = row.benefit_type === "percentage_discount";
  const needsValue = ["percentage_discount", "fixed_amount_discount", "fixed_price", "points_multiplier", "bonus_points"].includes(row.benefit_type);

  if (needsValue && !isAmount(row.value)) return "errors.amount";
  if (percentKind && !percentOk(row.value)) return "errors.percent";
  if (row.maxDiscount && !isAmount(row.maxDiscount)) return "errors.amount";
  if (row.maxPerOrder && !wholeIn(row.maxPerOrder, 1, 1000)) return "errors.whole";
  if (row.scope !== "order" && !row.itemIds.length && !row.categoryIds.length && ["percentage_discount", "fixed_amount_discount", "fixed_price"].includes(row.benefit_type)) return "errors.target";

  switch (row.benefit_type) {
    case "bogo":
      if (!wholeIn(row.buyQty, 1, 100) || !wholeIn(row.getQty, 1, 100)) return "errors.whole";

      return percentOk(row.getPercent) ? null : "errors.percent";
    case "cross_item":
      if (!row.triggerItemIds.length || !row.itemIds.length) return "errors.target";
      if (!wholeIn(row.triggerMinQty, 1, 100) || !wholeIn(row.grantQty, 1, 100)) return "errors.whole";

      return percentOk(row.getPercent) ? null : "errors.percent";
    case "second_item_discount":
      if (!wholeIn(row.groupSize, 2, 20)) return "errors.groupSize";
      if (!wholeIn(row.discountedPerGroup, 1, Number(row.groupSize) - 1 || 1)) return "errors.whole";

      return percentOk(row.getPercent) ? null : "errors.percent";
    case "free_item":
      if (!row.itemIds.length) return "errors.target";

      return wholeIn(row.quantity, 1, 100) ? null : "errors.whole";
    case "free_delivery":
      return !row.maxCoveredFee || isAmount(row.maxCoveredFee) ? null : "errors.amount";
    default:
      return null;
  }
}

/*
 * Problems for one step (key = field), so the
 * wizard can stop on the first step that has any.
 */
export function stepProblems(step: WizardStep, values: WizardValues): Problems {
  const out: Problems = {};

  if (step === "basics") {
    const nameAr = values.name_ar.trim().length;

    if (nameAr < 2) out.name_ar = "errors.nameAr";
    else if (nameAr > 150) out.name_ar = "errors.tooLong";
    if (values.name_en.trim().length > 150) out.name_en = "errors.tooLong";
    if (values.description.length > 2000) out.description = "errors.tooLong";
    if (values.item_ids.length > 200) out.item_ids = "errors.tooManyItems";
    if (values.category_ids.length > 100) out.category_ids = "errors.tooManyCategories";
    if (values.bundle_price && !isAmount(values.bundle_price)) out.bundle_price = "errors.amount";
    if (values.max_applications && !wholeIn(values.max_applications, 1, 1000)) out.max_applications = "errors.whole";
    if (values.hint_threshold && !isAmount(values.hint_threshold)) out.hint_threshold = "errors.amount";
  }

  if (step === "rule") {
    if (values.rule_label.trim().length > 150) out.rule_label = "errors.tooLong";
    if (values.conditions.length > 49) out.conditions = "errors.tooManyConditions";

    values.conditions.forEach((row) => {
      const problem = conditionProblem(row);

      if (problem) out[`condition.${row.key}`] = problem;
    });

    if (!values.benefits.length && !usesTiers(values.promo_type)) out.benefits = "errors.benefitRequired";
    if (values.benefits.length > 20) out.benefits = "errors.tooManyBenefits";

    values.benefits.forEach((row) => {
      const problem = benefitProblem(row);

      if (problem) out[`benefit.${row.key}`] = problem;
    });

    if (usesTiers(values.promo_type)) {
      if (!values.tiers.length) out.tiers = "errors.tierRequired";

      const mins = values.tiers.map((tier) => tier.min_amount.trim());

      values.tiers.forEach((tier) => {
        if (!isAmount(tier.min_amount)) out[`tier.${tier.key}`] = "errors.amount";
        else if (tier.benefit_type !== "free_delivery" && !isAmount(tier.value)) out[`tier.${tier.key}`] = "errors.amount";
        else if (tier.benefit_type === "percentage_discount" && !percentOk(tier.value)) out[`tier.${tier.key}`] = "errors.percent";
      });

      if (new Set(mins).size !== mins.length) out.tiers = "errors.tierOverlap";
    }

    if (usesSlots(values.promo_type)) {
      if (!values.slots.length) out.slots = "errors.slotRequired";

      values.slots.forEach((slot) => {
        if (slot.name_ar.trim().length < 1) out[`slot.${slot.key}`] = "errors.slotName";
        else if (!wholeIn(slot.required_qty, 1, 50)) out[`slot.${slot.key}`] = "errors.whole";
        else if (!slot.items.length) out[`slot.${slot.key}`] = "errors.pickOne";
        else if (slot.items.some((item) => item.upcharge && !isAmount(item.upcharge))) out[`slot.${slot.key}`] = "errors.amount";
      });
    }
  }

  if (step === "schedule") {
    const from = localToIso(values.valid_from);
    const to = localToIso(values.valid_to);

    if (values.valid_from && !from) out.valid_from = "errors.date";
    if (values.valid_to && !to) out.valid_to = "errors.date";
    if (from && to && from >= to) out.valid_to = "errors.period";

    for (const row of values.windows) {
      if (!row.days.length) out.windows = "errors.noDays";
      else if (!TIME.test(row.start) || !TIME.test(row.end)) out.windows = "errors.time";
    }

    if (values.excluded_dates.some((row) => !DAY.test(row.date))) out.excluded_dates = "errors.date";
  }

  if (step === "where") {
    if (!values.all_channels && !values.channels.length) out.channels = "errors.pickOne";
    if (!values.all_branches && !values.branch_ids.length) out.branch_ids = "errors.pickOne";

    values.customer_scopes.forEach((row) => {
      if (row.condition_type === "customer_segment" || row.condition_type === "specific_customer" || row.condition_type === "loyalty_tier") {
        if (!row.ids.length) out[`customer.${row.key}`] = "errors.pickOne";
      } else if (row.condition_type === "has_birthday_within_days") {
        if (!wholeIn(row.value, 0, 366)) out[`customer.${row.key}`] = "errors.whole";
      } else if (row.condition_type === "lifetime_spend_gte") {
        if (!isAmount(row.value)) out[`customer.${row.key}`] = "errors.amount";
      }
    });
  }

  if (step === "limits") {
    if (values.limits.length > 12) out.limits = "errors.tooManyLimits";

    const types = values.limits.map((row) => row.limit_type);

    if (new Set(types).size !== types.length) out.limits = "errors.limitDuplicate";

    values.limits.forEach((row) => {
      const ok = MONEY_LIMITS.includes(row.limit_type) ? isAmount(row.limit_value) : wholeIn(row.limit_value, 1, 100_000_000);

      if (!ok) out[`limit.${row.key}`] = MONEY_LIMITS.includes(row.limit_type) ? "errors.amount" : "errors.whole";
    });

    if (!values.limits.length && !values.no_limits_confirmed) out.limits = "errors.limitsRequired";
  }

  if (step === "stacking") {
    if (!wholeIn(values.priority, 0, 10000)) out.priority = "errors.priority";
    if (values.exclusivity === "exclusive_in_group" && !values.stacking_group.trim()) out.stacking_group = "errors.groupRequired";
    if (values.stacking_group.trim().length > 60) out.stacking_group = "errors.tooLong";
  }

  return out;
}

export function firstStepWithProblems(values: WizardValues): WizardStep | null {
  return WIZARD_STEPS.find((step) => Object.keys(stepProblems(step, values)).length > 0) ?? null;
}

// ---------- bodies ----------
const trimmed = (value: string) => value.trim();

/*
 * Group code: A–Z 0–9 _ - (upper-cased by the
 * server too).
 */
export function groupCode(value: string): string {
  return value
    .normalize("NFKD")
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

export function promoParams(values: WizardValues): Record<string, unknown> {
  const params: Record<string, unknown> = {};

  if (values.item_ids.length || values.category_ids.length) params.eligible_items = { item_ids: values.item_ids, category_ids: values.category_ids };
  if (values.bundle_price.trim() && usesBundlePrice(values.promo_type)) params.bundle_price = trimmed(values.bundle_price);
  if (values.max_applications.trim()) params.max_applications = Number(values.max_applications);
  if (values.hint_threshold.trim()) params.hint_threshold = trimmed(values.hint_threshold);

  return params;
}

export function createBody(values: WizardValues, code: string): Record<string, unknown> {
  const body: Record<string, unknown> = {
    code,
    name_ar: trimmed(values.name_ar),
    promo_type: values.promo_type,
    apply_on: values.apply_on,
    requires_coupon: values.requires_coupon,
    priority: Number(values.priority) || 0,
    exclusivity: values.exclusivity,
    stack_basis: values.stack_basis,
  };

  if (values.name_en.trim()) body.name_en = trimmed(values.name_en);
  if (values.description.trim()) body.description = trimmed(values.description);

  const from = localToIso(values.valid_from);
  const to = localToIso(values.valid_to);

  if (from) body.valid_from = from;
  if (to) body.valid_to = to;
  if (values.stacking_group.trim()) body.stacking_group_code = groupCode(values.stacking_group);

  const params = promoParams(values);

  if (Object.keys(params).length) body.params = params;

  return body;
}

/*
 * PATCH: only the fields that may change (§2).
 */
export function patchBody(values: WizardValues): Record<string, unknown> {
  return {
    name_ar: trimmed(values.name_ar),
    name_en: trimmed(values.name_en) || null,
    description: trimmed(values.description) || null,
    requires_coupon: values.requires_coupon,
    apply_on: values.apply_on,
    params: promoParams(values),
  };
}

export function conditionLeaf(row: ConditionValues): Record<string, unknown> {
  switch (row.type) {
    case "cart_subtotal":
      return { type: row.type, operator: row.operator, value: trimmed(row.amount) };
    case "cart_item_count":
      return { type: row.type, operator: row.operator, value: Number(row.amount) };
    case "item_in_cart":
      return { type: row.type, value: { item_ids: row.ids, min_qty: Number(row.minQty) || 1 } };
    case "category_in_cart":
      return { type: row.type, value: { category_ids: row.ids, min_qty: Number(row.minQty) || 1 } };
    case "item_quantity":
      return { type: row.type, operator: row.operator, value: { item_ids: row.ids, min_qty: Number(row.minQty) || 1 } };
    case "day_of_week":
      return { type: row.type, operator: "in", value: [...row.ids].map(Number).sort((a, b) => a - b) };
    case "channel":
    case "branch":
    case "order_type":
    case "customer_segment":
    case "payment_method":
    case "loyalty_tier":
      return { type: row.type, operator: "in", value: row.ids };
    case "time_range":
    case "date_range":
      return { type: row.type, value: { from: row.from, to: row.to } };
    case "customer_first_order":
      return { type: row.type, operator: "eq", value: row.flag };
    case "coupon_code":
      return { type: row.type, operator: "eq", value: row.text.trim().toUpperCase() };
    default:
      return { type: row.type };
  }
}

/*
 * No rows = always (root null); one row = the
 * leaf itself; more = one and/or group (depth 2).
 */
export function conditionRoot(values: Pick<WizardValues, "conditions" | "combinator">): Record<string, unknown> | null {
  const leaves = values.conditions.map(conditionLeaf);

  if (!leaves.length) return null;
  if (leaves.length === 1) return leaves[0] ?? null;

  return { op: values.combinator, children: leaves };
}

function target(row: BenefitValues): Record<string, unknown> | undefined {
  return row.itemIds.length || row.categoryIds.length ? { item_ids: row.itemIds, category_ids: row.categoryIds } : undefined;
}

export function benefitBody(row: BenefitValues): Record<string, unknown> {
  const body: Record<string, unknown> = { benefit_type: row.benefit_type, scope: row.scope };
  const params: Record<string, unknown> = {};

  if (row.value.trim()) body.value_numeric = trimmed(row.value);
  if (row.maxDiscount.trim()) body.max_discount_amount = trimmed(row.maxDiscount);
  if (row.maxPerOrder.trim()) body.max_applications_per_order = Number(row.maxPerOrder);

  switch (row.benefit_type) {
    case "bogo":
      Object.assign(params, { buy_qty: Number(row.buyQty), get_qty: Number(row.getQty), get_discount_percent: trimmed(row.getPercent), selection: row.selection });
      if (row.maxRepeats.trim()) params.max_repeats = Number(row.maxRepeats);
      break;
    case "cross_item":
      Object.assign(params, {
        trigger_scope: { item_ids: row.triggerItemIds },
        trigger_min_qty: Number(row.triggerMinQty),
        grant_scope: { item_ids: row.itemIds },
        grant_qty: Number(row.grantQty),
        get_discount_percent: trimmed(row.getPercent),
      });
      break;
    case "second_item_discount":
      Object.assign(params, { group_size: Number(row.groupSize), discounted_qty_per_group: Number(row.discountedPerGroup), get_discount_percent: trimmed(row.getPercent), policy: row.policy });
      break;
    case "free_item":
      params.quantity = Number(row.quantity);
      break;
    case "free_delivery":
      if (row.maxCoveredFee.trim()) params.max_covered_fee = trimmed(row.maxCoveredFee);
      break;
    default:
      break;
  }

  const targets = row.benefit_type === "cross_item" ? undefined : target(row);

  if (targets) body.target_items = targets;
  if (Object.keys(params).length) body.params = params;

  return body;
}

export function scheduleBody(values: WizardValues): Record<string, unknown> {
  const body: Record<string, unknown> = {
    windows: values.windows.flatMap((row) => row.days.map((day) => ({ day_of_week: day, start: row.start, end: row.end }))),
    excluded_dates: values.excluded_dates.map((row) => (row.reason.trim() ? { date: row.date, reason: row.reason.trim() } : { date: row.date })),
  };
  const from = localToIso(values.valid_from);
  const to = localToIso(values.valid_to);

  if (from) body.valid_from = from;
  if (to) body.valid_to = to;

  return body;
}

export function scopeBody(values: WizardValues): Record<string, unknown> {
  return {
    all_channels: values.all_channels,
    channels: values.all_channels ? [] : values.channels,
    all_branches: values.all_branches,
    branch_ids: values.all_branches ? [] : values.branch_ids,
    excluded_branch_ids: values.all_branches ? values.excluded_branch_ids : [],
  };
}

export function customerScopeBody(values: WizardValues): Record<string, unknown> {
  return {
    scopes: values.customer_scopes.map((row) => {
      switch (row.condition_type) {
        case "is_first_order":
          return { condition_type: row.condition_type, value: true };
        case "has_birthday_within_days":
          return { condition_type: row.condition_type, value: Number(row.value) };
        case "lifetime_spend_gte":
          return { condition_type: row.condition_type, value: trimmed(row.value) };
        default:
          return { condition_type: row.condition_type, value: row.ids };
      }
    }),
  };
}

export function limitsBody(values: WizardValues): Record<string, unknown> {
  const limits = values.limits.map((row) => ({ limit_type: row.limit_type, limit_value: MONEY_LIMITS.includes(row.limit_type) ? trimmed(row.limit_value) : Number(row.limit_value) }));

  return limits.length ? { limits } : { limits: [], no_limits_confirmed: true };
}

export function tiersBody(values: WizardValues): Record<string, unknown> {
  const sorted = [...values.tiers].sort((a, b) => Number(a.min_amount) - Number(b.min_amount));

  return {
    tiers: sorted.map((tier, index) => ({
      tier_no: index + 1,
      min_amount: trimmed(tier.min_amount),
      benefit_type: tier.benefit_type,
      ...(tier.benefit_type !== "free_delivery" && tier.value.trim() ? { value_numeric: trimmed(tier.value) } : {}),
      basis: tier.basis,
    })),
  };
}

export function slotsBody(values: WizardValues): Record<string, unknown> {
  return {
    slots: values.slots.map((slot, index) => ({
      slot_no: index + 1,
      name_ar: trimmed(slot.name_ar),
      ...(slot.name_en.trim() ? { name_en: trimmed(slot.name_en) } : {}),
      required_qty: Number(slot.required_qty),
      is_mandatory: slot.is_mandatory,
      items: slot.items.map((item) => (item.upcharge.trim() ? { menu_item_id: item.menu_item_id, upcharge: trimmed(item.upcharge) } : { menu_item_id: item.menu_item_id })),
    })),
  };
}

export function stackingBody(values: WizardValues): Record<string, unknown> {
  return {
    priority: Number(values.priority) || 0,
    exclusivity: values.exclusivity,
    stack_basis: values.stack_basis,
    ...(values.stacking_group.trim() ? { stacking_group_code: groupCode(values.stacking_group) } : {}),
  };
}

// ---------- reading a definition back ----------
type Box = Record<string, unknown>;

const asBox = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const str = (value: unknown): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const strings = (value: unknown): string[] => asArray(value).map(str).filter(Boolean);

export interface DefinitionRule {
  id: string;
  label: string;
  root: unknown;
  benefits: Box[];
}

/*
 * GET /promotions/:id/definition — the shape
 * isn't spelled out; the usual names are read
 * and anything missing stays empty.
 */
export function readDefinition(data: unknown) {
  const box = asBox(data);
  const promotion = asBox(box.promotion ?? box);
  const rules = asArray(box.rules ?? promotion.rules).map((raw): DefinitionRule => {
    const rule = asBox(raw);

    return {
      id: str(rule.id),
      label: str(rule.label),
      root: rule.root ?? asBox(rule.conditions).root ?? rule.conditions ?? null,
      benefits: asArray(rule.benefits).map(asBox),
    };
  });
  const schedule = asBox(box.schedule);
  const scope = asBox(box.scope);
  const stacking = asBox(box.stacking);

  return {
    promotion,
    rules,
    schedule: {
      valid_from: str(schedule.valid_from ?? promotion.valid_from) || null,
      valid_to: str(schedule.valid_to ?? promotion.valid_to) || null,
      windows: asArray(schedule.windows ?? box.windows).map(asBox),
      excluded_dates: asArray(schedule.excluded_dates ?? box.excluded_dates).map(asBox),
    },
    scope: {
      all_channels: scope.all_channels === undefined ? !strings(scope.channels).length : Boolean(scope.all_channels),
      channels: strings(scope.channels),
      all_branches: scope.all_branches === undefined ? !strings(scope.branch_ids).length : Boolean(scope.all_branches),
      branch_ids: strings(scope.branch_ids),
      excluded_branch_ids: strings(scope.excluded_branch_ids),
    },
    customerScopes: asArray(asBox(box.customer_scope).scopes ?? box.customer_scopes ?? box.customer_scope).map(asBox),
    limits: asArray(asBox(box.limits).limits ?? box.limits).map(asBox),
    tiers: asArray(asBox(box.tiers).tiers ?? box.tiers).map(asBox),
    slots: asArray(asBox(box.slots).slots ?? box.slots).map(asBox),
    stacking: {
      priority: stacking.priority ?? promotion.priority,
      exclusivity: str(stacking.exclusivity ?? promotion.exclusivity),
      stacking_group_code: str(stacking.stacking_group_code ?? promotion.stacking_group_code),
      stack_basis: str(stacking.stack_basis ?? promotion.stack_basis),
    },
  };
}

export type Definition = ReturnType<typeof readDefinition>;

function conditionFromLeaf(raw: unknown): ConditionValues | null {
  const leaf = asBox(raw);
  const type = str(leaf.type) as ConditionType;

  if (!CONDITION_TYPES.includes(type)) return null;

  const row = newCondition(type);
  const value = leaf.value;
  const valueBox = asBox(value);
  const operator = str(leaf.operator) as CompareOperator;

  if (COMPARE_OPERATORS.includes(operator)) row.operator = operator;

  switch (type) {
    case "cart_subtotal":
    case "cart_item_count":
      row.amount = str(value);
      break;
    case "item_in_cart":
    case "item_quantity":
      row.ids = strings(valueBox.item_ids);
      row.minQty = str(valueBox.min_qty) || "1";
      break;
    case "category_in_cart":
      row.ids = strings(valueBox.category_ids);
      row.minQty = str(valueBox.min_qty) || "1";
      break;
    case "time_range":
    case "date_range":
      row.from = str(valueBox.from);
      row.to = str(valueBox.to);
      break;
    case "customer_first_order":
      row.flag = value !== false;
      break;
    case "coupon_code":
      row.text = str(value);
      break;
    default:
      row.ids = strings(value);
  }

  return row;
}

/*
 * A root back into rows: a leaf, or one and/or
 * group of leaves. Deeper trees can't be edited
 * here (`complex`).
 */
export function conditionsFromRoot(root: unknown): { combinator: "and" | "or"; conditions: ConditionValues[]; complex: boolean } {
  const box = asBox(root);

  if (!root || !Object.keys(box).length) return { combinator: "and", conditions: [], complex: false };

  if (box.op === "and" || box.op === "or") {
    const children = asArray(box.children);
    const rows = children.map(conditionFromLeaf);

    return {
      combinator: box.op,
      conditions: rows.filter((row): row is ConditionValues => row !== null),
      complex: rows.some((row) => row === null),
    };
  }

  if (box.op) return { combinator: "and", conditions: [], complex: true };

  const row = conditionFromLeaf(root);

  return { combinator: "and", conditions: row ? [row] : [], complex: !row };
}

export function benefitFromBody(raw: Box): BenefitValues {
  const type = (BENEFIT_TYPES as readonly string[]).includes(str(raw.benefit_type)) ? (str(raw.benefit_type) as BenefitType) : "percentage_discount";
  const row = newBenefit(type);
  const params = asBox(raw.params);
  const targets = asBox(raw.target_items);
  const scope = str(raw.scope) as BenefitScope;

  if (BENEFIT_SCOPES.includes(scope)) row.scope = scope;
  row.value = str(raw.value_numeric);
  row.maxDiscount = str(raw.max_discount_amount);
  row.maxPerOrder = str(raw.max_applications_per_order);
  row.itemIds = Array.isArray(raw.target_items) ? strings(raw.target_items) : strings(targets.item_ids);
  row.categoryIds = strings(targets.category_ids);
  row.buyQty = str(params.buy_qty) || row.buyQty;
  row.getQty = str(params.get_qty) || row.getQty;
  row.getPercent = str(params.get_discount_percent) || row.getPercent;
  row.maxRepeats = str(params.max_repeats);
  row.groupSize = str(params.group_size) || row.groupSize;
  row.discountedPerGroup = str(params.discounted_qty_per_group) || row.discountedPerGroup;
  row.maxCoveredFee = str(params.max_covered_fee);
  row.quantity = str(params.quantity) || row.quantity;
  row.triggerMinQty = str(params.trigger_min_qty) || row.triggerMinQty;
  row.grantQty = str(params.grant_qty) || row.grantQty;

  if ((SELECTIONS as readonly string[]).includes(str(params.selection))) row.selection = str(params.selection) as BenefitValues["selection"];
  if ((GROUP_POLICIES as readonly string[]).includes(str(params.policy))) row.policy = str(params.policy) as BenefitValues["policy"];
  if (type === "cross_item") {
    row.triggerItemIds = strings(asBox(params.trigger_scope).item_ids);
    row.itemIds = strings(asBox(params.grant_scope).item_ids);
  }

  return row;
}

/*
 * A saved promotion back into wizard values.
 */
export function wizardFromDefinition(definition: Definition): { values: WizardValues; complex: boolean; extraRules: number } {
  const promotion = definition.promotion;
  const type = ((PROMO_TYPES as readonly string[]).includes(str(promotion.promo_type)) ? str(promotion.promo_type) : "percentage_discount") as PromoType;
  const values = emptyWizard(type);
  const params = asBox(promotion.params);
  const eligible = asBox(params.eligible_items);
  const rule = definition.rules[0];
  const parsed = conditionsFromRoot(rule?.root ?? null);

  values.name_ar = str(promotion.name_ar);
  values.name_en = str(promotion.name_en);
  values.description = str(promotion.description);
  values.apply_on = promotion.apply_on === "item" ? "item" : "order";
  values.requires_coupon = Boolean(promotion.requires_coupon);
  values.item_ids = strings(eligible.item_ids);
  values.category_ids = strings(eligible.category_ids);
  values.bundle_price = str(params.bundle_price);
  values.max_applications = str(params.max_applications);
  values.hint_threshold = str(params.hint_threshold);
  values.rule_label = rule?.label ?? "";
  values.combinator = parsed.combinator;
  values.conditions = parsed.conditions;
  values.benefits = rule ? rule.benefits.map(benefitFromBody) : values.benefits;
  values.tiers = definition.tiers.map((tier) => ({
    key: rowKey("tier"),
    min_amount: str(tier.min_amount),
    benefit_type: ((TIER_BENEFITS as readonly string[]).includes(str(tier.benefit_type)) ? str(tier.benefit_type) : "percentage_discount") as TierValues["benefit_type"],
    value: str(tier.value_numeric),
    basis: tier.basis === "eligible_items_subtotal" ? "eligible_items_subtotal" : "subtotal",
  }));
  values.slots = definition.slots.map((slot) => ({
    key: rowKey("slot"),
    name_ar: str(slot.name_ar),
    name_en: str(slot.name_en),
    required_qty: str(slot.required_qty) || "1",
    is_mandatory: slot.is_mandatory !== false,
    items: asArray(slot.items).map((raw) => ({ menu_item_id: str(asBox(raw).menu_item_id), upcharge: str(asBox(raw).upcharge) })),
  }));
  values.valid_from = isoToLocal(definition.schedule.valid_from);
  values.valid_to = isoToLocal(definition.schedule.valid_to);
  values.windows = windowRows(definition.schedule.windows);
  values.excluded_dates = definition.schedule.excluded_dates.map((row) => ({ key: rowKey("ex"), date: str(row.date).slice(0, 10), reason: str(row.reason) }));
  Object.assign(values, definition.scope);
  values.customer_scopes = definition.customerScopes
    .filter((row) => (CUSTOMER_SCOPE_TYPES as readonly string[]).includes(str(row.condition_type)))
    .map((row) => ({ key: rowKey("cs"), condition_type: str(row.condition_type) as CustomerScopeType, value: Array.isArray(row.value) ? "" : str(row.value), ids: strings(row.value) }));
  values.limits = definition.limits
    .filter((row) => (LIMIT_TYPES as readonly string[]).includes(str(row.limit_type)))
    .map((row) => ({ key: rowKey("lim"), limit_type: str(row.limit_type) as LimitType, limit_value: str(row.limit_value) }));
  values.no_limits_confirmed = !values.limits.length;
  values.priority = str(definition.stacking.priority) || "100";
  values.exclusivity = ((EXCLUSIVITY as readonly string[]).includes(definition.stacking.exclusivity) ? definition.stacking.exclusivity : "stackable") as Exclusivity;
  values.stacking_group = definition.stacking.stacking_group_code;
  values.stack_basis = definition.stacking.stack_basis === "post_discount" ? "post_discount" : "original";

  return { values, complex: parsed.complex, extraRules: Math.max(0, definition.rules.length - 1) };
}

/*
 * Windows (one per day) → rows (several days,
 * one time).
 */
export function windowRows(windows: readonly Box[]): WindowRow[] {
  const groups = new Map<string, WindowRow>();

  for (const window of windows) {
    const start = str(window.start ?? window.start_time).slice(0, 5);
    const end = str(window.end ?? window.end_time).slice(0, 5);
    const day = Number(window.day_of_week);
    const id = `${start}|${end}`;
    const row = groups.get(id);

    if (row) row.days.push(day);
    else groups.set(id, { key: rowKey("win"), days: [day], start, end });
  }

  return [...groups.values()].map((row) => ({ ...row, days: [...row.days].sort((a, b) => a - b) }));
}

// ---------- simulation & margin (§5) ----------
export function daysBetween(from: string, to: string): number | null {
  if (!DAY.test(from) || !DAY.test(to)) return null;

  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function simulationWindowProblem(from: string, to: string): string | null {
  const days = daysBetween(from, to);

  if (days === null) return "errors.date";
  if (days < 7) return "errors.windowShort";

  return days > 180 ? "errors.windowLong" : null;
}

export const isSimulationDone = (status: string | null | undefined) => ["completed", "done", "succeeded", "failed", "error", "cancelled"].includes(status ?? "");

/*
 * The margin answer, read defensively: margin
 * before/after (percent) and the cost.
 */
export function readMargin(data: unknown) {
  const box = asBox(asBox(data).result ?? data);
  const pick = (...keys: string[]) => keys.map((key) => box[key]).find((value) => value !== undefined && value !== null);

  return {
    marginBefore: str(pick("margin_before_percent", "baseline_margin_percent", "current_margin_percent")),
    marginAfter: str(pick("margin_after_percent", "projected_margin_percent", "estimated_margin_percent", "margin_percent")),
    minMargin: str(pick("min_margin_percent", "policy_min_margin_percent")),
    discountCost: str(pick("estimated_discount", "discount_cost", "estimated_cost", "total_discount")),
    action: str(pick("breach_action", "action", "decision")),
    breached: Boolean(pick("breached", "is_breach", "breach")),
    items: asArray(box.items ?? box.lines ?? box.breaches).map(asBox),
  };
}

export function readSimulation(data: unknown) {
  const box = asBox(data);
  const result = asBox(box.result ?? box.summary ?? box);
  const pick = (...keys: string[]) => keys.map((key) => result[key] ?? box[key]).find((value) => value !== undefined && value !== null);

  return {
    id: str(box.id),
    status: str(box.status),
    from: str(box.window_from),
    to: str(box.window_to),
    orders: str(pick("orders_scanned", "orders_evaluated", "orders_count", "orders")),
    matched: str(pick("orders_matched", "matched_orders", "eligible_orders", "redemptions")),
    discount: str(pick("total_discount", "estimated_discount", "discount_total")),
    marginImpact: str(pick("margin_impact", "margin_impact_amount", "estimated_margin_impact")),
    error: str(pick("error", "error_message")),
    createdAt: str(box.created_at),
  };
}

// ---------- coupons (§4) ----------
export interface CouponValues {
  promotion_code: string;
  coupon_kind: CouponKind;
  code: string;
  max_redemptions: string;
  max_per_customer: string;
  customer_id: string;
  valid_from: string;
  valid_to: string;
}

export const EMPTY_COUPON: CouponValues = { promotion_code: "", coupon_kind: "single_use", code: "", max_redemptions: "", max_per_customer: "", customer_id: "", valid_from: "", valid_to: "" };

export const COUPON_CODE = /^[A-Za-z0-9_-]{3,60}$/;

export function couponProblems(values: CouponValues): Problems {
  const out: Problems = {};

  if (!values.promotion_code) out.promotion_code = "errors.pickPromotion";
  if (values.code.trim() && !COUPON_CODE.test(values.code.trim())) out.code = "errors.couponCode";
  if (values.max_redemptions && !wholeIn(values.max_redemptions, 1, 1_000_000)) out.max_redemptions = "errors.whole";
  if (values.max_per_customer && !wholeIn(values.max_per_customer, 1, 1000)) out.max_per_customer = "errors.whole";
  if (values.coupon_kind === "customer_specific" && !values.customer_id) out.customer_id = "errors.customerRequired";

  const from = localToIso(values.valid_from);
  const to = localToIso(values.valid_to);

  if (from && to && from >= to) out.valid_to = "errors.period";

  return out;
}

export function couponBody(values: CouponValues): Record<string, unknown> {
  const body: Record<string, unknown> = { promotion_code: values.promotion_code, coupon_kind: values.coupon_kind };

  if (values.code.trim()) body.code = values.code.trim().toUpperCase();
  if (values.max_redemptions) body.max_redemptions = Number(values.max_redemptions);
  if (values.max_per_customer) body.max_per_customer = Number(values.max_per_customer);
  if (values.coupon_kind === "customer_specific") body.customer_id = values.customer_id;

  const from = localToIso(values.valid_from);
  const to = localToIso(values.valid_to);

  if (from) body.valid_from = from;
  if (to) body.valid_to = to;

  return body;
}

export interface BatchValues {
  name: string;
  promotion_code: string;
  count: string;
  coupon_kind: "single_use" | "multi_use";
  prefix: string;
  code_length: string;
  max_redemptions: string;
  max_per_customer: string;
  valid_from: string;
  valid_to: string;
}

export const EMPTY_BATCH: BatchValues = { name: "", promotion_code: "", count: "100", coupon_kind: "single_use", prefix: "", code_length: "8", max_redemptions: "", max_per_customer: "", valid_from: "", valid_to: "" };

export function batchProblems(values: BatchValues): Problems {
  const out: Problems = {};
  const name = values.name.trim().length;

  if (name < 2) out.name = "errors.batchName";
  else if (name > 150) out.name = "errors.tooLong";
  if (!values.promotion_code) out.promotion_code = "errors.pickPromotion";
  if (!wholeIn(values.count, 1, 100_000)) out.count = "errors.count";
  if (values.prefix && !/^[A-Za-z0-9]{1,12}$/.test(values.prefix)) out.prefix = "errors.prefix";
  if (!wholeIn(values.code_length, 6, 20)) out.code_length = "errors.codeLength";
  if (values.max_redemptions && !wholeIn(values.max_redemptions, 1, 1_000_000)) out.max_redemptions = "errors.whole";
  if (values.max_per_customer && !wholeIn(values.max_per_customer, 1, 1000)) out.max_per_customer = "errors.whole";

  const from = localToIso(values.valid_from);
  const to = localToIso(values.valid_to);

  if (from && to && from >= to) out.valid_to = "errors.period";

  return out;
}

export function batchBody(values: BatchValues): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: values.name.trim(),
    promotion_code: values.promotion_code,
    count: Number(values.count),
    coupon_kind: values.coupon_kind,
    code_length: Number(values.code_length),
  };

  if (values.prefix) body.prefix = values.prefix.toUpperCase();
  if (values.max_redemptions) body.max_redemptions = Number(values.max_redemptions);
  if (values.max_per_customer) body.max_per_customer = Number(values.max_per_customer);

  const from = localToIso(values.valid_from);
  const to = localToIso(values.valid_to);

  if (from) body.valid_from = from;
  if (to) body.valid_to = to;

  return body;
}

/*
 * Example of what the batch will make, e.g.
 * "RAM-XXXXXXXX".
 */
export function batchSample(values: Pick<BatchValues, "prefix" | "code_length">): string {
  const length = Math.min(20, Math.max(6, Number(values.code_length) || 8));

  return `${values.prefix.toUpperCase()}${"X".repeat(length)}`;
}

export function couponEditProblems(values: { max_redemptions: string; disabled_reason: string; used: number }): Problems {
  const out: Problems = {};

  if (values.max_redemptions && !wholeIn(values.max_redemptions, 1, 1_000_000)) out.max_redemptions = "errors.whole";
  else if (values.max_redemptions && Number(values.max_redemptions) < values.used) out.max_redemptions = "errors.maxTooLow";
  if (values.disabled_reason.length > 300) out.disabled_reason = "errors.tooLong";

  return out;
}

export function batchFileName(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[^\w؀-ۿ-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return `${base || "coupons"}.csv`;
}

// ---------- settings & policies (§6) ----------
export const MANUAL_MODES = ["block_manual_when_promo", "allow_with_approval", "allow_free"] as const;
export const STACKING_MODES = ["priority", "best_for_customer"] as const;
export const VIP_PRECEDENCE = ["canon", "promotion_first"] as const;
export const FREE_ITEM_ACCOUNTING = ["promotion_expense", "sales_discount"] as const;
export const FREE_ITEM_TAX = ["zero_rated_gift", "tax_on_cost", "tax_on_full_price"] as const;

export interface SettingsValues {
  stacking_mode: string;
  vip_precedence: string;
  best_combo_cap: string;
  max_total_discount_percent: string;
  max_total_discount_amount: string;
  clear_discount_cap: boolean;
  manual_discount_mode: string;
  require_approval: boolean;
  finance_approval_threshold: string;
  finance_approval_discount_percent: string;
  simulation_required_budget: string;
  free_item_accounting: string;
  free_item_tax_policy: string;
  coupon_reserve_minutes: string;
}

export function settingsValues(data: unknown): SettingsValues {
  const box = asBox(asBox(data).settings ?? data);

  return {
    stacking_mode: str(box.stacking_mode) || "priority",
    vip_precedence: str(box.vip_precedence) || "canon",
    best_combo_cap: str(box.best_combo_cap),
    max_total_discount_percent: str(box.max_total_discount_percent),
    max_total_discount_amount: str(box.max_total_discount_amount),
    clear_discount_cap: Boolean(box.clear_discount_cap),
    manual_discount_mode: str(box.manual_discount_mode) || "allow_with_approval",
    require_approval: box.require_approval === undefined ? true : Boolean(box.require_approval),
    finance_approval_threshold: str(box.finance_approval_threshold),
    finance_approval_discount_percent: str(box.finance_approval_discount_percent),
    simulation_required_budget: str(box.simulation_required_budget),
    free_item_accounting: str(box.free_item_accounting) || "sales_discount",
    free_item_tax_policy: str(box.free_item_tax_policy) || "zero_rated_gift",
    coupon_reserve_minutes: str(box.coupon_reserve_minutes),
  };
}

export function settingsProblems(values: SettingsValues): Problems {
  const out: Problems = {};

  if (values.best_combo_cap && !wholeIn(values.best_combo_cap, 1, 200)) out.best_combo_cap = "errors.comboCap";
  if (values.max_total_discount_percent && !(isAmount(values.max_total_discount_percent) && Number(values.max_total_discount_percent) <= 100)) out.max_total_discount_percent = "errors.percent";
  if (values.finance_approval_discount_percent && !(isAmount(values.finance_approval_discount_percent) && Number(values.finance_approval_discount_percent) <= 100)) out.finance_approval_discount_percent = "errors.percent";

  for (const key of ["max_total_discount_amount", "finance_approval_threshold", "simulation_required_budget"] as const) {
    if (values[key] && !isAmount(values[key])) out[key] = "errors.amount";
  }

  if (values.coupon_reserve_minutes && !wholeIn(values.coupon_reserve_minutes, 1, 120)) out.coupon_reserve_minutes = "errors.reserveMinutes";

  return out;
}

/*
 * PUT is partial: only what changed. Numbers
 * stay numbers, amounts stay strings, an emptied
 * amount clears (null).
 */
export function settingsBody(values: SettingsValues, before: SettingsValues): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const integers = new Set(["best_combo_cap", "coupon_reserve_minutes"]);

  for (const key of Object.keys(values) as (keyof SettingsValues)[]) {
    const value = values[key];

    if (value === before[key]) continue;
    if (typeof value === "boolean") out[key] = value;
    else if (integers.has(key)) out[key] = value ? Number(value) : null;
    else out[key] = value.trim() ? value.trim() : null;
  }

  return out;
}

export const MARGIN_SCOPES = ["tenant", "category", "item"] as const;
export const BREACH_ACTIONS = ["block", "warn", "require_approval"] as const;

export interface MarginPolicyValues {
  key: string;
  scope_type: (typeof MARGIN_SCOPES)[number];
  scope_ref_id: string;
  min_margin_percent: string;
  breach_action: (typeof BREACH_ACTIONS)[number];
}

export function marginPoliciesFrom(data: unknown): MarginPolicyValues[] {
  const box = asBox(data);
  const list = Array.isArray(data) ? data : asArray(box.policies ?? box.items);

  return list.map(asBox).map((row) => ({
    key: rowKey("mp"),
    scope_type: ((MARGIN_SCOPES as readonly string[]).includes(str(row.scope_type)) ? str(row.scope_type) : "tenant") as MarginPolicyValues["scope_type"],
    scope_ref_id: str(row.scope_ref_id),
    min_margin_percent: str(row.min_margin_percent),
    breach_action: ((BREACH_ACTIONS as readonly string[]).includes(str(row.breach_action)) ? str(row.breach_action) : "warn") as MarginPolicyValues["breach_action"],
  }));
}

export function marginPoliciesProblems(rows: readonly MarginPolicyValues[]): Problems {
  const out: Problems = {};
  const seen = new Set<string>();

  if (rows.length > 500) out.policies = "errors.tooManyRows";

  rows.forEach((row) => {
    const id = `${row.scope_type}|${row.scope_type === "tenant" ? "" : row.scope_ref_id}`;

    if (row.scope_type !== "tenant" && !row.scope_ref_id) out[row.key] = "errors.pickOne";
    else if (!(isAmount(row.min_margin_percent) && Number(row.min_margin_percent) <= 100)) out[row.key] = "errors.percent";
    else if (seen.has(id)) out[row.key] = "errors.policyDuplicate";

    seen.add(id);
  });

  return out;
}

export function marginPoliciesBody(rows: readonly MarginPolicyValues[]): Record<string, unknown> {
  return {
    policies: rows.map((row) => ({
      scope_type: row.scope_type,
      ...(row.scope_type === "tenant" ? {} : { scope_ref_id: row.scope_ref_id }),
      min_margin_percent: row.min_margin_percent.trim(),
      breach_action: row.breach_action,
    })),
  };
}

export const RESOLUTIONS = ["block_both", "prefer_first", "prefer_higher_value"] as const;

export interface ConflictValues {
  key: string;
  promotion_code: string;
  conflicting_code: string;
  resolution: (typeof RESOLUTIONS)[number];
}

export function conflictsFrom(data: unknown): ConflictValues[] {
  const box = asBox(data);
  const list = Array.isArray(data) ? data : asArray(box.pairs ?? box.items);

  return list.map(asBox).map((row) => ({
    key: rowKey("cf"),
    promotion_code: str(row.promotion_code),
    conflicting_code: str(row.conflicting_code),
    resolution: ((RESOLUTIONS as readonly string[]).includes(str(row.resolution)) ? str(row.resolution) : "block_both") as ConflictValues["resolution"],
  }));
}

export function conflictsProblems(rows: readonly ConflictValues[]): Problems {
  const out: Problems = {};
  const seen = new Set<string>();

  if (rows.length > 500) out.pairs = "errors.tooManyRows";

  rows.forEach((row) => {
    const id = [row.promotion_code, row.conflicting_code].sort().join("|");

    if (!row.promotion_code || !row.conflicting_code) out[row.key] = "errors.pickBoth";
    else if (row.promotion_code === row.conflicting_code) out[row.key] = "errors.samePromotion";
    else if (seen.has(id)) out[row.key] = "errors.pairDuplicate";

    seen.add(id);
  });

  return out;
}

export function conflictsBody(rows: readonly ConflictValues[]): Record<string, unknown> {
  return { pairs: rows.map(({ promotion_code, conflicting_code, resolution }) => ({ promotion_code, conflicting_code, resolution })) };
}

// ---------- branch exception requests (§8) ----------
export interface ExceptionValues {
  branch_id: string;
  request_type: ExceptionType;
  promotion_id: string;
  reason: string;
  extend_to: string;
  discount_percent: string;
  name: string;
  details: string;
}

export const EMPTY_EXCEPTION: ExceptionValues = { branch_id: "", request_type: "extend_window", promotion_id: "", reason: "", extend_to: "", discount_percent: "", name: "", details: "" };

export function exceptionProblems(values: ExceptionValues): Problems {
  const out: Problems = {};
  const reason = values.reason.trim().length;

  if (!values.branch_id) out.branch_id = "errors.branchRequired";
  if (reason < 20) out.reason = "errors.reason20";
  else if (reason > 1000) out.reason = "errors.tooLong";

  if (values.request_type === "extend_window") {
    if (!values.promotion_id) out.promotion_id = "errors.pickPromotion";
    if (!localToIso(values.extend_to)) out.extend_to = "errors.date";
  }

  if (values.request_type === "extra_local_discount") {
    if (!values.promotion_id) out.promotion_id = "errors.pickPromotion";
    if (!percentOk(values.discount_percent)) out.discount_percent = "errors.percent";
  }

  if (values.request_type === "new_local_promotion" && values.name.trim().length < 2) out.name = "errors.nameAr";

  return out;
}

/*
 * `requested_value_json` is free (object): each
 * type sends what the approver needs to read.
 */
export function exceptionBody(values: ExceptionValues): Record<string, unknown> {
  let requested: Record<string, unknown> = {};

  if (values.request_type === "extend_window") requested = { valid_to: localToIso(values.extend_to) };
  if (values.request_type === "extra_local_discount") requested = { discount_percent: values.discount_percent.trim() };
  if (values.request_type === "new_local_promotion") requested = { name: values.name.trim(), ...(values.details.trim() ? { details: values.details.trim() } : {}) };

  return {
    branch_id: values.branch_id,
    request_type: values.request_type,
    requested_value_json: requested,
    reason: values.reason.trim(),
    ...(values.promotion_id && values.request_type !== "new_local_promotion" ? { promotion_id: values.promotion_id } : {}),
  };
}

/*
 * The requested value as plain words' parts.
 */
export function requestedSummary(value: unknown): { valid_to?: string; discount_percent?: string; name?: string; details?: string } {
  const box = asBox(value);

  return {
    ...(str(box.valid_to) ? { valid_to: str(box.valid_to) } : {}),
    ...(str(box.discount_percent) ? { discount_percent: str(box.discount_percent) } : {}),
    ...(str(box.name) ? { name: str(box.name) } : {}),
    ...(str(box.details) ? { details: str(box.details) } : {}),
  };
}

// ---------- reports (§7) ----------
export interface ReportFilters {
  from: string;
  to: string;
  branch_id?: string;
  channel?: string;
  granularity?: string;
}

export function reportRangeProblem(from: string, to: string): string | null {
  if (!DAY.test(from) || !DAY.test(to)) return "errors.date";

  return from <= to ? null : "errors.period";
}

export function defaultRange(today = new Date()): { from: string; to: string } {
  const to = today.toISOString().slice(0, 10);
  const start = new Date(today.getTime() - 29 * 86_400_000).toISOString().slice(0, 10);

  return { from: start, to };
}

/*
 * A performance row, read defensively.
 */
export function readPerformance(raw: unknown) {
  const box = asBox(raw);
  const pick = (...keys: string[]) => keys.map((key) => box[key]).find((value) => value !== undefined && value !== null);

  return {
    promotionId: str(pick("promotion_id", "id")),
    name: str(pick("name_ar", "promotion_name", "name")),
    nameEn: str(pick("name_en")),
    redemptions: str(pick("redemptions", "applications", "orders", "uses")) || "0",
    discount: str(pick("total_discount", "discount_amount", "discount_total", "cost")) || "0",
    gross: str(pick("order_gross", "gross_sales", "sales")),
    freeValue: str(pick("free_item_value", "free_items_value")),
    period: str(pick("period", "bucket", "date")),
  };
}

export const budgetPercent = (used: string | number | null | undefined, budget: string | number | null | undefined): number | null => {
  const spent = Number(used);
  const total = Number(budget);

  if (!Number.isFinite(spent) || !Number.isFinite(total) || total <= 0) return null;

  return Math.min(100, Math.round((spent / total) * 100));
};

/*
 * The promotion's name in the reader's
 * language — never its code.
 */
export function promoName(row: { name_ar?: string | null; name_en?: string | null; name?: string | null; promotion_name?: string | null } | null | undefined, language: string, fallback = "—"): string {
  if (!row) return fallback;

  if (language.startsWith("ar")) return row.name_ar || row.promotion_name || row.name || row.name_en || fallback;

  return row.name_en || row.name_ar || row.promotion_name || row.name || fallback;
}

/*
 * PRM §2: `loyalty_tier` (a condition or a
 * customer rule) takes tier ids — picked from
 * GET /loyalty/tiers (CRM tiers). Rows without
 * an id or a name are left out; inactive tiers
 * go last.
 */
export function tierOptions(tiers: readonly { id?: string | null; tier_id?: string | null; name?: string | null; tier_name?: string | null; priority?: number | null; is_active?: boolean }[]): { value: string; label: string }[] {
  return tiers
    .map((tier) => ({ value: tier.tier_id ?? tier.id ?? "", label: (tier.name ?? tier.tier_name ?? "").trim(), priority: tier.priority ?? 0, active: tier.is_active !== false }))
    .filter((tier) => tier.value && tier.label)
    .sort((a, b) => Number(b.active) - Number(a.active) || a.priority - b.priority || a.label.localeCompare(b.label))
    .map(({ value, label }) => ({ value, label }));
}
