import {
  getApiClient,
} from "@onsetway/api-client";

import {
  i18n,
} from "@onsetway/i18n";

import {
  flattenAccounts,
  mapAccount,
  mapAccountingSettings,
  mapBook,
  mapEntry,
  mapLedger,
  mapMappings,
  mapPeriod,
  mapPeriodYear,
} from "./accounting-logic";

import type {
  Account,
  AccountDto,
  AccountingSettings,
  AccountingSettingsDto,
  AccountListParams,
  Book,
  BookTree,
  BookTreeDto,
  BookViewDto,
  CashAccountMode,
  CreateAccountRequestDto,
  EntryListParams,
  JournalEntry,
  JournalEntryDto,
  InitializeBookRequestDto,
  Ledger,
  LedgerOverviewDto,
  LedgerOverviewParams,
  LedgerDto,
  LedgerParams,
  Mappings,
  MappingsDto,
  Period,
  PeriodDto,
  PeriodYear,
  PeriodYearDto,
  SaveEntryRequestDto,
  TrialBalanceDto,
  TrialBalanceParams,
  UpdateAccountingSettingsDto,
  UpdateAccountRequestDto,
} from "./accounting.types";

/*
 * ==========================================
 * ACCOUNTING API (full frontend contract
 * v4.0)
 * ==========================================
 *
 *   GET    /accounting/books                          chart-of-accounts.view        §3
 *   POST   /accounting/books/:branchId/initialize     coa-mode.choose (tenant)      §3
 *   PATCH  /accounting/books/:branchId                coa-mode.choose (tenant)      §3
 *   GET    /accounting/accounts?book_branch_id&…      chart-of-accounts.view        §4
 *   GET    /accounting/accounts/next-code             chart-of-accounts.configure   §4
 *   POST   /accounting/accounts                       chart-of-accounts.configure   §4
 *   PATCH  /accounting/accounts/:id                   by field                      §4
 *   DELETE /accounting/accounts/:id                   chart-of-accounts.configure   §4
 *   GET    /accounting/account-mappings?book_branch_id chart-of-accounts.view       §5
 *   PUT    /accounting/account-mappings/:key          account-mapping.configure     §5
 *   GET    /accounting/settings                       period.view                   §6
 *   PUT    /accounting/settings                       settings.configure (tenant)   §6
 *   GET    /accounting/periods?fiscal_year            period.view                   §15.1
 *   POST   /accounting/periods/:id/actions/close      period.update                 §15.1
 *   POST   /accounting/periods/:id/actions/reopen     period.approve                §15.1
 *   GET    /accounting/journal-entries                journal-entry.view            §7.3
 *   GET    /accounting/journal-entries/:id            journal-entry.view            §7.3
 *   POST   /accounting/journal-entries                journal-entry.create          §7.4
 *   PATCH  /accounting/journal-entries/:id            journal-entry.create          §7.4
 *   DELETE /accounting/journal-entries/:id            journal-entry.create          §7.4
 *   POST   …/:id/actions/submit                       journal-entry.create          §7.5
 *   POST   …/:id/actions/approve | reject             journal-entry.approve         §7.5
 *   POST   …/:id/actions/reverse                      journal-entry.void            §7.5
 *   GET    /accounting/general-ledger/:accountId      general-ledger.view           §10.2
 *   GET    /accounting/trial-balance                  trial-balance.view            §11
 *
 * Without book_branch_id the server uses the
 * mother's book.
 */
const bool = (value: boolean | undefined) => (value === undefined ? undefined : String(value));

const lang = () => i18n.resolvedLanguage;

export async function listBooks(): Promise<Book[]> {
  const { data } = await getApiClient().get<BookViewDto[]>("/accounting/books");

  return data.map(mapBook);
}

export async function initializeBook(branchId: string, body: InitializeBookRequestDto): Promise<Book> {
  const { data } = await getApiClient().post<BookViewDto>(`/accounting/books/${branchId}/initialize`, body);

  return mapBook(data);
}

export async function updateBook(branchId: string, cashAccountMode: CashAccountMode): Promise<Book> {
  const { data } = await getApiClient().patch<BookViewDto>(`/accounting/books/${branchId}`, {
    cash_account_mode: cashAccountMode,
  });

  return mapBook(data);
}

/*
 * One book's whole tree (no filters with
 * tree=true, §4), flattened in code order.
 */
export async function getAccountTree(bookId?: string, withBalances = false): Promise<Account[]> {
  const { data } = await getApiClient().get<AccountDto[]>("/accounting/accounts", {
    params: { tree: "true", book_branch_id: bookId, with_balances: withBalances ? "true" : undefined },
  });

  return flattenAccounts(data, lang());
}

/*
 * Every book side by side (§4 "group view").
 */
export async function getBookTrees(withBalances = false): Promise<BookTree[]> {
  const { data } = await getApiClient().get<BookTreeDto[]>("/accounting/accounts", {
    params: { tree: "true", with_balances: withBalances ? "true" : undefined },
  });

  return data.map((group) => ({
    bookId: group.branch_id,
    bookName: group.branch_name,
    isMother: Boolean(group.is_mother),
    mode: group.mode,
    linkedToMother: Boolean(group.linked_to_mother),
    accounts: flattenAccounts(group.accounts, lang()),
  }));
}

export async function listAccounts(params: AccountListParams = {}): Promise<Account[]> {
  const { data } = await getApiClient().get<AccountDto[]>("/accounting/accounts", {
    params: {
      book_branch_id: params.bookId,
      search: params.search?.trim() || undefined,
      account_type: params.type,
      is_active: bool(params.isActive),
      is_postable: bool(params.isPostable),
    },
  });

  return data.map((dto) => mapAccount(dto, lang()));
}

export async function getNextCode(parentId: string): Promise<string> {
  const { data } = await getApiClient().get<{ code: string }>("/accounting/accounts/next-code", {
    params: { parent_account_id: parentId },
  });

  return data.code;
}

export async function createAccount(body: CreateAccountRequestDto): Promise<Account> {
  const { data } = await getApiClient().post<AccountDto>("/accounting/accounts", body);

  return mapAccount(data, lang());
}

export async function updateAccount(accountId: string, body: UpdateAccountRequestDto): Promise<Account> {
  const { data } = await getApiClient().patch<AccountDto>(`/accounting/accounts/${accountId}`, body);

  return mapAccount(data, lang());
}

export async function deleteAccount(accountId: string): Promise<void> {
  await getApiClient().delete(`/accounting/accounts/${accountId}`);
}

export async function getMappings(bookId: string): Promise<Mappings> {
  const { data } = await getApiClient().get<MappingsDto>("/accounting/account-mappings", {
    params: { book_branch_id: bookId },
  });

  return mapMappings(data);
}

export async function saveMapping(key: string, bookId: string, accountId: string): Promise<Mappings> {
  const { data } = await getApiClient().put<MappingsDto>(`/accounting/account-mappings/${key}`, {
    book_branch_id: bookId,
    account_id: accountId,
  });

  return mapMappings(data);
}

export async function getAccountingSettings(): Promise<AccountingSettings> {
  const { data } = await getApiClient().get<AccountingSettingsDto>("/accounting/settings");

  return mapAccountingSettings(data);
}

export async function updateAccountingSettings(
  body: UpdateAccountingSettingsDto,
): Promise<AccountingSettings> {
  const { data } = await getApiClient().put<AccountingSettingsDto>("/accounting/settings", body);

  return mapAccountingSettings(data);
}

export async function listPeriods(fiscalYear?: number): Promise<PeriodYear> {
  const { data } = await getApiClient().get<PeriodYearDto>("/accounting/periods", {
    params: { fiscal_year: fiscalYear },
  });

  return mapPeriodYear(data);
}

export async function closePeriod(periodId: string): Promise<Period> {
  const { data } = await getApiClient().post<PeriodDto>(`/accounting/periods/${periodId}/actions/close`);

  return mapPeriod(data);
}

export async function reopenPeriod(periodId: string, reason: string): Promise<Period> {
  const { data } = await getApiClient().post<PeriodDto>(`/accounting/periods/${periodId}/actions/reopen`, {
    reason,
  });

  return mapPeriod(data);
}

export async function listEntries(params: EntryListParams): Promise<{
  items: JournalEntry[];
  total: number;
}> {
  const { data } = await getApiClient().get<{ items: JournalEntryDto[]; total: number }>(
    "/accounting/journal-entries",
    {
      params: {
        book_branch_id: params.bookId,
        page: params.page,
        limit: params.limit,
        status: params.status,
        entry_type: params.type,
        from: params.from || undefined,
        to: params.to || undefined,
        account_id: params.accountId,
        branch_id: params.branchId,
        search: params.search?.trim() || undefined,
        has_fx: params.hasFx,
        fx_stale: params.fxStale,
      },
    },
  );

  return { items: data.items.map(mapEntry), total: data.total };
}

export async function getEntry(entryId: string): Promise<JournalEntry> {
  const { data } = await getApiClient().get<JournalEntryDto>(`/accounting/journal-entries/${entryId}`);

  return mapEntry(data);
}

export async function createEntry(body: SaveEntryRequestDto): Promise<JournalEntry> {
  const { data } = await getApiClient().post<JournalEntryDto>("/accounting/journal-entries", body);

  return mapEntry(data);
}

export async function updateEntry(entryId: string, body: Partial<SaveEntryRequestDto>): Promise<JournalEntry> {
  const { data } = await getApiClient().patch<JournalEntryDto>(`/accounting/journal-entries/${entryId}`, body);

  return mapEntry(data);
}

export async function deleteEntry(entryId: string): Promise<void> {
  await getApiClient().delete(`/accounting/journal-entries/${entryId}`);
}

export type EntryAction = "submit" | "approve" | "reject" | "reverse";

/*
 * reject: { reason }; reverse: { reason,
 * reversal_date? } → the NEW reversal entry.
 */
export async function runEntryAction(
  entryId: string,
  action: EntryAction,
  body?: { reason?: string; reversal_date?: string },
): Promise<JournalEntry> {
  const { data } = await getApiClient().post<JournalEntryDto>(
    `/accounting/journal-entries/${entryId}/actions/${action}`,
    body,
  );

  return mapEntry(data);
}

export async function getLedger(params: LedgerParams): Promise<Ledger> {
  const { data } = await getApiClient().get<LedgerDto>(`/accounting/general-ledger/${params.accountId}`, {
    params: {
      from: params.from || undefined,
      to: params.to || undefined,
      branch_id: params.branchId,
      closing_mode: params.closingMode,
      page: params.page,
      limit: params.limit,
    },
  });

  return mapLedger(data);
}

export async function getLedgerOverview(params: LedgerOverviewParams): Promise<LedgerOverviewDto> {
  const { data } = await getApiClient().get<LedgerOverviewDto>("/accounting/general-ledger", {
    params: {
      book_branch_id: params.bookId,
      from: params.from || undefined,
      to: params.to || undefined,
      branch_id: params.branchId,
      hide_zero: params.hideZero ? "true" : undefined,
      closing_mode: params.closingMode,
    },
  });

  return data;
}

/*
 * §10.3: a CSV file (every filtered account,
 * or every line of one account) — saved
 * with the server's file name.
 */
export async function exportLedger(params: LedgerOverviewParams, accountId?: string): Promise<{ rows: number }> {
  const response = await getApiClient().get<Blob>(`/accounting/general-ledger${accountId ? `/${accountId}` : ""}/export`, {
    params: {
      book_branch_id: accountId ? undefined : params.bookId,
      from: params.from || undefined,
      to: params.to || undefined,
      branch_id: params.branchId,
      hide_zero: !accountId && params.hideZero ? "true" : undefined,
      closing_mode: params.closingMode,
    },
    responseType: "blob",
  });

  const disposition = String(response.headers?.["content-disposition"] ?? "");
  const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? "general-ledger.csv";
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");

  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);

  return { rows: Number(response.headers?.["x-export-rows"] ?? 0) };
}

export async function getTrialBalance(params: TrialBalanceParams): Promise<TrialBalanceDto> {
  const { data } = await getApiClient().get<TrialBalanceDto>("/accounting/trial-balance", {
    params: {
      book_branch_id: params.bookId,
      from: params.from || undefined,
      to: params.to || undefined,
      branch_id: params.branchId,
      hide_zero: params.hideZero ? "true" : undefined,
      closing_mode: params.closingMode,
    },
  });

  return data;
}
