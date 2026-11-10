import {
  getApiClient,
} from "@onsetway/api-client";

import {
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  mapIntercompanyBalance,
  mapIntercompanyItem,
  mapPendingVariance,
  mapRecurring,
  mapSuggestion,
  mapTransferSettings,
  readPricingPolicies,
} from "./transfer-admin-logic";

import type {
  ConvertSuggestionsResultDto,
  CreateRecurringDto,
  EscalationRunResult,
  GenerateSuggestionsResultDto,
  IntercompanyBalance,
  IntercompanyDto,
  IntercompanyItem,
  IntercompanyStatus,
  PendingVariance,
  PendingVarianceDto,
  PricingPolicy,
  PricingPolicyDto,
  PutPricingPolicyDto,
  Recurring,
  RecurringDto,
  RecurringRunResultDto,
  Suggestion,
  SuggestionDto,
  SuggestionStatus,
  TransferSettings,
  TransferSettingsDto,
  TransferSettingsPatchDto,
  UpdateRecurringDto,
} from "./transfer-admin.types";

/*
 * ==========================================
 * TRANSFER SETTINGS & TOOLS API (W4 §2–§6)
 * ==========================================
 *
 * §2 GET   /transfers/settings                  trf.settings.view (tenant)
 *    PATCH /transfers/settings                  trf.settings.configure (tenant)
 * §3 GET   /transfers/pending-variances         trf.pending_variance.view
 *    POST  /transfers/escalations/run           trf.settings.configure
 * §4 GET   /transfers/pricing-policy            trf.pricing_policy.view
 *    PUT   /transfers/pricing-policy            trf.pricing_policy.configure
 *    DELETE /transfers/pricing-policy/:id       trf.pricing_policy.configure
 *    GET   /transfers/intercompany              trf.intercompany.view
 *    POST  /transfers/intercompany/:id/settle   trf.intercompany.settle
 * §5 GET   /transfers/recurring                 trf.recurring.view
 *    POST  /transfers/recurring                 trf.recurring.manage
 *    PATCH /transfers/recurring/:id             trf.recurring.manage
 *    DELETE /transfers/recurring/:id            trf.recurring.manage
 *    POST  /transfers/recurring/:id/run         trf.recurring.manage
 * §6 GET   /transfers/suggestions               trf.suggestion.view
 *    POST  /transfers/suggestions/generate      trf.suggestion.manage
 *    POST  /transfers/suggestions/convert       trf.transfer_request.create
 *    POST  /transfers/suggestions/:id/dismiss   trf.suggestion.manage
 *
 * Writes that create documents (run now,
 * convert) carry an Idempotency-Key so a
 * retry never makes two drafts.
 */
const listOf = <T>(data: T[] | { items: T[] }): T[] => (Array.isArray(data) ? data : (data.items ?? []));

// ---------- §2 ----------
export async function getTransferSettings(): Promise<TransferSettings> {
  const { data } = await getApiClient().get<TransferSettingsDto>("/transfers/settings");

  return mapTransferSettings(data);
}

export async function updateTransferSettings(body: TransferSettingsPatchDto): Promise<TransferSettings> {
  const { data } = await getApiClient().patch<TransferSettingsDto>("/transfers/settings", body);

  return mapTransferSettings(data);
}

// ---------- §3 ----------
export async function listPendingVariances(branchId?: string): Promise<PendingVariance[]> {
  const { data } = await getApiClient().get<PendingVarianceDto[] | { items: PendingVarianceDto[] }>(
    "/transfers/pending-variances",
    { params: { branch_id: branchId } },
  );

  return listOf(data).map(mapPendingVariance);
}

export async function runEscalations(): Promise<EscalationRunResult> {
  const { data } = await getApiClient().post<EscalationRunResult | null>("/transfers/escalations/run");

  return data ?? {};
}

// ---------- §4 ----------
export async function listPricingPolicies(): Promise<PricingPolicy[]> {
  const { data } = await getApiClient().get<PricingPolicyDto | PricingPolicyDto[] | { items: PricingPolicyDto[] } | null>(
    "/transfers/pricing-policy",
  );

  return readPricingPolicies(data);
}

export async function putPricingPolicy(body: PutPricingPolicyDto): Promise<void> {
  await getApiClient().put("/transfers/pricing-policy", body);
}

export async function deletePricingPolicy(policyId: string): Promise<void> {
  await getApiClient().delete(`/transfers/pricing-policy/${policyId}`);
}

export async function getIntercompany(params: { status?: IntercompanyStatus; branchId?: string }): Promise<{
  items: IntercompanyItem[];
  balances: IntercompanyBalance[];
}> {
  const { data } = await getApiClient().get<IntercompanyDto>("/transfers/intercompany", {
    params: { status: params.status, branch_id: params.branchId },
  });

  return {
    items: (data.items ?? []).map(mapIntercompanyItem),
    balances: (data.balances ?? []).map(mapIntercompanyBalance),
  };
}

export async function settleIntercompany(entryId: string, note?: string): Promise<void> {
  await getApiClient().post(`/transfers/intercompany/${entryId}/settle`, note ? { note } : {});
}

// ---------- §5 ----------
export async function listRecurring(): Promise<Recurring[]> {
  const { data } = await getApiClient().get<RecurringDto[] | { items: RecurringDto[] }>("/transfers/recurring");

  return listOf(data).map(mapRecurring);
}

export async function createRecurring(body: CreateRecurringDto): Promise<Recurring> {
  const { data } = await getApiClient().post<RecurringDto>("/transfers/recurring", body);

  return mapRecurring(data);
}

export async function updateRecurring(recurringId: string, body: UpdateRecurringDto): Promise<Recurring> {
  const { data } = await getApiClient().patch<RecurringDto>(`/transfers/recurring/${recurringId}`, body);

  return mapRecurring(data);
}

export async function deleteRecurring(recurringId: string): Promise<void> {
  await getApiClient().delete(`/transfers/recurring/${recurringId}`);
}

export async function runRecurring(recurringId: string, idempotencyKey: string): Promise<RecurringRunResultDto> {
  const { data } = await getApiClient().post<RecurringRunResultDto>(`/transfers/recurring/${recurringId}/run`, undefined, {
    headers: { [IDEMPOTENCY_HEADER]: idempotencyKey },
  });

  return data;
}

// ---------- §6 ----------
export async function listSuggestions(status?: SuggestionStatus): Promise<Suggestion[]> {
  const { data } = await getApiClient().get<SuggestionDto[] | { items: SuggestionDto[] }>("/transfers/suggestions", {
    params: { status },
  });

  return listOf(data).map(mapSuggestion);
}

export async function generateSuggestions(): Promise<GenerateSuggestionsResultDto> {
  const { data } = await getApiClient().post<GenerateSuggestionsResultDto>("/transfers/suggestions/generate");

  return data;
}

export async function convertSuggestions(
  suggestionIds: string[],
  idempotencyKey: string,
): Promise<ConvertSuggestionsResultDto> {
  const { data } = await getApiClient().post<ConvertSuggestionsResultDto>(
    "/transfers/suggestions/convert",
    { suggestion_ids: suggestionIds },
    { headers: { [IDEMPOTENCY_HEADER]: idempotencyKey } },
  );

  return data;
}

export async function dismissSuggestion(suggestionId: string): Promise<void> {
  await getApiClient().post(`/transfers/suggestions/${suggestionId}/dismiss`);
}
