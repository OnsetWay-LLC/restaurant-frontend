import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  addTerms,
  deleteFeePolicy,
  deleteRule,
  deleteTerms,
  getProvider,
  listFeePolicies,
  listMenuCategories,
  listProviders,
  listRules,
  listTerms,
  putCredentials,
  putProviderBranches,
  removeProvider,
  restoreProvider,
  saveFeePolicy,
  saveProvider,
  saveRule,
  simulate,
  type ProviderListParams,
} from "./providers.api";

import type {
  SaveFeePolicyDto,
  SaveProviderDto,
  SaveRuleDto,
  SaveTermsDto,
  SimulateRequestDto,
} from "./providers.types";

export const providerKeys = {
  all: ["delivery", "providers"] as const,
  list: (params: ProviderListParams) => ["delivery", "providers", "list", params] as const,
  one: (id: string) => ["delivery", "providers", "one", id] as const,
  terms: (id: string) => ["delivery", "providers", "terms", id] as const,
  rules: (id: string) => ["delivery", "providers", "rules", id] as const,
  fees: (id: string) => ["delivery", "providers", "fees", id] as const,
  categories: ["menu", "categories", "options"] as const,
};

/*
 * Everything about a company refreshes
 * together (its card shows the current terms
 * and branches).
 */
function useProviderMutation<TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: providerKeys.all }),
  });
}

export function useProviders(params: ProviderListParams) {
  return useQuery({ queryKey: providerKeys.list(params), queryFn: () => listProviders(params), placeholderData: keepPreviousData });
}

export function useProvider(id: string) {
  return useQuery({ queryKey: providerKeys.one(id), queryFn: () => getProvider(id), enabled: Boolean(id) });
}

export function useSaveProvider(id: string | null) {
  return useProviderMutation((body: SaveProviderDto) => saveProvider(id, body));
}

export function useRemoveProvider() {
  return useProviderMutation((id: string) => removeProvider(id));
}

export function useRestoreProvider() {
  return useProviderMutation((id: string) => restoreProvider(id));
}

export function usePutProviderBranches(id: string) {
  return useProviderMutation((branches: { branch_id: string; external_store_id?: string | null; is_active?: boolean }[]) => putProviderBranches(id, branches));
}

export function usePutCredentials(id: string) {
  return useProviderMutation((body: { api_key?: string | null; webhook_secret?: string | null }) => putCredentials(id, body));
}

export function useTerms(id: string) {
  return useQuery({ queryKey: providerKeys.terms(id), queryFn: () => listTerms(id), enabled: Boolean(id) });
}

export function useAddTerms(id: string) {
  return useProviderMutation((body: SaveTermsDto) => addTerms(id, body));
}

export function useDeleteTerms(id: string) {
  return useProviderMutation((termsId: string) => deleteTerms(id, termsId));
}

export function useRules(id: string) {
  return useQuery({ queryKey: providerKeys.rules(id), queryFn: () => listRules(id), enabled: Boolean(id) });
}

export function useSaveRule(providerId: string, ruleId: string | null) {
  return useProviderMutation((body: SaveRuleDto) => saveRule(providerId, ruleId, body));
}

export function useDeleteRule() {
  return useProviderMutation((ruleId: string) => deleteRule(ruleId));
}

export function useFeePolicies(id: string) {
  return useQuery({ queryKey: providerKeys.fees(id), queryFn: () => listFeePolicies(id), enabled: Boolean(id) });
}

export function useSaveFeePolicy(providerId: string, policyId: string | null) {
  return useProviderMutation((body: SaveFeePolicyDto) => saveFeePolicy(providerId, policyId, body));
}

export function useDeleteFeePolicy() {
  return useProviderMutation((policyId: string) => deleteFeePolicy(policyId));
}

export function useSimulate(id: string) {
  return useMutation({ mutationFn: (body: SimulateRequestDto) => simulate(id, body) });
}

export function useMenuCategories(enabled = true) {
  return useQuery({ queryKey: providerKeys.categories, queryFn: listMenuCategories, enabled, staleTime: 60_000 });
}
