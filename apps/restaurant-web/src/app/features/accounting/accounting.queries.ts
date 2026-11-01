import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  closePeriod,
  createAccount,
  createEntry,
  deleteAccount,
  deleteEntry,
  getAccountingSettings,
  getAccountTree,
  getBookTrees,
  getEntry,
  getLedger,
  getLedgerOverview,
  getMappings,
  getNextCode,
  getTrialBalance,
  initializeBook,
  listAccounts,
  listBooks,
  listEntries,
  listPeriods,
  reopenPeriod,
  runEntryAction,
  saveMapping,
  updateAccount,
  updateAccountingSettings,
  updateBook,
  updateEntry,
  type EntryAction,
} from "./accounting.api";

import type {
  CashAccountMode,
  CreateAccountRequestDto,
  InitializeBookRequestDto,
  EntryListParams,
  LedgerOverviewParams,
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
  books: ["accounting", "books"] as const,

  /*
   * Account names come in the reader's
   * language (names[lang] ?? name).
   */
  tree: (bookId: string, lang: string, balances = false) => ["accounting", "accounts", "tree", bookId, lang, balances] as const,
  groups: (lang: string, balances: boolean) => ["accounting", "accounts", "groups", lang, balances] as const,
  postable: (bookId: string, lang: string) => ["accounting", "accounts", "postable", bookId, lang] as const,
  nextCode: (parentId: string) => ["accounting", "accounts", "next-code", parentId] as const,
  mappings: (bookId: string) => ["accounting", "mappings", bookId] as const,
  settings: ["accounting", "settings"] as const,
  periods: (year: number | undefined) => ["accounting", "periods", year ?? "current"] as const,
  entries: (params: EntryListParams) => ["accounting", "entries", "list", params] as const,
  entry: (entryId: string) => ["accounting", "entries", "detail", entryId] as const,
  ledger: (params: LedgerParams) => ["accounting", "ledger", params] as const,
  ledgerOverview: (params: LedgerOverviewParams) => ["accounting", "ledger-overview", params] as const,
  trialBalance: (params: TrialBalanceParams) => ["accounting", "trial-balance", params] as const,
};

function useRefreshAccounting() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: accountingKeys.all });
}

function useLang() {
  const {
    i18n,
  } = useTranslation();

  return i18n.resolvedLanguage ?? "ar";
}

/*
 * The books the user sees (§3): what the
 * book pickers offer.
 */
export function useBooks(enabled = true) {
  return useQuery({ queryKey: accountingKeys.books, queryFn: listBooks, enabled, staleTime: 30_000 });
}

export function useInitializeBook() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: ({ branchId, body }: { branchId: string; body: InitializeBookRequestDto }) => initializeBook(branchId, body),
    onSuccess: refresh,
  });
}

export function useUpdateBook() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: ({ branchId, mode }: { branchId: string; mode: CashAccountMode }) => updateBook(branchId, mode),
    onSuccess: refresh,
  });
}

/*
 * No book = the mother's (the server's
 * default).
 */
export function useAccountTree(bookId: string | null | undefined, enabled = true, withBalances = false) {
  const lang = useLang();

  return useQuery({
    queryKey: accountingKeys.tree(bookId ?? "", lang, withBalances),
    queryFn: () => getAccountTree(bookId || undefined, withBalances),
    enabled,
  });
}

export function useBookTrees(enabled: boolean, withBalances = false) {
  const lang = useLang();

  return useQuery({
    queryKey: accountingKeys.groups(lang, withBalances),
    queryFn: () => getBookTrees(withBalances),
    enabled,
  });
}

/*
 * Accounts an entry line can use (§4):
 * active level-4 accounts of one book.
 */
export function usePostableAccounts(enabled = true, bookId?: string | null) {
  const lang = useLang();

  return useQuery({
    queryKey: accountingKeys.postable(bookId ?? "", lang),
    queryFn: () => listAccounts({ bookId: bookId || undefined, isPostable: true, isActive: true }),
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

export function useDeleteAccount() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: (accountId: string) => deleteAccount(accountId),
    onSuccess: refresh,
  });
}

export function useMappings(bookId: string | null) {
  return useQuery({
    queryKey: accountingKeys.mappings(bookId ?? ""),
    queryFn: () => getMappings(bookId!),
    enabled: Boolean(bookId),
  });
}

export function useSaveMapping() {
  const refresh = useRefreshAccounting();

  return useMutation({
    mutationFn: ({ key, bookId, accountId }: { key: string; bookId: string; accountId: string }) =>
      saveMapping(key, bookId, accountId),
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

export function useLedgerOverview(params: LedgerOverviewParams, enabled = true) {
  return useQuery({
    queryKey: accountingKeys.ledgerOverview(params),
    queryFn: () => getLedgerOverview(params),
    placeholderData: keepPreviousData,
    enabled,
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

export function useTrialBalance(params: TrialBalanceParams, enabled = true) {
  return useQuery({
    queryKey: accountingKeys.trialBalance(params),
    queryFn: () => getTrialBalance(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}
