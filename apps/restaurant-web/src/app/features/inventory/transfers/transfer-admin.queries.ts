import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  convertSuggestions,
  createRecurring,
  deletePricingPolicy,
  deleteRecurring,
  dismissSuggestion,
  generateSuggestions,
  getIntercompany,
  getTransferSettings,
  listPendingVariances,
  listPricingPolicies,
  listRecurring,
  listSuggestions,
  putPricingPolicy,
  runEscalations,
  runRecurring,
  settleIntercompany,
  updateRecurring,
  updateTransferSettings,
} from "./transfer-admin.api";

import type {
  CreateRecurringDto,
  IntercompanyStatus,
  PutPricingPolicyDto,
  SuggestionStatus,
  TransferSettingsPatchDto,
  UpdateRecurringDto,
} from "./transfer-admin.types";

import {
  transferKeys,
} from "./transfers.queries";

/*
 * Under ["transfers", …] so a change to a
 * transfer also refreshes these lists.
 */
export const transferAdminKeys = {
  settings: ["transfers", "settings"] as const,
  pending: (branchId?: string) => ["transfers", "pending-variances", branchId ?? "all"] as const,
  pricing: ["transfers", "pricing-policy"] as const,
  intercompany: (params: { status?: IntercompanyStatus; branchId?: string }) =>
    ["transfers", "intercompany", params] as const,
  intercompanyAll: ["transfers", "intercompany"] as const,
  recurring: ["transfers", "recurring"] as const,
  suggestions: (status?: SuggestionStatus) => ["transfers", "suggestions", status ?? "all"] as const,
  suggestionsAll: ["transfers", "suggestions"] as const,
};

// ---------- §2 ----------
export function useTransferSettings(enabled = true) {
  return useQuery({
    queryKey: transferAdminKeys.settings,
    queryFn: getTransferSettings,
    enabled,
  });
}

export function useUpdateTransferSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: TransferSettingsPatchDto) => updateTransferSettings(body),
    onSuccess: (settings) => queryClient.setQueryData(transferAdminKeys.settings, settings),
  });
}

// ---------- §3 ----------
export function usePendingVariances(branchId?: string, enabled = true) {
  return useQuery({
    queryKey: transferAdminKeys.pending(branchId),
    queryFn: () => listPendingVariances(branchId),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useRunEscalations() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: runEscalations,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transfers", "pending-variances"] }),
  });
}

// ---------- §4 ----------
export function usePricingPolicies(enabled = true) {
  return useQuery({
    queryKey: transferAdminKeys.pricing,
    queryFn: listPricingPolicies,
    enabled,
  });
}

export function usePutPricingPolicy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: PutPricingPolicyDto) => putPricingPolicy(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferAdminKeys.pricing }),
  });
}

export function useDeletePricingPolicy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (policyId: string) => deletePricingPolicy(policyId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferAdminKeys.pricing }),
  });
}

export function useIntercompany(params: { status?: IntercompanyStatus; branchId?: string }, enabled = true) {
  return useQuery({
    queryKey: transferAdminKeys.intercompany(params),
    queryFn: () => getIntercompany(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSettleIntercompany() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) => settleIntercompany(id, note),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferAdminKeys.intercompanyAll }),
  });
}

// ---------- §5 ----------
export function useRecurring(enabled = true) {
  return useQuery({
    queryKey: transferAdminKeys.recurring,
    queryFn: listRecurring,
    enabled,
  });
}

export function useCreateRecurring() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateRecurringDto) => createRecurring(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferAdminKeys.recurring }),
  });
}

export function useUpdateRecurring() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateRecurringDto }) => updateRecurring(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferAdminKeys.recurring }),
  });
}

export function useDeleteRecurring() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (recurringId: string) => deleteRecurring(recurringId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferAdminKeys.recurring }),
  });
}

/*
 * A run makes a draft (maybe submitted):
 * the transfer lists change too.
 */
export function useRunRecurring() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, idempotencyKey }: { id: string; idempotencyKey: string }) => runRecurring(id, idempotencyKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferKeys.all }),
  });
}

// ---------- §6 ----------
export function useSuggestions(status?: SuggestionStatus, enabled = true) {
  return useQuery({
    queryKey: transferAdminKeys.suggestions(status),
    queryFn: () => listSuggestions(status),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useGenerateSuggestions() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: generateSuggestions,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferAdminKeys.suggestionsAll }),
  });
}

export function useConvertSuggestions() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ ids, idempotencyKey }: { ids: string[]; idempotencyKey: string }) =>
      convertSuggestions(ids, idempotencyKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferKeys.all }),
  });
}

export function useDismissSuggestion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (suggestionId: string) => dismissSuggestion(suggestionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferAdminKeys.suggestionsAll }),
  });
}
