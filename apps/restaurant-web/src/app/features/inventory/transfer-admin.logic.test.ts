import { describe, expect, it } from "vitest";

import {
  isParentBranchLevel,
  levelRangeError,
  mapPolicy,
  policyFormValues,
  toPutPolicy,
} from "../approvals/approvals-logic";

import type { ApprovalPolicyDto } from "../approvals/approvals.types";

import {
  buildSettingsPatch,
  draftsForSelection,
  groupByRoute,
  isShortAtSource,
  mapIntercompanyBalance,
  mapPendingVariance,
  mapSuggestion,
  mapTransferSettings,
  pendingSummary,
  readPricingPolicies,
  recurringFormFrom,
  settingsToForm,
  sortPending,
  splitAge,
  toCreateRecurring,
  toPricingRequest,
  toUpdateRecurring,
  totalOpenDue,
  validatePricingForm,
  validateRecurringForm,
  validateSettingsForm,
} from "./transfers/transfer-admin-logic";

import type {
  PendingVarianceDto,
  RecurringForm,
  SuggestionDto,
  TransferSettingsDto,
} from "./transfers/transfer-admin.types";

import { mapTransfer } from "./transfers/transfer-logic";

import type { TransferDto } from "./transfers/transfers.types";

const settingsDto: TransferSettingsDto = {
  require_parent_approval: false,
  parent_approval_role_codes: ["BRANCH_MANAGER"],
  escalation_enabled: true,
  approval_remind_after_hours: 24,
  approval_escalate_after_hours: 48,
  variance_escalate_after_hours: 72,
  variance_escalate_2_after_hours: 168,
  variance_bearer: "source",
  recurring_enabled: true,
  suggestions_enabled: true,
};

describe("transfer settings (W4 §2)", () => {
  const settings = mapTransferSettings(settingsDto);

  it("an untouched form sends nothing", () => {
    expect(buildSettingsPatch(settings, settingsToForm(settings))).toEqual({});
  });

  it("sends only what changed, hours as numbers", () => {
    const form = { ...settingsToForm(settings), requireParentApproval: true, approvalEscalateAfterHours: " 60 ", varianceBearer: "split" as const };

    expect(buildSettingsPatch(settings, form)).toEqual({
      require_parent_approval: true,
      approval_escalate_after_hours: 60,
      variance_bearer: "split",
    });
  });

  it("role order alone is no change; a new role is", () => {
    const form = settingsToForm({ ...settings, parentApprovalRoleCodes: ["A", "B"] });

    expect(buildSettingsPatch({ ...settings, parentApprovalRoleCodes: ["B", "A"] }, form)).toEqual({});
    expect(buildSettingsPatch(settings, { ...form, parentApprovalRoleCodes: ["BRANCH_MANAGER", "CFO"] }).parent_approval_role_codes).toEqual([
      "BRANCH_MANAGER",
      "CFO",
    ]);
  });

  it("checks whole hours and the order of the steps", () => {
    const form = settingsToForm(settings);

    expect(validateSettingsForm(form)).toEqual({});
    expect(validateSettingsForm({ ...form, approvalRemindAfterHours: "0" }).approvalRemindAfterHours).toBe("transferSettings.errors.hours");
    expect(validateSettingsForm({ ...form, varianceEscalateAfterHours: "2.5" }).varianceEscalateAfterHours).toBe("transferSettings.errors.hours");
    expect(validateSettingsForm({ ...form, approvalEscalateAfterHours: "24" }).approvalEscalateAfterHours).toBe(
      "transferSettings.errors.escalateAfterRemind",
    );
    expect(validateSettingsForm({ ...form, varianceEscalate2AfterHours: "72" }).varianceEscalate2AfterHours).toBe(
      "transferSettings.errors.secondAfterFirst",
    );
    expect(validateSettingsForm({ ...form, requireParentApproval: true, parentApprovalRoleCodes: [] }).parentApprovalRoleCodes).toBe(
      "transferSettings.errors.rolesRequired",
    );
  });
});

const pendingDto = (over: Partial<PendingVarianceDto> = {}): PendingVarianceDto => ({
  kind: "variance",
  transfer_id: "t1",
  transfer_number: "TRQ-1",
  source_branch_id: "b1",
  destination_branch_id: "b2",
  status: "in_transit",
  pending_since: "2026-11-01T00:00:00Z",
  age_hours: 80,
  pending_qty: "3.0000",
  escalation_level: 1,
  is_critical: false,
  ...over,
});

describe("stuck transfers (W4 §3)", () => {
  it("very late first, then level, then oldest", () => {
    const rows = [
      mapPendingVariance(pendingDto({ transfer_id: "a", age_hours: 90 })),
      mapPendingVariance(pendingDto({ transfer_id: "b", age_hours: 170, escalation_level: 2, is_critical: true })),
      mapPendingVariance(pendingDto({ transfer_id: "c", kind: "approval", age_hours: 30 })),
      mapPendingVariance(pendingDto({ transfer_id: "d", age_hours: 100 })),
    ];

    expect(sortPending(rows).map((row) => row.transferId)).toEqual(["b", "d", "a", "c"]);
    expect(pendingSummary(rows)).toEqual({ total: 4, critical: 1, approval: 1, variance: 3 });
  });

  it("splits hours into days and hours", () => {
    expect(splitAge(80)).toEqual({ days: 3, hours: 8 });
    expect(splitAge(5.9)).toEqual({ days: 0, hours: 5 });
    expect(splitAge(-2)).toEqual({ days: 0, hours: 0 });
  });
});

describe("transfer pricing (W4 §4)", () => {
  it("reads one policy, a list, or nothing; general first", () => {
    expect(readPricingPolicies(null)).toEqual([]);

    const list = readPricingPolicies([
      { id: "p2", pricing_method: "markup_percent", markup_percent: "5.0000", source_branch_id: "b1", destination_branch_id: "b2" },
      { id: "p1", pricing_method: "actual_cost", markup_percent: null, source_branch_id: null, destination_branch_id: null },
    ]);

    expect(list.map((policy) => [policy.id, policy.isGeneral])).toEqual([
      ["p1", true],
      ["p2", false],
    ]);
    expect(readPricingPolicies({ id: "p1", pricing_method: "actual_cost", markup_percent: null, source_branch_id: null, destination_branch_id: null })).toHaveLength(1);
  });

  it("markup is required for cost + %; a pair needs two different branches", () => {
    const base = { method: "markup_percent" as const, markupPercent: "", sourceBranchId: "", destinationBranchId: "" };

    expect(validatePricingForm(base, false).markupPercent).toBe("transferPricing.errors.markupRequired");
    expect(validatePricingForm({ ...base, markupPercent: "1.234" }, false).markupPercent).toBe("transferPricing.errors.markupInvalid");
    expect(validatePricingForm({ ...base, markupPercent: "10" }, false)).toEqual({});
    expect(validatePricingForm({ ...base, markupPercent: "10", sourceBranchId: "b1", destinationBranchId: "b1" }, true).destinationBranchId).toBe(
      "transferPricing.errors.sameBranch",
    );
    expect(validatePricingForm({ ...base, method: "actual_cost", sourceBranchId: "b1" }, true)).toEqual({
      destinationBranchId: "transferPricing.errors.branchRequired",
    });
  });

  it("PUT body: markup only for cost + %, branches only for a pair", () => {
    expect(toPricingRequest({ method: "actual_cost", markupPercent: "7", sourceBranchId: "b1", destinationBranchId: "b2" }, false)).toEqual({
      pricing_method: "actual_cost",
    });
    expect(toPricingRequest({ method: "markup_percent", markupPercent: "7,5", sourceBranchId: "b1", destinationBranchId: "b2" }, true)).toEqual({
      pricing_method: "markup_percent",
      markup_percent: 7.5,
      source_branch_id: "b1",
      destination_branch_id: "b2",
    });
  });

  it("totals the open balances exactly", () => {
    const balances = [
      mapIntercompanyBalance({ due_from_branch_id: "b1", due_to_branch_id: "b2", net_due: "100.1000" }),
      mapIntercompanyBalance({ due_from_branch_id: "b2", due_to_branch_id: "b1", amount: "0.2000" }),
    ];

    expect(totalOpenDue(balances)).toBe("100.3000");
    expect(balances[1]?.netDue).toBe("0.2000");
  });
});

describe("recurring transfers (W4 §5)", () => {
  const today = "2026-11-09";
  const form = (over: Partial<RecurringForm> = {}): RecurringForm => ({
    ...recurringFormFrom(null, today),
    name: "Abdoun weekly",
    templateId: "tpl1",
    ...over,
  });

  it("a new one starts today, weekly on today's weekday", () => {
    const values = recurringFormFrom(null, today);

    expect(values.startOn).toBe(today);
    expect(values.frequency).toBe("weekly");
    expect(values.weekday).toBe(new Date(`${today}T00:00:00`).getDay());
  });

  it("checks name, template, day of month and dates", () => {
    expect(validateRecurringForm(form(), today, false)).toEqual({});
    expect(validateRecurringForm(form({ name: " ", templateId: "" }), today, false)).toEqual({
      name: "recurring.errors.nameRequired",
      templateId: "recurring.errors.templateRequired",
    });
    expect(validateRecurringForm(form({ frequency: "monthly", dayOfMonth: "29" }), today, false).dayOfMonth).toBe("recurring.errors.dayOfMonth");
    expect(validateRecurringForm(form({ startOn: "2026-11-08" }), today, false).startOn).toBe("recurring.errors.startInPast");
    expect(validateRecurringForm(form({ endOn: "2026-11-01" }), today, false).endOn).toBe("recurring.errors.endBeforeStart");
    expect(validateRecurringForm(form({ templateId: "" }), today, true)).toEqual({});
  });

  it("POST sends only the day the schedule needs", () => {
    expect(toCreateRecurring(form({ frequency: "monthly", dayOfMonth: "5", weekday: 3 }))).toEqual({
      name: "Abdoun weekly",
      template_id: "tpl1",
      frequency: "monthly",
      day_of_month: 5,
      start_on: today,
      auto_submit: false,
    });
    expect(toCreateRecurring(form({ weekday: 0, endOn: "2026-12-31" }))).toMatchObject({ weekday: 0, end_on: "2026-12-31" });
  });

  it("PATCH sends only changes; a new schedule resends its day", () => {
    const recurring = {
      id: "r1",
      name: "Abdoun weekly",
      templateId: "tpl1",
      templateName: "Daily",
      frequency: "weekly" as const,
      weekday: 1,
      dayOfMonth: null,
      nextRunOn: "2026-11-16",
      endOn: null,
      autoSubmit: false,
      isActive: true,
      lastRunAt: null,
      lastTransferId: null,
      lastError: null,
    };
    const values = recurringFormFrom(recurring, today);

    expect(toUpdateRecurring(recurring, values)).toEqual({});
    expect(toUpdateRecurring(recurring, { ...values, frequency: "monthly", dayOfMonth: "1", autoSubmit: true })).toEqual({
      frequency: "monthly",
      day_of_month: 1,
      auto_submit: true,
    });
    expect(toUpdateRecurring({ ...recurring, endOn: "2026-12-31" }, { ...values, endOn: "" })).toEqual({ end_on: null });
  });
});

const suggestionDto = (over: Partial<SuggestionDto> = {}): SuggestionDto => ({
  id: "s1",
  item_name: "Oil",
  source_warehouse_id: "w1",
  source_warehouse_name: "Central",
  destination_warehouse_id: "w2",
  destination_warehouse_name: "Abdoun",
  suggested_qty: "10.0000",
  source_available_qty: "40.0000",
  status: "open",
  transfer_id: null,
  ...over,
});

describe("transfer suggestions (W4 §6)", () => {
  const rows = [
    mapSuggestion(suggestionDto()),
    mapSuggestion(suggestionDto({ id: "s2", item_name: "Rice" })),
    mapSuggestion(suggestionDto({ id: "s3", destination_warehouse_id: "w3", destination_warehouse_name: "Sweifieh", source_available_qty: "2.0000" })),
  ];

  it("one draft per source → destination pair", () => {
    expect(draftsForSelection(rows, new Set(["s1", "s2"]))).toBe(1);
    expect(draftsForSelection(rows, new Set(["s1", "s3"]))).toBe(2);
    expect(draftsForSelection(rows, new Set())).toBe(0);
  });

  it("groups by route and flags a short source", () => {
    expect(groupByRoute(rows).map((group) => [group.to, group.rows.length])).toEqual([
      ["Abdoun", 2],
      ["Sweifieh", 1],
    ]);
    expect(isShortAtSource(rows[0]!)).toBe(false);
    expect(isShortAtSource(rows[2]!)).toBe(true);
    expect(isShortAtSource(mapSuggestion(suggestionDto({ source_available_qty: null })))).toBe(false);
  });
});

describe("transfer value and approval ranges (W4 §1)", () => {
  it("maps the estimated value and parent roles", () => {
    const transfer = mapTransfer({
      id: "t1",
      transfer_number: "TRQ-1",
      source_warehouse_id: "w1",
      source_warehouse_code: "C",
      source_warehouse_name: "Central",
      destination_warehouse_id: "w2",
      destination_warehouse_code: "A",
      destination_warehouse_name: "Abdoun",
      source_branch_id: null,
      destination_branch_id: "b2",
      status: "pending_approval",
      lines_count: 0,
      estimated_value: "125.5000",
      parent_approval_roles: ["BRANCH_MANAGER"],
    } as unknown as TransferDto);

    expect(transfer.estimatedValue).toBe("125.5000");
    expect(transfer.parentApprovalRoles).toEqual(["BRANCH_MANAGER"]);
    expect(mapTransfer({ ...({} as TransferDto), id: "t2" }).estimatedValue).toBeNull();
  });

  it("range: from below to, up to 3 decimals", () => {
    expect(levelRangeError("", "")).toBeNull();
    expect(levelRangeError("100", "500.125")).toBeNull();
    expect(levelRangeError("500", "100")).toEqual({ field: "maxAmount", message: "settings.errors.rangeInvalid" });
    expect(levelRangeError("1.2345", "")).toEqual({ field: "minAmount", message: "settings.errors.amountInvalid" });
  });

  it("policy levels keep their range; empty limits are not sent", () => {
    const dto: ApprovalPolicyDto = {
      id: "p1",
      document_type: "trf_transfer",
      voucher_type_id: null,
      requires_approval: true,
      levels: [
        { level_no: 1, name: "Manager", role_codes: ["BRANCH_MANAGER"], user_ids: [], min_amount: null, max_amount: "1000.0000" },
        { level_no: 2, name: "CFO", role_codes: ["CFO"], user_ids: [], min_amount: "1000.0000", max_amount: null },
      ],
    };
    const values = policyFormValues(mapPolicy(dto));

    expect(values.levels.map((level) => [level.minAmount, level.maxAmount])).toEqual([
      ["", "1000"],
      ["1000", ""],
    ]);
    expect(toPutPolicy("trf_transfer", null, values).levels).toEqual([
      { name: "Manager", role_codes: ["BRANCH_MANAGER"], user_ids: [], max_amount: 1000 },
      { name: "CFO", role_codes: ["CFO"], user_ids: [], min_amount: 1000 },
    ]);
    expect(isParentBranchLevel("Parent branch approval")).toBe(true);
    expect(isParentBranchLevel("Manager")).toBe(false);
  });
});
