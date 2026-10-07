import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  closePeriod,
  createAccount,
  createEntry,
  deleteEntry,
  getAccountingSettings,
  getAccountTree,
  getChartStatus,
  getEntry,
  getLedger,
  getNextCode,
  getTrialBalance,
  initializeChart,
  listAccounts,
  listEntries,
  listMappings,
  listPeriods,
  removeBranchMapping,
  reopenPeriod,
  runEntryAction,
  saveMapping,
  updateAccount,
  updateAccountingSettings,
  updateEntry,
  type EntryAction,
} from "./accounting.api";

import type {
  CreateAccountRequestDto,
  EntryListParams,
  LedgerParams,
  SaveEntryRequestDto,
  TrialBalanceParams,
  UpdateAccountingSettingsDto,
  UpdateAccountRequestDto,
} from "./accounting.types";

/*
 * Everything sits under ["accounting"]: an
 * entry that posts changes the reports, a
 * new account changes the pickers… so any
 * write refreshes the whole module (it is
 * small and head-office only).
 */
export const accountingKeys = {
  all: ["accounting"] as const,
  status: ["accounting", "status"] as const,
  tree: ["accounting", "accounts", "tree"] as const,
  postable: ["accounting", "accounts", "postable"] as const,
  liabilities: ["accounting", "accounts", "liabilities"] as const,
  nextCode: (parentId: string) => ["accounting", "accounts", "next-code", parentId] as const,
  mappings: ["accounting", "mappings"] as const,
  settings: ["accounting", "settings"] as const,
  periods: (year: number | undefined) => ["accounting", "periods", year ?? "current"] as const,
  entries: (params: EntryListParams) => ["accounting", "entries", "list", params] as const,
  entry: (entryId: string) => ["accounting", "entries", "detail", entryId] as const,
  ledger: (params: LedgerParams) => ["accounting", "ledger", params] as const,
  trialBalance: (params: TrialBalanceParams) => ["accounting", "trial-balance", params] as const,
};

function useRefreshAccounting() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: accountingKeys.all });
}

export function useChartStatus(enabled = true) {
  return useQuery({ queryKey: accountingKeys.status, queryFn: getChartStatus, enabled });
}

export function useInitializeChart() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: (mode: "template" | "empty") => initializeChart(mode),
    onSuccess: refresh,
  });
}

export function useAccountTree(enabled = true) {
  return useQuery({ queryKey: accountingKeys.tree, queryFn: getAccountTree, enabled });
}

/*
 * Accounts an entry line can use (§9):
 * leaves that are active.
 */
export function usePostableAccounts(enabled = true) {
  return useQuery({
    queryKey: accountingKeys.postable,
    queryFn: () => listAccounts({ isPostable: true, isActive: true }),
    enabled,
    staleTime: 30_000,
  });
}

/*
 * Active liability accounts, parents
 * included: "Accounts payable" may now be a
 * parent account — every supplier gets its
 * own account under it (Postings &
 * Suppliers v1.2 §4).
 */
export function useLiabilityAccounts(enabled = true) {
  return useQuery({
    queryKey: accountingKeys.liabilities,
    queryFn: () => listAccounts({ type: "liability", isActive: true }),
    enabled,
    staleTime: 30_000,
  });
}

export function useNextCode(parentId: string | null) {
  return useQuery({
    queryKey: accountingKeys.nextCode(parentId ?? ""),
    queryFn: () => getNextCode(parentId ?? ""),
    enabled: Boolean(parentId),
    gcTime: 0,
  });
}

export function useCreateAccount() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: (body: CreateAccountRequestDto) => createAccount(body),
    onSuccess: refresh,
  });
}

export function useUpdateAccount(accountId: string) {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: (body: UpdateAccountRequestDto) => updateAccount(accountId, body),
    onSuccess: refresh,
  });
}

export function useMappings(enabled = true) {
  return useQuery({ queryKey: accountingKeys.mappings, queryFn: listMappings, enabled });
}

export function useSaveMapping() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: ({ key, accountId, branchId }: { key: string; accountId: string; branchId?: string }) =>
      saveMapping(key, accountId, branchId),
    onSuccess: refresh,
  });
}

export function useRemoveBranchMapping() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: ({ key, branchId }: { key: string; branchId: string }) => removeBranchMapping(key, branchId),
    onSuccess: refresh,
  });
}

export function useAccountingSettings(enabled = true) {
  return useQuery({ queryKey: accountingKeys.settings, queryFn: getAccountingSettings, enabled });
}

export function useUpdateAccountingSettings() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: (body: UpdateAccountingSettingsDto) => updateAccountingSettings(body),
    onSuccess: refresh,
  });
}

export function usePeriods(fiscalYear: number | undefined, enabled = true) {
  return useQuery({
    queryKey: accountingKeys.periods(fiscalYear),
    queryFn: () => listPeriods(fiscalYear),
    enabled,
    retry: false,
  });
}

export function useClosePeriod() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: (periodId: string) => closePeriod(periodId),
    onSuccess: refresh,
  });
}

export function useReopenPeriod() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: ({ periodId, reason }: { periodId: string; reason: string }) => reopenPeriod(periodId, reason),
    onSuccess: refresh,
  });
}

export function useEntries(params: EntryListParams, enabled = true) {
  return useQuery({
    queryKey: accountingKeys.entries(params),
    queryFn: () => listEntries(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * Only the total: "waiting for approval"
 * counts.
 */
export function useEntryCount(params: Omit<EntryListParams, "page" | "limit">, enabled = true) {
  return useQuery({
    queryKey: accountingKeys.entries({ ...params, page: 1, limit: 1 }),
    queryFn: () => listEntries({ ...params, page: 1, limit: 1 }),
    select: (data) => data.total,
    enabled,
  });
}

export function useEntry(entryId: string) {
  return useQuery({
    queryKey: accountingKeys.entry(entryId),
    queryFn: () => getEntry(entryId),
    enabled: Boolean(entryId),
  });
}

export function useSaveEntry(entryId?: string) {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: (body: SaveEntryRequestDto) => (entryId ? updateEntry(entryId, body) : createEntry(body)),
    onSuccess: refresh,
  });
}

export function useDeleteEntry(entryId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => deleteEntry(entryId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: accountingKeys.entry(entryId) });

      return queryClient.invalidateQueries({ queryKey: accountingKeys.all });
    },
  });
}

export function useEntryAction(entryId: string) {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: ({ action, body }: { action: EntryAction; body?: { reason?: string; reversal_date?: string } }) =>
      runEntryAction(entryId, action, body),
    onSuccess: refresh,
  });
}

export function useLedger(params: LedgerParams | null) {
  return useQuery({
    queryKey: accountingKeys.ledger(params ?? { accountId: "", page: 1, limit: 50 }),
    queryFn: () => getLedger(params!),
    enabled: Boolean(params?.accountId),
    placeholderData: keepPreviousData,
  });
}

export function useTrialBalance(params: TrialBalanceParams) {
  return useQuery({
    queryKey: accountingKeys.trialBalance(params),
    queryFn: () => getTrialBalance(params),
    placeholderData: keepPreviousData,
  });
}
