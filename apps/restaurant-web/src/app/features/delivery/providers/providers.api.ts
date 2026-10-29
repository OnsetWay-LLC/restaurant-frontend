import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapFeePolicy,
  mapProvider,
  mapRule,
  mapTerms,
} from "./providers-logic";

import type {
  CommissionRule,
  CommissionRuleDto,
  FeePolicy,
  FeePolicyDto,
  MenuCategoryOption,
  Provider,
  ProviderDto,
  SaveFeePolicyDto,
  SaveProviderDto,
  SaveRuleDto,
  SaveTermsDto,
  SimulateRequestDto,
  SimulateResultDto,
  Terms,
  TermsDto,
} from "./providers.types";

/*
 * ==========================================
 * DELIVERY COMPANIES API (DLV v1 §4–§5)
 * ==========================================
 *
 * Writing needs the permission for the whole
 * restaurant (tenant); a branch user reads
 * only the companies linked to their
 * branches. Keys are never returned — only
 * their last 4 characters.
 */
const api = () => getApiClient();

export interface ProviderListParams {
  status?: "active" | "archived" | "all";
  search?: string;
  page: number;
  limit: number;
}

export async function listProviders(params: ProviderListParams): Promise<{ items: Provider[]; total: number }> {
  const { data } = await api().get<{ items: ProviderDto[]; total: number }>("/delivery/providers", {
    params: { status: params.status || undefined, search: params.search?.trim() || undefined, page: params.page, limit: params.limit },
  });

  return { items: data.items.map(mapProvider), total: data.total };
}

export async function getProvider(id: string): Promise<Provider> {
  const { data } = await api().get<ProviderDto>(`/delivery/providers/${id}`);

  return mapProvider(data);
}

export async function saveProvider(id: string | null, body: SaveProviderDto): Promise<Provider> {
  const { data } = id ? await api().patch<ProviderDto>(`/delivery/providers/${id}`, body) : await api().post<ProviderDto>("/delivery/providers", body);

  return mapProvider(data);
}

export async function removeProvider(id: string): Promise<{ deleted?: boolean; archived?: boolean }> {
  const { data } = await api().delete<{ deleted?: boolean; archived?: boolean }>(`/delivery/providers/${id}`);

  return data ?? {};
}

export async function restoreProvider(id: string): Promise<Provider> {
  const { data } = await api().post<ProviderDto>(`/delivery/providers/${id}/restore`);

  return mapProvider(data);
}

export async function putProviderBranches(id: string, branches: { branch_id: string; external_store_id?: string | null; is_active?: boolean }[]): Promise<Provider> {
  const { data } = await api().put<ProviderDto>(`/delivery/providers/${id}/branches`, { branches });

  return mapProvider(data);
}

export async function putCredentials(id: string, body: { api_key?: string | null; webhook_secret?: string | null }): Promise<Provider> {
  const { data } = await api().put<ProviderDto>(`/delivery/providers/${id}/credentials`, body);

  return mapProvider(data);
}

// ---------- terms ----------
export async function listTerms(id: string): Promise<Terms[]> {
  const { data } = await api().get<TermsDto[]>(`/delivery/providers/${id}/terms`);

  return data.map(mapTerms);
}

export async function addTerms(id: string, body: SaveTermsDto): Promise<Terms[]> {
  const { data } = await api().post<TermsDto[]>(`/delivery/providers/${id}/terms`, body);

  return data.map(mapTerms);
}

export async function deleteTerms(id: string, termsId: string): Promise<Terms[]> {
  const { data } = await api().delete<TermsDto[]>(`/delivery/providers/${id}/terms/${termsId}`);

  return data.map(mapTerms);
}

// ---------- commission rules ----------
export async function listRules(id: string, includeInactive = true): Promise<CommissionRule[]> {
  const { data } = await api().get<CommissionRuleDto[]>(`/delivery/providers/${id}/commission-rules`, { params: { include_inactive: includeInactive } });

  return data.map(mapRule);
}

export async function saveRule(providerId: string, ruleId: string | null, body: SaveRuleDto): Promise<CommissionRule> {
  const { data } = ruleId
    ? await api().patch<CommissionRuleDto>(`/delivery/commission-rules/${ruleId}`, body)
    : await api().post<CommissionRuleDto>(`/delivery/providers/${providerId}/commission-rules`, body);

  return mapRule(data);
}

export async function deleteRule(ruleId: string): Promise<void> {
  await api().delete(`/delivery/commission-rules/${ruleId}`);
}

// ---------- fee policies ----------
export async function listFeePolicies(id: string, includeInactive = true): Promise<FeePolicy[]> {
  const { data } = await api().get<FeePolicyDto[]>(`/delivery/providers/${id}/fee-policies`, { params: { include_inactive: includeInactive } });

  return data.map(mapFeePolicy);
}

export async function saveFeePolicy(providerId: string, policyId: string | null, body: SaveFeePolicyDto): Promise<FeePolicy> {
  const { data } = policyId
    ? await api().patch<FeePolicyDto>(`/delivery/fee-policies/${policyId}`, body)
    : await api().post<FeePolicyDto>(`/delivery/providers/${providerId}/fee-policies`, body);

  return mapFeePolicy(data);
}

export async function deleteFeePolicy(policyId: string): Promise<void> {
  await api().delete(`/delivery/fee-policies/${policyId}`);
}

// ---------- simulator ----------
export async function simulate(id: string, body: SimulateRequestDto): Promise<SimulateResultDto> {
  const { data } = await api().post<SimulateResultDto>(`/delivery/providers/${id}/commission/simulate`, body);

  return data;
}

// ---------- menu categories (MNU, for the commission scope) ----------
export async function listMenuCategories(): Promise<MenuCategoryOption[]> {
  const { data } = await api().get<MenuCategoryOption[] | { items: MenuCategoryOption[] }>("/menu/categories");

  return Array.isArray(data) ? data : data.items;
}
