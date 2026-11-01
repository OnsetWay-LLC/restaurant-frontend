import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * YEAR CLOSE (Accounting v4.0 §15.2)
 * ==========================================
 *
 * One book at a time, request → approval:
 *
 *   GET  fiscal-years/:year/close-checklist?book_branch_id   period.view
 *   POST fiscal-years/:year/close-requests {book_branch_id, note?}  period.update
 *   GET  fiscal-year-closes?book_branch_id&fiscal_year&status       period.view
 *   GET  fiscal-year-closes/:id   (+ snapshot, events)              period.view
 *   POST fiscal-year-closes/:id/actions/approve        (posts the closing entry)  period.approve
 *   POST …/reject {reason}                                          period.approve
 *   POST …/cancel                                                   period.update
 *   POST …/request-reopen {reason}                                  period.update
 *   POST …/approve-reopen   (reverses the closing entry)            period.approve
 *   POST …/reject-reopen {reason}                                   period.approve
 *   GET  opening-balances?fiscal_year&book_branch_id                period.view
 *
 * requested → closed · requested → rejected |
 * cancelled · closed → reopen_requested →
 * reopened (or back to closed) · reopened →
 * requested (a new round, generation + 1).
 * Whoever asked can't approve unless
 * self-approval is on (SELF_APPROVAL_NOT_ALLOWED).
 */
export type CloseStatus = "requested" | "closed" | "rejected" | "cancelled" | "reopen_requested" | "reopened";

export type CheckSeverity = "blocking" | "warning" | "info";

export interface CloseChecklist {
  fiscal_year: number;
  book_branch_id: string;
  can_close: boolean;
  items: { code: string; severity: CheckSeverity; passed: boolean; message: string; details?: unknown }[];
}

export interface FiscalYearClose {
  id: string;
  book_branch_id: string;
  fiscal_year: number;
  status: CloseStatus;
  generation: number;
  requested_by: string | null;
  requested_at: string | null;
  request_note: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejected_by: string | null;
  rejected_at: string | null;
  reject_reason: string | null;
  closing_entry_id: string | null;
  net_result: string | null;
  accounts_closed: number | null;
  snapshot_hash: string | null;
  reopen_requested_by: string | null;
  reopen_requested_at: string | null;
  reopen_reason: string | null;
  reopen_approved_by: string | null;
  reopen_approved_at: string | null;
  reopen_reversal_entry_id: string | null;
  created_at: string;
  events?: { id: string; event_type: string; actor_id: string | null; actor_name?: string | null; occurred_at: string; note: string | null }[];
}

export interface OpeningBalances {
  fiscal_year: number;
  opening_for_fiscal_year: number;
  as_of: string;
  year_closed: boolean;
  snapshot_hash: string | null;
  total_debit: string;
  total_credit: string;
  lines: { account_id: string; code: string; name: string; debit_amount: string; credit_amount: string }[];
}

export type CloseAction = "approve" | "reject" | "cancel" | "request-reopen" | "approve-reopen" | "reject-reopen";

/*
 * Which buttons a close shows (§15.2).
 */
export function closeActions(
  close: Pick<FiscalYearClose, "status" | "requested_by" | "reopen_requested_by">,
  who: { me: string | null; canUpdate: boolean; canApprove: boolean; allowSelfApproval: boolean },
) {
  const self = (by: string | null) => Boolean(who.me && by === who.me) && !who.allowSelfApproval;

  return {
    approve: close.status === "requested" && who.canApprove,
    approveBlocked: close.status === "requested" && who.canApprove && self(close.requested_by),
    reject: close.status === "requested" && who.canApprove,
    cancel: close.status === "requested" && who.canUpdate,
    requestReopen: close.status === "closed" && who.canUpdate,
    approveReopen: close.status === "reopen_requested" && who.canApprove,
    approveReopenBlocked: close.status === "reopen_requested" && who.canApprove && self(close.reopen_requested_by),
    rejectReopen: close.status === "reopen_requested" && who.canApprove,
  };
}

/*
 * The round that's still "live" (a new
 * request is possible only when there's none,
 * or the last was rejected / cancelled /
 * reopened).
 */
export function liveClose(closes: readonly FiscalYearClose[]): FiscalYearClose | null {
  const latest = [...closes].sort((a, b) => b.generation - a.generation || b.created_at.localeCompare(a.created_at))[0];

  return latest && ["requested", "closed", "reopen_requested"].includes(latest.status) ? latest : null;
}

export function needsReason(action: CloseAction): boolean {
  return action === "reject" || action === "request-reopen" || action === "reject-reopen";
}

const keys = {
  checklist: (year: number, bookId: string) => ["accounting", "year-close", "checklist", year, bookId] as const,
  closes: (year: number, bookId: string) => ["accounting", "year-close", "list", year, bookId] as const,
  close: (id: string) => ["accounting", "year-close", "detail", id] as const,
  opening: (year: number, bookId: string) => ["accounting", "year-close", "opening", year, bookId] as const,
};

export function useCloseChecklist(year: number, bookId: string | null) {
  return useQuery({
    queryKey: keys.checklist(year, bookId ?? ""),
    queryFn: async () => (await getApiClient().get<CloseChecklist>(`/accounting/fiscal-years/${year}/close-checklist`, { params: { book_branch_id: bookId } })).data,
    enabled: Boolean(bookId),
    retry: false,
  });
}

export function useYearCloses(year: number, bookId: string | null) {
  return useQuery({
    queryKey: keys.closes(year, bookId ?? ""),
    queryFn: async () => (await getApiClient().get<{ items: FiscalYearClose[] } | FiscalYearClose[]>("/accounting/fiscal-year-closes", { params: { book_branch_id: bookId, fiscal_year: year } })).data,
    select: (data) => (Array.isArray(data) ? data : data.items),
    enabled: Boolean(bookId),
  });
}

export function useYearClose(id: string | null) {
  return useQuery({
    queryKey: keys.close(id ?? ""),
    queryFn: async () => (await getApiClient().get<FiscalYearClose>(`/accounting/fiscal-year-closes/${id}`)).data,
    enabled: Boolean(id),
  });
}

export function useOpeningBalances(year: number, bookId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.opening(year, bookId ?? ""),
    queryFn: async () => (await getApiClient().get<OpeningBalances>("/accounting/opening-balances", { params: { fiscal_year: year, book_branch_id: bookId } })).data,
    enabled: enabled && Boolean(bookId),
    retry: false,
  });
}

export function useRequestClose() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ year, bookId, note }: { year: number; bookId: string; note?: string }) =>
      (await getApiClient().post<FiscalYearClose>(`/accounting/fiscal-years/${year}/close-requests`, { book_branch_id: bookId, ...(note ? { note } : {}) })).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ["accounting"] }),
  });
}

export function useCloseAction() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, action, reason }: { id: string; action: CloseAction; reason?: string }) =>
      (await getApiClient().post<FiscalYearClose>(`/accounting/fiscal-year-closes/${id}/actions/${action}`, needsReason(action) ? { reason } : undefined)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ["accounting"] }),
  });
}
