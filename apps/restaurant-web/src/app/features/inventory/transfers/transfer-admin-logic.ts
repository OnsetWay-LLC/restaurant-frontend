import {
  fromUnits,
  sumUnits,
} from "../../../lib/money";

import {
  parseQty,
} from "../inventory-format";

import {
  ESCALATION_HOUR_FIELDS,
  MAX_DAY_OF_MONTH,
  type CreateRecurringDto,
  type IntercompanyBalance,
  type IntercompanyBalanceDto,
  type IntercompanyItem,
  type IntercompanyItemDto,
  type PendingVariance,
  type PendingVarianceDto,
  type PricingPolicy,
  type PricingPolicyDto,
  type PricingPolicyForm,
  type PutPricingPolicyDto,
  type Recurring,
  type RecurringDto,
  type RecurringForm,
  type Suggestion,
  type SuggestionDto,
  type TransferSettings,
  type TransferSettingsDto,
  type TransferSettingsForm,
  type TransferSettingsPatchDto,
  type UpdateRecurringDto,
} from "./transfer-admin.types";

/*
 * ==========================================
 * TRANSFER SETTINGS & TOOLS — PURE LOGIC
 * ==========================================
 *
 * Mapping, form checks and request bodies
 * for W4 §2–§6. Error texts are keys in
 * restaurant/inventory.
 */
const numOrNull = (value: string | number | null | undefined): string | null =>
  value === null || value === undefined || value === "" ? null : String(value);

// ---------- §2 settings ----------
export function mapTransferSettings(dto: TransferSettingsDto): TransferSettings {
  return {
    requireParentApproval: Boolean(dto.require_parent_approval),
    parentApprovalRoleCodes: dto.parent_approval_role_codes ?? [],
    escalationEnabled: Boolean(dto.escalation_enabled),
    approvalRemindAfterHours: dto.approval_remind_after_hours,
    approvalEscalateAfterHours: dto.approval_escalate_after_hours,
    varianceEscalateAfterHours: dto.variance_escalate_after_hours,
    varianceEscalate2AfterHours: dto.variance_escalate_2_after_hours,
    varianceBearer: dto.variance_bearer ?? "source",
    recurringEnabled: Boolean(dto.recurring_enabled),
    suggestionsEnabled: Boolean(dto.suggestions_enabled),
  };
}

export function settingsToForm(settings: TransferSettings): TransferSettingsForm {
  return {
    ...settings,
    parentApprovalRoleCodes: [...settings.parentApprovalRoleCodes],
    approvalRemindAfterHours: String(settings.approvalRemindAfterHours),
    approvalEscalateAfterHours: String(settings.approvalEscalateAfterHours),
    varianceEscalateAfterHours: String(settings.varianceEscalateAfterHours),
    varianceEscalate2AfterHours: String(settings.varianceEscalate2AfterHours),
  };
}

export type SettingsFormErrors = Partial<Record<keyof TransferSettingsForm, string>>;

const MAX_HOURS = 8760;

const wholeHours = (text: string): number | null => {
  const trimmed = text.trim();

  if (!/^\d+$/.test(trimmed)) {
    return null;
  }

  const value = Number(trimmed);

  return value >= 1 && value <= MAX_HOURS ? value : null;
};

/*
 * Each timer: whole hours 1–8760. The second
 * step must come after the first (remind →
 * escalate; variance level 1 → level 2).
 * Parent-branch approval needs a role.
 */
export function validateSettingsForm(form: TransferSettingsForm): SettingsFormErrors {
  const errors: SettingsFormErrors = {};

  for (const field of ESCALATION_HOUR_FIELDS) {
    if (wholeHours(form[field]) === null) {
      errors[field] = "transferSettings.errors.hours";
    }
  }

  const remind = wholeHours(form.approvalRemindAfterHours);
  const escalate = wholeHours(form.approvalEscalateAfterHours);

  if (!errors.approvalEscalateAfterHours && remind !== null && escalate !== null && escalate <= remind) {
    errors.approvalEscalateAfterHours = "transferSettings.errors.escalateAfterRemind";
  }

  const first = wholeHours(form.varianceEscalateAfterHours);
  const second = wholeHours(form.varianceEscalate2AfterHours);

  if (!errors.varianceEscalate2AfterHours && first !== null && second !== null && second <= first) {
    errors.varianceEscalate2AfterHours = "transferSettings.errors.secondAfterFirst";
  }

  if (form.requireParentApproval && form.parentApprovalRoleCodes.length === 0) {
    errors.parentApprovalRoleCodes = "transferSettings.errors.rolesRequired";
  }

  return errors;
}

/*
 * PATCH: only what changed.
 */
export function buildSettingsPatch(settings: TransferSettings, form: TransferSettingsForm): TransferSettingsPatchDto {
  const patch: TransferSettingsPatchDto = {};

  if (form.requireParentApproval !== settings.requireParentApproval) {
    patch.require_parent_approval = form.requireParentApproval;
  }

  const sameRoles =
    form.parentApprovalRoleCodes.length === settings.parentApprovalRoleCodes.length &&
    form.parentApprovalRoleCodes.every((code) => settings.parentApprovalRoleCodes.includes(code));

  if (!sameRoles) {
    patch.parent_approval_role_codes = [...form.parentApprovalRoleCodes];
  }

  if (form.escalationEnabled !== settings.escalationEnabled) {
    patch.escalation_enabled = form.escalationEnabled;
  }

  const hours: [keyof TransferSettings, keyof TransferSettingsDto][] = [
    ["approvalRemindAfterHours", "approval_remind_after_hours"],
    ["approvalEscalateAfterHours", "approval_escalate_after_hours"],
    ["varianceEscalateAfterHours", "variance_escalate_after_hours"],
    ["varianceEscalate2AfterHours", "variance_escalate_2_after_hours"],
  ];

  for (const [field, key] of hours) {
    const value = Number(String(form[field]).trim());

    if (value !== settings[field]) {
      (patch as Record<string, unknown>)[key] = value;
    }
  }

  if (form.varianceBearer !== settings.varianceBearer) {
    patch.variance_bearer = form.varianceBearer;
  }

  if (form.recurringEnabled !== settings.recurringEnabled) {
    patch.recurring_enabled = form.recurringEnabled;
  }

  if (form.suggestionsEnabled !== settings.suggestionsEnabled) {
    patch.suggestions_enabled = form.suggestionsEnabled;
  }

  return patch;
}

// ---------- §3 stuck transfers ----------
export function mapPendingVariance(dto: PendingVarianceDto): PendingVariance {
  return {
    key: `${dto.kind}-${dto.transfer_id}`,
    kind: dto.kind === "approval" ? "approval" : "variance",
    transferId: dto.transfer_id,
    transferNumber: dto.transfer_number,
    sourceBranchId: dto.source_branch_id ?? null,
    destinationBranchId: dto.destination_branch_id ?? null,
    status: dto.status,
    pendingSince: dto.pending_since,
    ageHours: Number(dto.age_hours) || 0,
    pendingQty: numOrNull(dto.pending_qty),
    escalationLevel: Number(dto.escalation_level) || 0,
    isCritical: Boolean(dto.is_critical),
  };
}

/*
 * Very late first, then the higher level,
 * then the oldest.
 */
export function sortPending(rows: readonly PendingVariance[]): PendingVariance[] {
  return [...rows].sort(
    (a, b) =>
      Number(b.isCritical) - Number(a.isCritical) ||
      b.escalationLevel - a.escalationLevel ||
      b.ageHours - a.ageHours,
  );
}

/*
 * 80 h → { days: 3, hours: 8 }.
 */
export function splitAge(ageHours: number): { days: number; hours: number } {
  const whole = Math.max(0, Math.floor(ageHours));

  return { days: Math.floor(whole / 24), hours: whole % 24 };
}

export function pendingSummary(rows: readonly PendingVariance[]) {
  return {
    total: rows.length,
    critical: rows.filter((row) => row.isCritical).length,
    approval: rows.filter((row) => row.kind === "approval").length,
    variance: rows.filter((row) => row.kind === "variance").length,
  };
}

// ---------- §4 pricing ----------
export function mapPricingPolicy(dto: PricingPolicyDto): PricingPolicy {
  const sourceBranchId = dto.source_branch_id ?? null;
  const destinationBranchId = dto.destination_branch_id ?? null;

  return {
    id: dto.id,
    method: dto.pricing_method === "markup_percent" ? "markup_percent" : "actual_cost",
    markupPercent: numOrNull(dto.markup_percent),
    sourceBranchId,
    destinationBranchId,
    isGeneral: !sourceBranchId && !destinationBranchId,
  };
}

/*
 * GET may answer one policy, a list, or
 * nothing (= actual cost for all).
 */
export function readPricingPolicies(
  data: PricingPolicyDto | PricingPolicyDto[] | { items: PricingPolicyDto[] } | null | undefined,
): PricingPolicy[] {
  if (!data) {
    return [];
  }

  const rows = Array.isArray(data) ? data : "items" in data ? data.items : [data];

  return rows
    .filter((row) => row && row.id)
    .map(mapPricingPolicy)
    .sort((a, b) => Number(b.isGeneral) - Number(a.isGeneral));
}

export function pricingFormFrom(policy: PricingPolicy | null): PricingPolicyForm {
  return {
    method: policy?.method ?? "actual_cost",
    markupPercent: policy?.markupPercent ? String(Number(policy.markupPercent)) : "",
    sourceBranchId: policy?.sourceBranchId ?? "",
    destinationBranchId: policy?.destinationBranchId ?? "",
  };
}

export type PricingFormErrors = Partial<Record<"markupPercent" | "sourceBranchId" | "destinationBranchId", string>>;

const MARKUP_INPUT = /^\d+([.,]\d{1,2})?$/;

/*
 * Markup: required for "cost + %", 0–1000
 * with up to 2 decimals. Scope: both branches
 * (a pair exception, two different ones) or
 * none (general) — MARKUP_REQUIRED /
 * PRICING_SCOPE_INVALID on the server.
 */
export function validatePricingForm(form: PricingPolicyForm, pair: boolean): PricingFormErrors {
  const errors: PricingFormErrors = {};

  if (form.method === "markup_percent") {
    const text = form.markupPercent.trim();

    if (!text) {
      errors.markupPercent = "transferPricing.errors.markupRequired";
    } else if (!MARKUP_INPUT.test(text) || Number(text.replace(",", ".")) > 1000) {
      errors.markupPercent = "transferPricing.errors.markupInvalid";
    }
  }

  if (pair) {
    if (!form.sourceBranchId) {
      errors.sourceBranchId = "transferPricing.errors.branchRequired";
    }

    if (!form.destinationBranchId) {
      errors.destinationBranchId = "transferPricing.errors.branchRequired";
    } else if (form.destinationBranchId === form.sourceBranchId) {
      errors.destinationBranchId = "transferPricing.errors.sameBranch";
    }
  }

  return errors;
}

export function toPricingRequest(form: PricingPolicyForm, pair: boolean): PutPricingPolicyDto {
  return {
    pricing_method: form.method,
    ...(form.method === "markup_percent" ? { markup_percent: Number(form.markupPercent.trim().replace(",", ".")) } : {}),
    ...(pair ? { source_branch_id: form.sourceBranchId, destination_branch_id: form.destinationBranchId } : {}),
  };
}

export function mapIntercompanyItem(dto: IntercompanyItemDto): IntercompanyItem {
  return {
    id: dto.id,
    transferId: dto.transfer_id ?? null,
    transferNumber: dto.transfer_number,
    voucherNumber: dto.voucher_number ?? null,
    dueFromBranchId: dto.due_from_branch_id ?? null,
    dueFromBranchName: dto.due_from_branch_name ?? null,
    dueToBranchId: dto.due_to_branch_id ?? null,
    dueToBranchName: dto.due_to_branch_name ?? null,
    method: dto.pricing_method === "markup_percent" ? "markup_percent" : "actual_cost",
    markupPercent: numOrNull(dto.markup_percent),
    costValue: numOrNull(dto.cost_value),
    transferValue: numOrNull(dto.transfer_value),
    returnedValue: numOrNull(dto.returned_value),
    writtenOffCost: numOrNull(dto.written_off_cost),
    writtenOffBorneBySource: numOrNull(dto.written_off_borne_by_source),
    netDue: numOrNull(dto.net_due),
    status: dto.status === "settled" ? "settled" : "open",
    settledAt: dto.settled_at ?? null,
  };
}

export function mapIntercompanyBalance(dto: IntercompanyBalanceDto): IntercompanyBalance {
  return {
    key: `${dto.due_from_branch_id ?? "-"}>${dto.due_to_branch_id ?? "-"}`,
    dueFromBranchId: dto.due_from_branch_id ?? null,
    dueFromBranchName: dto.due_from_branch_name ?? null,
    dueToBranchId: dto.due_to_branch_id ?? null,
    dueToBranchName: dto.due_to_branch_name ?? null,
    netDue: numOrNull(dto.net_due ?? dto.amount ?? dto.total) ?? "0",
    count: typeof dto.count === "number" ? dto.count : null,
  };
}

/*
 * Exact (BigInt) total of the open balances.
 */
export function totalOpenDue(balances: readonly IntercompanyBalance[]): string {
  return fromUnits(sumUnits(balances.map((balance) => balance.netDue)));
}

// ---------- §5 recurring ----------
export function mapRecurring(dto: RecurringDto): Recurring {
  return {
    id: dto.id,
    name: dto.name,
    templateId: dto.template_id ?? null,
    templateName: dto.template_name ?? null,
    frequency: dto.frequency,
    weekday: dto.weekday ?? null,
    dayOfMonth: dto.day_of_month ?? null,
    nextRunOn: dto.next_run_on ?? null,
    endOn: dto.end_on ?? null,
    autoSubmit: Boolean(dto.auto_submit),
    isActive: Boolean(dto.is_active),
    lastRunAt: dto.last_run_at ?? null,
    lastTransferId: dto.last_transfer_id ?? null,
    lastError: dto.last_error ?? null,
  };
}

/*
 * New: starts today, weekly on today's
 * weekday. Edit: the "start" field is the
 * next run date (PATCH next_run_on).
 */
export function recurringFormFrom(recurring: Recurring | null, today: string): RecurringForm {
  const weekday = new Date(`${today}T00:00:00`).getDay();

  return {
    name: recurring?.name ?? "",
    templateId: recurring?.templateId ?? "",
    frequency: recurring?.frequency ?? "weekly",
    weekday: recurring?.weekday ?? (Number.isNaN(weekday) ? 0 : weekday),
    dayOfMonth: recurring?.dayOfMonth ? String(recurring.dayOfMonth) : "1",
    startOn: recurring?.nextRunOn ?? today,
    endOn: recurring?.endOn ?? "",
    autoSubmit: recurring?.autoSubmit ?? false,
  };
}

export type RecurringFormErrors = Partial<Record<keyof RecurringForm, string>>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function validateRecurringForm(form: RecurringForm, today: string, isEdit: boolean): RecurringFormErrors {
  const errors: RecurringFormErrors = {};

  if (!form.name.trim()) {
    errors.name = "recurring.errors.nameRequired";
  }

  if (!isEdit && !form.templateId) {
    errors.templateId = "recurring.errors.templateRequired";
  }

  if (form.frequency === "weekly" && !(Number.isInteger(form.weekday) && form.weekday >= 0 && form.weekday <= 6)) {
    errors.weekday = "recurring.errors.weekdayRequired";
  }

  if (form.frequency === "monthly") {
    const day = Number(form.dayOfMonth.trim());

    if (!/^\d+$/.test(form.dayOfMonth.trim()) || day < 1 || day > MAX_DAY_OF_MONTH) {
      errors.dayOfMonth = "recurring.errors.dayOfMonth";
    }
  }

  if (!DAY.test(form.startOn)) {
    errors.startOn = "recurring.errors.startRequired";
  } else if (form.startOn < today) {
    errors.startOn = "recurring.errors.startInPast";
  }

  if (form.endOn && DAY.test(form.startOn) && form.endOn < form.startOn) {
    errors.endOn = "recurring.errors.endBeforeStart";
  }

  return errors;
}

export function toCreateRecurring(form: RecurringForm): CreateRecurringDto {
  return {
    name: form.name.trim(),
    template_id: form.templateId,
    frequency: form.frequency,
    ...(form.frequency === "weekly" ? { weekday: form.weekday } : {}),
    ...(form.frequency === "monthly" ? { day_of_month: Number(form.dayOfMonth.trim()) } : {}),
    start_on: form.startOn,
    ...(form.endOn ? { end_on: form.endOn } : {}),
    auto_submit: form.autoSubmit,
  };
}

/*
 * PATCH: only what changed. Changing the
 * schedule resends the day it needs.
 */
export function toUpdateRecurring(recurring: Recurring, form: RecurringForm): UpdateRecurringDto {
  const patch: UpdateRecurringDto = {};

  if (form.name.trim() !== recurring.name) {
    patch.name = form.name.trim();
  }

  const frequencyChanged = form.frequency !== recurring.frequency;

  if (frequencyChanged) {
    patch.frequency = form.frequency;
  }

  if (form.frequency === "weekly" && (frequencyChanged || form.weekday !== recurring.weekday)) {
    patch.weekday = form.weekday;
  }

  if (form.frequency === "monthly") {
    const day = Number(form.dayOfMonth.trim());

    if (frequencyChanged || day !== recurring.dayOfMonth) {
      patch.day_of_month = day;
    }
  }

  if (form.startOn && form.startOn !== recurring.nextRunOn) {
    patch.next_run_on = form.startOn;
  }

  if ((form.endOn || null) !== recurring.endOn) {
    patch.end_on = form.endOn || null;
  }

  if (form.autoSubmit !== recurring.autoSubmit) {
    patch.auto_submit = form.autoSubmit;
  }

  return patch;
}

// ---------- §6 suggestions ----------
export function mapSuggestion(dto: SuggestionDto): Suggestion {
  return {
    id: dto.id,
    itemName: dto.item_name,
    sourceWarehouseId: dto.source_warehouse_id ?? null,
    sourceWarehouseName: dto.source_warehouse_name,
    destinationWarehouseId: dto.destination_warehouse_id ?? null,
    destinationWarehouseName: dto.destination_warehouse_name,
    suggestedQty: dto.suggested_qty,
    sourceAvailableQty: numOrNull(dto.source_available_qty),
    status: dto.status,
    transferId: dto.transfer_id ?? null,
  };
}

const routeKey = (suggestion: Suggestion) =>
  `${suggestion.sourceWarehouseId ?? suggestion.sourceWarehouseName}>${
    suggestion.destinationWarehouseId ?? suggestion.destinationWarehouseName
  }`;

/*
 * Converting makes one draft per source →
 * destination pair.
 */
export function draftsForSelection(suggestions: readonly Suggestion[], selectedIds: ReadonlySet<string>): number {
  return new Set(suggestions.filter((suggestion) => selectedIds.has(suggestion.id)).map(routeKey)).size;
}

/*
 * The source has less than suggested.
 */
export function isShortAtSource(suggestion: Suggestion): boolean {
  return suggestion.sourceAvailableQty !== null && parseQty(suggestion.sourceAvailableQty) < parseQty(suggestion.suggestedQty);
}

/*
 * Group by route for the list (open first
 * order kept).
 */
export function groupByRoute(suggestions: readonly Suggestion[]): { key: string; from: string; to: string; rows: Suggestion[] }[] {
  const groups = new Map<string, { key: string; from: string; to: string; rows: Suggestion[] }>();

  for (const suggestion of suggestions) {
    const key = routeKey(suggestion);
    const group = groups.get(key) ?? {
      key,
      from: suggestion.sourceWarehouseName,
      to: suggestion.destinationWarehouseName,
      rows: [],
    };

    group.rows.push(suggestion);
    groups.set(key, group);
  }

  return [...groups.values()];
}
