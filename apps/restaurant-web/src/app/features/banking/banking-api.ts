import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  useMemo,
} from "react";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

import {
  bankAccountLabel,
  listOf,
  pageOf,
} from "./banking.logic";

import type {
  AutoMatchResult,
  BankAccount,
  CashDeposit,
  ChequeAlert,
  ChequeAlertRun,
  ChequeBook,
  GatewayAccount,
  IssuedCheque,
  MatchCandidate,
  ReconciliationMatch,
  ReconciliationReport,
  StatementImport,
  StatementLine,
  UnmatchedItem,
} from "./banking-types";

/*
 * ==========================================
 * BANKING — PERMISSIONS + REQUESTS (W1 §1–§9)
 * ==========================================
 *
 * Queries live under ["banking", …]; every
 * write refreshes them, the POS deposit picker
 * and Accounting (writes post entries).
 */
export const BNK = {
  accountView: "bnk.bank_account.view",
  accountConfigure: "bnk.bank_account.configure",
  depositView: "bnk.deposit.view",
  depositCreate: "bnk.deposit.create",
  depositApprove: "bnk.deposit.approve",
  depositVoid: "bnk.deposit.void",
  depositVoidApprove: "bnk.deposit.void_approve",
  importView: "bnk.statement_import.view",
  importCreate: "bnk.statement_import.create",
  reconView: "bnk.reconciliation.view",
  reconCreate: "bnk.reconciliation.create",
  reconApprove: "bnk.reconciliation.approve",
  itemView: "bnk.unmatched_item.view",
  itemUpdate: "bnk.unmatched_item.update",
  itemApprove: "bnk.unmatched_item.approve",
  reportView: "bnk.reconciliation_report.view",
  reportExport: "bnk.reconciliation_report.export",
  reportApprove: "bnk.reconciliation_report.approve",
  reportReopen: "bnk.reconciliation_report.reopen",
} as const;

export const CHQ = {
  bookView: "chq.cheque-book.view",
  bookCreate: "chq.cheque-book.create",
  bookCancel: "chq.cheque-book.cancel",
  view: "chq.check.view",
  create: "chq.check.create",
  clear: "chq.check.clear",
  cancel: "chq.check.cancel",
  stop: "chq.check.stop-payment",
  bounce: "chq.check.bounce",
} as const;

type Params = Record<string, string | number | boolean | undefined>;

function useBankQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["banking", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useBankMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["banking"] }),
        client.invalidateQueries({ queryKey: ["pos", "cash-deposits"] }),
        client.invalidateQueries({ queryKey: ["accounting"] }),
      ]);
    },
  });
}

const get = menuGet;
const send = menuSend;

// ---------- §2 bank accounts ----------
export const useBankAccounts = (params: { is_active?: boolean; page?: number; limit?: number } = {}, enabled = true) =>
  useBankQuery(["accounts", params], async () => pageOf<BankAccount>(await get<unknown>("/banking/bank-accounts", { limit: 100, ...params }), params.page, params.limit ?? 100), enabled);

/*
 * Names for any bank_account_id a reply
 * carries (never the id itself).
 */
export function useBankAccountNames(enabled = true) {
  const query = useBankAccounts({}, enabled);
  const accounts = useMemo(() => query.data?.items ?? [], [query.data]);
  const byId = useMemo(() => new Map(accounts.map((row) => [row.id, row])), [accounts]);

  return { query, accounts, byId, nameOf: (id: string | null | undefined) => (id && byId.has(id) ? bankAccountLabel(byId.get(id)) : "—") };
}

export const useBankAccount = (id: string | undefined) => useBankQuery(["account", id], () => get<BankAccount>(`/banking/bank-accounts/${id}`), Boolean(id));

export const useReconciliationStatus = (id: string | undefined, enabled = true) =>
  useBankQuery(["account-status", id], () => get<Record<string, unknown>>(`/banking/bank-accounts/${id}/reconciliation-status`), Boolean(id) && enabled);

export const useSaveBankAccount = () =>
  useBankMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<BankAccount>("patch", `/banking/bank-accounts/${id}`, body) : send<BankAccount>("post", "/banking/bank-accounts", body)));

export const useDeactivateBankAccount = () =>
  useBankMutation(({ id, body }: { id: string; body: { confirm_pending_items?: number; reason?: string } }) => send<BankAccount>("post", `/banking/bank-accounts/${id}/actions/deactivate`, body));

export const useGateways = () => useBankQuery(["gateways"], async () => listOf<GatewayAccount>(await get<unknown>("/banking/gateway-accounts", { limit: 100 })));

export const useSaveGateway = () =>
  useBankMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<GatewayAccount>("patch", `/banking/gateway-accounts/${id}`, body) : send<GatewayAccount>("post", "/banking/gateway-accounts", body)));

// ---------- §3 cash deposits ----------
export const useDeposits = (params: Params) => useBankQuery(["deposits", params], async () => pageOf<CashDeposit>(await get<unknown>("/banking/cash-deposits", params), Number(params.page ?? 1), Number(params.limit ?? 50)));

export const useDeposit = (id: string | undefined) => useBankQuery(["deposit", id], () => get<CashDeposit>(`/banking/cash-deposits/${id}`), Boolean(id));

export const useCreateDeposit = () => useBankMutation(({ body, key }: { body: Record<string, unknown>; key: string }) => send<CashDeposit>("post", "/banking/cash-deposits", body, key));

export const useDepositAction = () =>
  useBankMutation(({ id, action, reason }: { id: string; action: "approve" | "void" | "void-approve" | "void-reject"; reason?: string }) =>
    send<CashDeposit>("post", `/banking/cash-deposits/${id}/actions/${action}`, reason ? { reason } : {}),
  );

// ---------- §4 statement imports ----------
export const useStatementImports = (params: Params) =>
  useBankQuery(["imports", params], async () => pageOf<StatementImport>(await get<unknown>("/banking/statement-imports", params), Number(params.page ?? 1), Number(params.limit ?? 50)));

export const useStatementImport = (id: string | undefined) => useBankQuery(["import", id], () => get<StatementImport>(`/banking/statement-imports/${id}`), Boolean(id));

/*
 * Lines reply { items, page, limit } — no total
 * (§4): a full page means there may be more.
 */
export const useStatementLines = (id: string | undefined, params: { match_status?: string; page: number; limit: number }) =>
  useBankQuery(["import-lines", id, params], async () => listOf<StatementLine>(await get<unknown>(`/banking/statement-imports/${id}/lines`, params)), Boolean(id));

export const useUploadStatement = () =>
  useBankMutation(async ({ file, bankAccountId, format }: { file: File; bankAccountId: string; format?: string }) => {
    const form = new FormData();

    form.append("file", file, file.name);
    form.append("bank_account_id", bankAccountId);
    if (format) form.append("file_format", format);

    const { data } = await getApiClient().post<StatementImport>("/banking/statement-imports", form, { headers: { "Content-Type": "multipart/form-data" } });

    return data;
  });

export const useVoidStatement = () => useBankMutation((id: string) => send<StatementImport>("post", `/banking/statement-imports/${id}/actions/void`));

export const useAutoMatch = () =>
  useBankMutation(({ id, body }: { id: string; body: Record<string, number> }) => send<AutoMatchResult>("post", `/banking/statement-imports/${id}/actions/auto-match`, body));

// ---------- §5 matches ----------
export const useMatches = (params: Params) =>
  useBankQuery(["matches", params], async () => pageOf<ReconciliationMatch>(await get<unknown>("/banking/reconciliation-matches", params), Number(params.page ?? 1), Number(params.limit ?? 50)));

export const useCandidates = (lineId: string | null) =>
  useBankQuery(["candidates", lineId], async () => listOf<MatchCandidate>(await get<unknown>(`/banking/reconciliation-matches/candidates/${lineId}`)), Boolean(lineId));

export const useManualMatch = () =>
  useBankMutation((body: { statement_line_id: string; journal_line_id: string }) => send<ReconciliationMatch>("post", "/banking/reconciliation-matches", body));

export const useMatchAction = () =>
  useBankMutation(({ id, action, reason }: { id: string; action: "confirm" | "unmatch"; reason?: string }) =>
    send<ReconciliationMatch>("post", `/banking/reconciliation-matches/${id}/actions/${action}`, action === "unmatch" ? { reason } : {}),
  );

// ---------- §6 unmatched items ----------
export const useUnmatchedItems = (params: Params) =>
  useBankQuery(["unmatched", params], async () => pageOf<UnmatchedItem>(await get<unknown>("/banking/unmatched-items", params), Number(params.page ?? 1), Number(params.limit ?? 50)));

export const useSaveItem = () =>
  useBankMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<UnmatchedItem>("patch", `/banking/unmatched-items/${id}`, body) : send<UnmatchedItem>("post", "/banking/unmatched-items", body)));

export const usePostItem = () => useBankMutation(({ id, key }: { id: string; key: string }) => send<UnmatchedItem>("post", `/banking/unmatched-items/${id}/actions/post-journal`, {}, key));

export const useApproveItem = () => useBankMutation((id: string) => send<UnmatchedItem>("post", `/banking/unmatched-items/${id}/actions/approve`));

// ---------- §7 reconciliation reports ----------
export const useReports = (params: Params) =>
  useBankQuery(["reports", params], async () => pageOf<ReconciliationReport>(await get<unknown>("/banking/reconciliation-reports", params), Number(params.page ?? 1), Number(params.limit ?? 50)));

export const useReport = (id: string | undefined) => useBankQuery(["report", id], () => get<ReconciliationReport>(`/banking/reconciliation-reports/${id}`), Boolean(id));

export const useCreateReport = () =>
  useBankMutation((body: { bank_account_id: string; period_start: string; period_end: string }) => send<ReconciliationReport>("post", "/banking/reconciliation-reports", body));

export const useReportAction = () =>
  useBankMutation(({ id, action, reason }: { id: string; action: "approve" | "reopen"; reason?: string }) =>
    send<ReconciliationReport>("post", `/banking/reconciliation-reports/${id}/actions/${action}`, action === "reopen" ? { reason } : {}),
  );

/*
 * CSV only (§7); a draft carries "DRAFT - NOT
 * APPROVED". Saved with the server's name.
 */
export async function exportReport(id: string, fallbackName: string): Promise<void> {
  const response = await getApiClient().get<Blob>(`/banking/reconciliation-reports/${id}/export`, { responseType: "blob", headers: { Accept: "text/csv" } });
  const disposition = String(response.headers?.["content-disposition"] ?? "");
  const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");

  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

// ---------- §8 cheque books ----------
export const useChequeBooks = (params: Params, enabled = true) =>
  useBankQuery(["books", params], async () => pageOf<ChequeBook>(await get<unknown>("/cheques/books", { limit: 100, ...params }), Number(params.page ?? 1), Number(params.limit ?? 100)), enabled);

export const useCreateChequeBook = () => useBankMutation(({ body, key }: { body: Record<string, unknown>; key: string }) => send<ChequeBook>("post", "/cheques/books", body, key));

export const useUpdateChequeBook = () =>
  useBankMutation(({ id, body }: { id: string; body: { name?: string | null; notes?: string | null } }) => send<ChequeBook>("patch", `/cheques/books/${id}`, body));

export const useCancelChequeBook = () => useBankMutation(({ id, reason }: { id: string; reason: string }) => send<ChequeBook>("post", `/cheques/books/${id}/actions/cancel`, { reason }));

// ---------- §9 issued cheques ----------
export const useIssuedCheques = (params: Params) =>
  useBankQuery(["cheques", params], async () => pageOf<IssuedCheque>(await get<unknown>("/cheques", params), Number(params.page ?? 1), Number(params.limit ?? 50)));

export const useIssuedCheque = (id: string | undefined) => useBankQuery(["cheque", id], () => get<IssuedCheque>(`/cheques/${id}`), Boolean(id));

export const useIssueCheque = () => useBankMutation(({ body, key }: { body: Record<string, unknown>; key: string }) => send<IssuedCheque>("post", "/cheques", body, key));

export const useChangeDueDate = () => useBankMutation(({ id, due }: { id: string; due: string }) => send<IssuedCheque>("patch", `/cheques/${id}/due-date`, { due_date: due }));

export const useIssuedChequeAction = () =>
  useBankMutation(({ id, action, body }: { id: string; action: "clear" | "cancel" | "stop-payment" | "bounce"; body: Record<string, unknown> }) => send<IssuedCheque>("post", `/cheques/${id}/actions/${action}`, body));

// ---------- Z2 §3 cheque alerts ----------
export const useChequeAlerts = (params: Params = {}, enabled = true) =>
  useBankQuery(["cheque-alerts", params], async () => pageOf<ChequeAlert>(await get<unknown>("/cheques/alerts", { limit: 50, ...params }), Number(params.page ?? 1), Number(params.limit ?? 50)), enabled);

export const useRunChequeAlerts = () => useBankMutation(() => send<ChequeAlertRun>("post", "/cheques/alerts/actions/run", {}));
