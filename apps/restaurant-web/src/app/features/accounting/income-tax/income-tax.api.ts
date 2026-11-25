import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  IncomeTaxBody,
  IncomeTaxReturnDto,
  IncomeTaxSettingsDto,
  IncomeTaxViewDto,
} from "./income-tax-logic";

/*
 * ==========================================
 * INCOME TAX API (2026-11-23 §2)
 * ==========================================
 *
 *   GET  income-tax/settings?book_branch_id          acc.trial-balance.view
 *   PUT  income-tax/settings                         acc.period.update
 *   POST income-tax/calculate      (nothing saved)   acc.trial-balance.view
 *   PUT  income-tax/draft          (save / replace)  acc.period.update
 *   GET  income-tax/returns?book_branch_id           acc.trial-balance.view
 *   GET  income-tax/returns/:id                      acc.trial-balance.view
 *   POST income-tax/returns/:id/actions/approve      acc.period.approve
 *   POST income-tax/returns/:id/actions/void {reason} acc.period.approve
 *
 * Under ["accounting"]: approving posts an
 * entry, so the whole module refreshes.
 */
const BASE = "/accounting/income-tax";

const keys = {
  all: ["accounting", "income-tax"] as const,
  settings: (bookId: string | null) => ["accounting", "income-tax", "settings", bookId ?? ""] as const,
  calculate: (body: IncomeTaxBody | null) => ["accounting", "income-tax", "calculate", body] as const,
  list: (bookId: string | null) => ["accounting", "income-tax", "list", bookId ?? ""] as const,
  detail: (id: string) => ["accounting", "income-tax", "detail", id] as const,
};

function items<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  return (data as { items?: T[] } | null)?.items ?? [];
}

export function useIncomeTaxSettings(bookId: string | null, enabled = true) {
  return useQuery({
    queryKey: keys.settings(bookId),
    queryFn: async () => (await getApiClient().get<IncomeTaxSettingsDto>(`${BASE}/settings`, { params: { book_branch_id: bookId ?? undefined } })).data,
    enabled,
  });
}

export function useSaveIncomeTaxSettings() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (body: { book_branch_id?: string; income_tax_rate: string; national_contribution_rate?: string }) =>
      (await getApiClient().put<IncomeTaxSettingsDto>(`${BASE}/settings`, body)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.all }),
  });
}

/*
 * POST calculate saves nothing: read as a
 * query, keyed by the body (the page waits
 * for typing to stop).
 */
export function useIncomeTaxCalculation(body: IncomeTaxBody | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.calculate(body),
    queryFn: async () => (await getApiClient().post<IncomeTaxViewDto>(`${BASE}/calculate`, body)).data,
    enabled: enabled && Boolean(body),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useIncomeTaxReturns(bookId: string | null, enabled = true) {
  return useQuery({
    queryKey: keys.list(bookId),
    queryFn: async () => items<IncomeTaxReturnDto>((await getApiClient().get(`${BASE}/returns`, { params: { book_branch_id: bookId ?? undefined } })).data),
    enabled,
  });
}

export function useIncomeTaxReturn(id: string | null) {
  return useQuery({
    queryKey: keys.detail(id ?? ""),
    queryFn: async () => (await getApiClient().get<IncomeTaxViewDto>(`${BASE}/returns/${id}`)).data,
    enabled: Boolean(id),
  });
}

export function useSaveIncomeTaxDraft() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (body: IncomeTaxBody) => (await getApiClient().put<IncomeTaxViewDto>(`${BASE}/draft`, body)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useIncomeTaxAction() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, action, reason }: { id: string; action: "approve" | "void"; reason?: string }) =>
      (await getApiClient().post<IncomeTaxViewDto>(`${BASE}/returns/${id}/actions/${action}`, action === "void" ? { reason } : undefined)).data,
    // Approve / void post or reverse an entry: refresh the ledger too.
    onSuccess: () => client.invalidateQueries({ queryKey: ["accounting"] }),
  });
}
