/*
 * ==========================================
 * TRANSFERS — SETTINGS & TOOLS (W4 TRF/WHS)
 * ==========================================
 *
 * docs/contracts/contracts 9-11-2026/
 * W4_TRF_WHS_Frontend_Contract_AR.md §2–§6:
 *
 *   §2 settings      parent-branch approval,
 *                    escalation timers, who
 *                    bears a variance
 *   §3 escalations   transfers stuck waiting
 *                    (approval / variance)
 *   §4 pricing       transfer price policy +
 *                    Due-To / Due-From ledger
 *   §5 recurring     a template run on a
 *                    schedule → a draft
 *   §6 suggestions   from reorder levels
 *
 * Money arrives as strings with 4 decimals.
 */

// ---------- §2 settings ----------
export const VARIANCE_BEARERS = [
  "source",
  "destination",
  "split",
] as const;

export type VarianceBearer = (typeof VARIANCE_BEARERS)[number];

export interface TransferSettingsDto {
  require_parent_approval: boolean;
  parent_approval_role_codes: string[];
  escalation_enabled: boolean;
  approval_remind_after_hours: number;
  approval_escalate_after_hours: number;
  variance_escalate_after_hours: number;
  variance_escalate_2_after_hours: number;
  variance_bearer: VarianceBearer;
  recurring_enabled: boolean;
  suggestions_enabled: boolean;
}

export interface TransferSettings {
  requireParentApproval: boolean;
  parentApprovalRoleCodes: string[];
  escalationEnabled: boolean;
  approvalRemindAfterHours: number;
  approvalEscalateAfterHours: number;
  varianceEscalateAfterHours: number;
  varianceEscalate2AfterHours: number;
  varianceBearer: VarianceBearer;
  recurringEnabled: boolean;
  suggestionsEnabled: boolean;
}

/*
 * The four timers, typed as text in the form.
 */
export const ESCALATION_HOUR_FIELDS = [
  "approvalRemindAfterHours",
  "approvalEscalateAfterHours",
  "varianceEscalateAfterHours",
  "varianceEscalate2AfterHours",
] as const;

export type EscalationHourField = (typeof ESCALATION_HOUR_FIELDS)[number];

export type TransferSettingsForm = Omit<TransferSettings, EscalationHourField> &
  Record<EscalationHourField, string>;

export type TransferSettingsPatchDto = Partial<TransferSettingsDto>;

// ---------- §3 stuck transfers ----------
export type PendingKind = "variance" | "approval";

export interface PendingVarianceDto {
  kind: PendingKind;
  transfer_id: string;
  transfer_number: string;
  source_branch_id: string | null;
  destination_branch_id: string | null;
  status: string;
  pending_since: string;
  age_hours: number;
  pending_qty: string | null;
  escalation_level: number;
  is_critical: boolean;
}

export interface PendingVariance {
  key: string;
  kind: PendingKind;
  transferId: string;
  transferNumber: string;
  sourceBranchId: string | null;
  destinationBranchId: string | null;
  status: string;
  pendingSince: string;
  ageHours: number;
  pendingQty: string | null;
  escalationLevel: number;
  isCritical: boolean;
}

/*
 * POST /transfers/escalations/run → counters
 * (names are the server's; shown as numbers).
 */
export type EscalationRunResult = Record<string, number>;

// ---------- §4 pricing ----------
export const PRICING_METHODS = [
  "actual_cost",
  "markup_percent",
] as const;

export type PricingMethod = (typeof PRICING_METHODS)[number];

export interface PricingPolicyDto {
  id: string;
  pricing_method: PricingMethod;
  markup_percent: string | number | null;
  source_branch_id: string | null;
  destination_branch_id: string | null;
  updated_at?: string | null;
}

export interface PricingPolicy {
  id: string;
  method: PricingMethod;
  markupPercent: string | null;
  sourceBranchId: string | null;
  destinationBranchId: string | null;

  /*
   * No branches = the general policy.
   */
  isGeneral: boolean;
}

export interface PricingPolicyForm {
  method: PricingMethod;
  markupPercent: string;

  /*
   * Both empty = general; both set = a pair
   * exception.
   */
  sourceBranchId: string;
  destinationBranchId: string;
}

export interface PutPricingPolicyDto {
  pricing_method: PricingMethod;
  markup_percent?: number;
  source_branch_id?: string;
  destination_branch_id?: string;
}

export type IntercompanyStatus = "open" | "settled";

export interface IntercompanyItemDto {
  id: string;
  transfer_id?: string | null;
  transfer_number: string;
  voucher_number: string | null;
  due_from_branch_id: string | null;
  due_from_branch_name: string | null;
  due_to_branch_id: string | null;
  due_to_branch_name: string | null;
  pricing_method: PricingMethod;
  markup_percent: string | number | null;
  cost_value: string | null;
  transfer_value: string | null;
  returned_value: string | null;
  written_off_cost: string | null;
  written_off_borne_by_source: string | null;
  net_due: string | null;
  status: IntercompanyStatus;
  settled_at: string | null;
}

export interface IntercompanyItem {
  id: string;
  transferId: string | null;
  transferNumber: string;
  voucherNumber: string | null;
  dueFromBranchId: string | null;
  dueFromBranchName: string | null;
  dueToBranchId: string | null;
  dueToBranchName: string | null;
  method: PricingMethod;
  markupPercent: string | null;
  costValue: string | null;
  transferValue: string | null;
  returnedValue: string | null;
  writtenOffCost: string | null;
  writtenOffBorneBySource: string | null;
  netDue: string | null;
  status: IntercompanyStatus;
  settledAt: string | null;
}

/*
 * Open total per pair of branches. The
 * contract names the rows only; the amount
 * is read from net_due (else amount / total).
 */
export interface IntercompanyBalanceDto {
  due_from_branch_id: string | null;
  due_from_branch_name?: string | null;
  due_to_branch_id: string | null;
  due_to_branch_name?: string | null;
  net_due?: string | null;
  amount?: string | null;
  total?: string | null;
  count?: number | null;
}

export interface IntercompanyBalance {
  key: string;
  dueFromBranchId: string | null;
  dueFromBranchName: string | null;
  dueToBranchId: string | null;
  dueToBranchName: string | null;
  netDue: string;
  count: number | null;
}

export interface IntercompanyDto {
  items: IntercompanyItemDto[];
  balances: IntercompanyBalanceDto[];
}

// ---------- §5 recurring ----------
export const RECURRING_FREQUENCIES = [
  "daily",
  "weekly",
  "monthly",
] as const;

export type RecurringFrequency = (typeof RECURRING_FREQUENCIES)[number];

export const MAX_DAY_OF_MONTH = 28;

export interface RecurringDto {
  id: string;
  name: string;
  template_id?: string | null;
  template_name: string | null;
  frequency: RecurringFrequency;
  weekday: number | null;
  day_of_month: number | null;
  start_on?: string | null;
  next_run_on: string | null;
  end_on: string | null;
  auto_submit: boolean;
  is_active: boolean;
  last_run_at: string | null;
  last_transfer_id: string | null;
  last_error: string | null;
}

export interface Recurring {
  id: string;
  name: string;
  templateId: string | null;
  templateName: string | null;
  frequency: RecurringFrequency;
  weekday: number | null;
  dayOfMonth: number | null;
  nextRunOn: string | null;
  endOn: string | null;
  autoSubmit: boolean;
  isActive: boolean;
  lastRunAt: string | null;
  lastTransferId: string | null;
  lastError: string | null;
}

export interface RecurringForm {
  name: string;
  templateId: string;
  frequency: RecurringFrequency;

  /*
   * 0 = Sunday … 6 = Saturday (weekly).
   */
  weekday: number;

  /*
   * 1–28 (monthly), typed as text.
   */
  dayOfMonth: string;
  startOn: string;
  endOn: string;
  autoSubmit: boolean;
}

export interface CreateRecurringDto {
  name: string;
  template_id: string;
  frequency: RecurringFrequency;
  weekday?: number;
  day_of_month?: number;
  start_on: string;
  end_on?: string;
  auto_submit?: boolean;
}

export interface UpdateRecurringDto {
  name?: string;
  frequency?: RecurringFrequency;
  weekday?: number | null;
  day_of_month?: number | null;
  next_run_on?: string;
  end_on?: string | null;
  auto_submit?: boolean;
  is_active?: boolean;
}

export interface RecurringRunResultDto {
  recurring_id: string;
  transfer_id: string | null;
  transfer_number: string | null;
  submitted: boolean;
  error: string | null;
}

// ---------- §6 suggestions ----------
export const SUGGESTION_STATUSES = [
  "open",
  "converted",
  "dismissed",
  "expired",
] as const;

export type SuggestionStatus = (typeof SUGGESTION_STATUSES)[number];

export interface SuggestionDto {
  id: string;
  item_id?: string | null;
  item_sku?: string | null;
  item_name: string;
  source_warehouse_id?: string | null;
  source_warehouse_name: string;
  destination_warehouse_id?: string | null;
  destination_warehouse_name: string;
  suggested_qty: string;
  source_available_qty: string | null;
  status: SuggestionStatus;
  transfer_id: string | null;
}

export interface Suggestion {
  id: string;
  itemName: string;
  sourceWarehouseId: string | null;
  sourceWarehouseName: string;
  destinationWarehouseId: string | null;
  destinationWarehouseName: string;
  suggestedQty: string;
  sourceAvailableQty: string | null;
  status: SuggestionStatus;
  transferId: string | null;
}

export interface ConvertSuggestionsResultDto {
  transfers: {
    id: string;
    transfer_number: string;
    lines: number | unknown[];
  }[];
}

export interface GenerateSuggestionsResultDto {
  created: number;
  expired: number;
}
