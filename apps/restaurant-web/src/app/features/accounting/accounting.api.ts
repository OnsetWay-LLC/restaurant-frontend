import {
  getApiClient,
} from "@onsetway/api-client";

import {
  flattenAccounts,
  mapAccount,
  mapAccountingSettings,
  mapChartStatus,
  mapEntry,
  mapLedger,
  mapMapping,
  mapPeriod,
  mapPeriodYear,
} from "./accounting-logic";

import type {
  Account,
  AccountDto,
  AccountingSettings,
  AccountingSettingsDto,
  AccountListParams,
  ChartStatus,
  ChartStatusDto,
  CreateAccountRequestDto,
  EntryListParams,
  JournalEntry,
  JournalEntryDto,
  Ledger,
  LedgerDto,
  LedgerParams,
  Mapping,
  MappingDto,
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
 * ACCOUNTING API
 * ==========================================
 *
 * Accounting — Core v1.0:
 *   GET    /accounting/accounts/status                acc.chart-of-accounts.view       §3.2
 *   POST   /accounting/accounts/initialize            acc.chart-of-accounts.configure  §3.3
 *   GET    /accounting/accounts[?tree|filters]        acc.chart-of-accounts.view       §3.4
 *   GET    /accounting/accounts/next-code             acc.chart-of-accounts.configure  §3.5
 *   POST   /accounting/accounts                       acc.chart-of-accounts.configure  §3.5
 *   PATCH  /accounting/accounts/:id                   acc.chart-of-accounts.configure  §3.6
 *   GET    /accounting/account-mappings               acc.account-mapping.configure    §4
 *   PUT    /accounting/account-mappings/:key          acc.account-mapping.configure    §4
 *   DELETE /accounting/account-mappings/:key?branch_id acc.account-mapping.configure   §4
 *   GET    /accounting/settings                       acc.period.view                  §5
 *   PUT    /accounting/settings                       acc.settings.configure           §5
 *   GET    /accounting/periods?fiscal_year            acc.period.view                  §6.2
 *   POST   /accounting/periods/:id/actions/close      acc.period.update                §6.3
 *   POST   /accounting/periods/:id/actions/reopen     acc.period.approve               §6.4
 *   GET    /accounting/journal-entries                acc.journal-entry.view           §7.3
 *   GET    /accounting/journal-entries/:id            acc.journal-entry.view           §7.3
 *   POST   /accounting/journal-entries                acc.journal-entry.create         §7.4
 *   PATCH  /accounting/journal-entries/:id            acc.journal-entry.create         §7.5
 *   DELETE /accounting/journal-entries/:id            acc.journal-entry.create         §7.6
 *   POST   …/:id/actions/submit                       acc.journal-entry.create         §7.7
 *   POST   …/:id/actions/approve | reject             acc.journal-entry.approve        §7.7
 *   POST   …/:id/actions/reverse                      acc.journal-entry.void           §7.7
 *
 * Accounting — Reports v1.1:
 *   GET    /accounting/general-ledger/:accountId      acc.general-ledger.view          §3
 *   GET    /accounting/trial-balance                  acc.trial-balance.view           §4
 *
 * Not used: GET /accounting/accounts/:id (the
 * tree already carries every account).
 */
const bool = (value: boolean | undefined) => (value === undefined ? undefined : String(value));

export async function getChartStatus(): Promise<ChartStatus> {
  const { data } = await getApiClient().get<ChartStatusDto>("/accounting/accounts/status");

  return mapChartStatus(data);
}

export async function initializeChart(mode: "template" | "empty"): Promise<ChartStatus> {
  const { data } = await getApiClient().post<ChartStatusDto>("/accounting/accounts/initialize", { mode });

  return mapChartStatus(data);
}

/*
 * The whole tree (no filters with tree=true,
 * §3.4), flattened in code order.
 */
export async function getAccountTree(): Promise<Account[]> {
  const { data } = await getApiClient().get<AccountDto[]>("/accounting/accounts", {
    params: { tree: "true" },
  });

  return flattenAccounts(data);
}

export async function listAccounts(params: AccountListParams = {}): Promise<Account[]> {
  const { data } = await getApiClient().get<AccountDto[]>("/accounting/accounts", {
    params: {
      search: params.search?.trim() || undefined,
      account_type: params.type,
      is_active: bool(params.isActive),
      is_postable: bool(params.isPostable),
    },
  });

  return data.map(mapAccount);
}

export async function getNextCode(parentId: string): Promise<string> {
  const { data } = await getApiClient().get<{ code: string }>("/accounting/accounts/next-code", {
    params: { parent_account_id: parentId },
  });

  return data.code;
}

export async function createAccount(body: CreateAccountRequestDto): Promise<Account> {
  const { data } = await getApiClient().post<AccountDto>("/accounting/accounts", body);

  return mapAccount(data);
}

export async function updateAccount(accountId: string, body: UpdateAccountRequestDto): Promise<Account> {
  const { data } = await getApiClient().patch<AccountDto>(`/accounting/accounts/${accountId}`, body);

  return mapAccount(data);
}

export async function listMappings(): Promise<Mapping[]> {
  const { data } = await getApiClient().get<MappingDto[]>("/accounting/account-mappings");

  return data.map(mapMapping);
}

export async function saveMapping(
  key: string,
  accountId: string,
  branchId?: string,
): Promise<Mapping> {
  const { data } = await getApiClient().put<MappingDto>(`/accounting/account-mappings/${key}`, {
    account_id: accountId,
    ...(branchId ? { branch_id: branchId } : {}),
  });

  return mapMapping(data);
}

export async function removeBranchMapping(key: string, branchId: string): Promise<Mapping> {
  const { data } = await getApiClient().delete<MappingDto>(`/accounting/account-mappings/${key}`, {
    params: { branch_id: branchId },
  });

  return mapMapping(data);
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
      page: params.page,
      limit: params.limit,
    },
  });

  return mapLedger(data);
}

export async function getTrialBalance(params: TrialBalanceParams): Promise<TrialBalanceDto> {
  const { data } = await getApiClient().get<TrialBalanceDto>("/accounting/trial-balance", {
    params: {
      from: params.from || undefined,
      to: params.to || undefined,
      branch_id: params.branchId,
      hide_zero: params.hideZero ? "true" : undefined,
    },
  });

  return data;
}
