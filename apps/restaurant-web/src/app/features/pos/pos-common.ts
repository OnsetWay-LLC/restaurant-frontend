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
  useUsersList,
} from "../security/users/users.queries";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

import {
  listOf,
  pageOf,
} from "./pos-logic";

import type {
  AckSettings,
  BranchSettings,
  BusinessDay,
  CashSession,
  CashSessionDetail,
  CashMovement,
  Cheque,
  ChequeAction,
  ChequeDetail,
  ChequeGroup,
  CreditLimit,
  DiscountPolicy,
  Handover,
  Invoice,
  InvoiceSummary,
  KitchenRoute,
  LockedException,
  OperatingPeriod,
  PeriodReadiness,
  PluCode,
  PolicyRow,
  QuickNote,
  Refund,
  RemoteCode,
  Reprint,
  Settlement,
  Shift,
  ShiftDetail,
  ShiftReport,
  Station,
  Terminal,
  TipDistribution,
  TipSettings,
  TipsReport,
  Variance,
  WorkPolicy,
} from "./pos-types";

/*
 * ==========================================
 * POS — MANAGEMENT (POS parts 1–2 + gaps v1.0)
 * ==========================================
 *
 * The owner's and manager's side of the POS:
 * devices and PINs, settings, kitchen routing,
 * invoices, refunds, cheques, credit, shifts,
 * drawers, days and handovers, tips and risk.
 * Queries live under ["pos", …]; every write
 * refreshes them.
 */
export const POS = {
  terminalView: "pos.terminal.view",
  terminalManage: "pos.terminal.manage",
  pinManage: "pos.pin.manage",
  remoteIssue: "pos.remote-approval.issue",
  settingsManage: "pos.settings.manage",
  discountPolicy: "pos.discount.policy.manage",
  kitchenView: "pos.kitchen.view",
  kitchenManage: "pos.kitchen.manage",
  invoiceView: "pos.invoice.view",
  invoiceReprint: "pos.invoice.reprint",
  revenueClass: "pos.revenue-class.manage",
  chequeView: "pos.cheque.view",
  chequeManage: "pos.cheque.manage",
  creditLimit: "pos.credit-limit.manage",
  tipsView: "pos.tips.view",
  riskView: "pos.risk.view",
  shiftView: "ses.shift.view",
  policyManage: "ses.policy.manage",
  sessionView: "ses.session.view",
  movementApprove: "ses.cash-movement.approve",
  varianceApprove: "ses.variance.approve",
  reportView: "ses.report.view",
  dayUpdate: "ses.business-day.update",
  handoverView: "ses.handover.view",
  handoverCreate: "ses.handover.create",
  posAccess: "app.pos.access",
  wasteView: "pos.waste.view",
  quickNoteManage: "pos.quicknote.manage",
  pluManage: "pos.plu.manage",
  tipView: "hr.tip.view",
  tipManage: "hr.tip.manage",
  tipApprove: "hr.tip.approve",
  periodView: "ses.period.view",
  periodUpdate: "ses.period.update",
  periodApprove: "ses.period.approve",
  settlementView: "ses.settlement.view",
  settlementUpdate: "ses.settlement.update",
  depositView: "bnk.deposit.view",
} as const;

// ---------- plumbing ----------
export const posGet = menuGet;
export const posSend = menuSend;

function usePosQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["pos", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function usePosMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["pos"] });
    },
  });
}

// ---------- staff names ----------
/*
 * Staff to pick from, and a name for any user id
 * the POS replies carry (never the id itself).
 */
export function useStaff(search = "") {
  const query = useUsersList({ page: 1, limit: 100, search: search || undefined });
  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const names = useMemo(() => new Map(items.map((user) => [user.id, user.fullName || user.username])), [items]);

  return { query, items, nameOf: (id: string | null | undefined) => (id ? (names.get(id) ?? "—") : "—") };
}

// ---------- terminals, PINs, remote codes (§1) ----------
export const useTerminals = (params: { branch_id?: string; status?: string; page?: number; limit?: number }) =>
  usePosQuery(["terminals", params], async () => pageOf<Terminal>(await posGet<unknown>("/pos/terminals", params), params.page, params.limit));

export function useTerminalNames(branchId?: string) {
  const query = useTerminals({ branch_id: branchId || undefined, limit: 100 });
  const names = useMemo(() => new Map((query.data?.items ?? []).map((row) => [row.id, row.name])), [query.data]);

  return (id: string | null | undefined) => (id ? (names.get(id) ?? "—") : "—");
}

export const useCreateTerminal = () => usePosMutation((body: { branch_id: string; name: string }) => posSend<Terminal>("post", "/pos/terminals", body));

export const useRotateToken = () => usePosMutation((id: string) => posSend<Terminal>("post", `/pos/terminals/${id}/actions/rotate-token`));

export const useRevokeTerminal = () => usePosMutation(({ id, reason }: { id: string; reason: string }) => posSend<Terminal>("post", `/pos/terminals/${id}/actions/revoke`, { reason }));

export const useSetPin = () => usePosMutation(({ userId, pin }: { userId: string; pin: string }) => posSend<{ user_id: string; pin_changed_at: string }>("put", `/pos/users/${userId}/pin`, { pin }));

export const useClearPin = () => usePosMutation((userId: string) => posSend<void>("delete", `/pos/users/${userId}/pin`));

export const useIssueRemoteCode = () =>
  usePosMutation((body: { branch_id: string; permission: string; minutes?: number; note?: string }) => posSend<RemoteCode>("post", "/pos/approvals/remote-codes", body));

// ---------- settings (§2.2, §4.6, §5.4, addendum §7) ----------
export const useBranchSettings = (branchId: string, enabled = true) =>
  usePosQuery(["branch-settings", branchId], () => posGet<BranchSettings>(`/pos/branch-settings/${branchId}`), Boolean(branchId) && enabled);

export const useSaveBranchSettings = () =>
  usePosMutation(({ branchId, body }: { branchId: string; body: Record<string, unknown> }) => posSend<BranchSettings>("put", `/pos/branch-settings/${branchId}`, body));

export const useWorkPolicy = (branchId: string, enabled = true) =>
  usePosQuery(["work-policy", branchId], () => posGet<WorkPolicy>("/work-periods/policy", { branch_id: branchId }), Boolean(branchId) && enabled);

export const useSaveWorkPolicy = () => usePosMutation((body: Record<string, unknown>) => posSend<WorkPolicy>("put", "/work-periods/policy", body));

export const useDiscountPolicy = (branchId: string | null) =>
  usePosQuery(["discount-policy", branchId ?? "all"], async () => {
    const data = await posGet<Partial<DiscountPolicy>>("/pos/discount-policy", { branch_id: branchId ?? undefined });

    return { defaults: listOf<DiscountPolicy["defaults"][number]>(data?.defaults), note: data?.note ?? null, items: listOf<PolicyRow>(data?.items) };
  });

export const useSaveDiscountRow = () => usePosMutation((body: Record<string, unknown>) => posSend<PolicyRow>("put", "/pos/discount-policy", body));

// ---------- kitchen (§5.4) ----------
export const useKitchen = (branchId: string) =>
  usePosQuery(["kitchen", branchId], async () => {
    const data = await posGet<{ stations?: unknown; routes?: unknown }>("/pos/kitchen/stations", { branch_id: branchId });

    return { stations: listOf<Station>(data?.stations), routes: listOf<KitchenRoute>(data?.routes) };
  }, Boolean(branchId));

export const useSaveStation = () =>
  usePosMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? posSend<Station>("patch", `/pos/kitchen/stations/${id}`, body) : posSend<Station>("post", "/pos/kitchen/stations", body)));

export const useSaveRoute = () => usePosMutation((body: Record<string, unknown>) => posSend<KitchenRoute>("put", "/pos/kitchen/routes", body));

export const useDeleteRoute = () => usePosMutation((id: string) => posSend<{ id: string; deleted: boolean }>("delete", `/pos/kitchen/routes/${id}`));

// ---------- invoices and refunds (§6.2, §7) ----------
export const useInvoices = (params: { branch_id?: string; business_date?: string; limit?: number }) =>
  usePosQuery(["invoices", params], async () => listOf<InvoiceSummary>(await posGet<unknown>("/pos/invoices", params)));

export const useInvoice = (id: string | undefined) => usePosQuery(["invoice", id], () => posGet<Invoice>(`/pos/invoices/${id}`), Boolean(id));

export const useReprint = () => usePosMutation((id: string) => posSend<Reprint>("post", `/pos/invoices/${id}/reprints`, {}));

export const useOrderRefunds = (orderId: string | undefined) =>
  usePosQuery(["order-refunds", orderId], async () => {
    const data = await posGet<{ items?: unknown; refunded_total?: string }>(`/pos/orders/${orderId}/refunds`);

    return { items: listOf<Refund>(data), refunded_total: data?.refunded_total ?? "0" };
  }, Boolean(orderId));

export const useRefunds = (params: { branch_id?: string; business_date?: string; limit?: number }) =>
  usePosQuery(["refunds", params], async () => listOf<Refund>(await posGet<unknown>("/pos/refunds", params)));

export const useRefund = (id: string | undefined) => usePosQuery(["refund", id], () => posGet<Refund>(`/pos/refunds/${id}`), Boolean(id));

// ---------- revenue class (§6.2) ----------
export const useSetRevenueClass = () =>
  usePosMutation(({ itemId, revenueClass }: { itemId: string; revenueClass: "food" | "beverage" }) =>
    posSend<{ item_id: string; revenue_class: string }>("put", `/pos/revenue-classes/items/${itemId}`, { revenue_class: revenueClass }));

// ---------- cheques (§6.3, addendum §4) ----------
export const useCheques = (params: { branch_id?: string; status?: string; limit?: number }) =>
  usePosQuery(["cheques", params], async () => listOf<Cheque>(await posGet<unknown>("/pos/cheques", params)));

export const useDueCheques = (params: { branch_id?: string; days?: number; overdue?: boolean }, enabled = true) =>
  usePosQuery(["cheques-due", params], async () => listOf<Cheque>(await posGet<unknown>("/pos/cheques/due", { ...params, overdue: params.overdue ? true : undefined })), enabled);

export const useBouncedCheques = (branchId: string | undefined, enabled = true) =>
  usePosQuery(["cheques-bounced", branchId], async () => listOf<Cheque>(await posGet<unknown>("/pos/cheques/bounced", { branch_id: branchId })), enabled);

export const useChequeReport = (params: { group: ChequeGroup; branch_id?: string; from?: string; to?: string }, enabled = true) =>
  usePosQuery(["cheques-report", params], () => posGet<unknown>("/pos/cheques/reports", params), enabled);

export const useCheque = (id: string | undefined) => usePosQuery(["cheque", id], () => posGet<ChequeDetail>(`/pos/cheques/${id}`), Boolean(id));

export const useChequeAction = () =>
  usePosMutation(({ id, action, body }: { id: string; action: ChequeAction; body: Record<string, unknown> }) => posSend<ChequeDetail>("post", `/pos/cheques/${id}/actions/${action}`, body));

// ---------- credit limits (§6.4) ----------
/*
 * Customers are picked with the CRM picker
 * (features/crm/crm-ui.tsx, GET /customers?q=).
 */
export const useCreditLimit = (customerId: string) =>
  usePosQuery(["credit-limit", customerId], () => posGet<CreditLimit>(`/pos/credit-limits/${customerId}`), Boolean(customerId));

export const useSaveCreditLimit = () =>
  usePosMutation(({ customerId, body }: { customerId: string; body: { credit_limit: number; is_active: boolean } }) => posSend<CreditLimit>("put", `/pos/credit-limits/${customerId}`, body));

// ---------- shifts, drawers, days, handovers (§2) ----------
export const useShifts = (params: { branch_id?: string; status?: string; business_date?: string; page?: number; limit?: number }) =>
  usePosQuery(["shifts", params], async () => pageOf<Shift>(await posGet<unknown>("/work-periods", params), params.page, params.limit));

export const useShift = (id: string | undefined) =>
  usePosQuery(["shift", id], async () => {
    const data = await posGet<ShiftDetail>(`/work-periods/${id}`);

    return { ...data, cash_sessions: listOf<CashSession>(data?.cash_sessions) };
  }, Boolean(id));

export const useShiftReport = (id: string | undefined, kind: "x" | "z", enabled = true) =>
  usePosQuery(["shift-report", id, kind], () => posGet<ShiftReport>(`/work-periods/${id}/reports/${kind}`), Boolean(id) && enabled);

/*
 * The Z print page is HTML behind the Bearer
 * token (addendum §8): fetched, then shown in an
 * iframe.
 */
export const useZPrint = (id: string | undefined, enabled: boolean) =>
  usePosQuery(["shift-z-print", id], async () => {
    const { data } = await getApiClient().get<string>(`/work-periods/${id}/reports/z/print`, { responseType: "text", headers: { Accept: "text/html" } });

    return typeof data === "string" ? data : String(data ?? "");
  }, Boolean(id) && enabled);

export const useCashSessions = (params: { branch_id?: string; status?: string; shift_id?: string }) =>
  usePosQuery(["cash-sessions", params], async () => listOf<CashSession>(await posGet<unknown>("/work-periods/cash-sessions", params)));

export const useCashSession = (id: string | undefined) =>
  usePosQuery(["cash-session", id], async () => {
    const data = await posGet<CashSessionDetail>(`/work-periods/cash-sessions/${id}`);

    return { ...data, movements: listOf<CashMovement>(data?.movements) };
  }, Boolean(id));

/*
 * 404 = the drawer hasn't been counted yet:
 * that's "no variance", not an error.
 */
export const useVariance = (sessionId: string | undefined, enabled = true) =>
  usePosQuery(["variance", sessionId], async () => {
    try {
      return await posGet<Variance>(`/work-periods/cash-sessions/${sessionId}/variance`);
    } catch (error) {
      if ((error as { response?: { status?: number } })?.response?.status === 404) return null;

      throw error;
    }
  }, Boolean(sessionId) && enabled);

export const useApproveVariance = () =>
  usePosMutation(({ sessionId, note, key }: { sessionId: string; note: string; key: string }) =>
    posSend<Variance>("post", `/work-periods/cash-sessions/${sessionId}/variance/actions/approve`, { resolution_note: note }, key));

export const useApproveMovement = () => usePosMutation((id: string) => posSend<CashMovement>("post", `/work-periods/cash-movements/${id}/actions/approve`));

export const useRejectMovement = () => usePosMutation(({ id, reason }: { id: string; reason: string }) => posSend<CashMovement>("post", `/work-periods/cash-movements/${id}/actions/reject`, { reason }));

export const useBusinessDays = (params: { branch_id?: string; from?: string; to?: string }) =>
  usePosQuery(["business-days", params], async () => listOf<BusinessDay>(await posGet<unknown>("/work-periods/business-days", params)));

export const useCloseDay = () =>
  usePosMutation(({ body, key }: { body: { branch_id: string; business_date: string }; key: string }) => posSend<BusinessDay>("post", "/work-periods/business-days/actions/close", body, key));

export const useHandovers = (params: { branch_id?: string; status?: string; page?: number; limit?: number }) =>
  usePosQuery(["handovers", params], async () => pageOf<Handover>(await posGet<unknown>("/work-periods/cash-handovers", params), params.page, params.limit));

export const useCreateHandover = () =>
  usePosMutation(({ body, key }: { body: Record<string, unknown>; key: string }) => posSend<Handover>("post", "/work-periods/cash-handovers", body, key));

export const useLinkDeposit = () =>
  usePosMutation(({ id, depositId }: { id: string; depositId: string }) => posSend<Handover>("post", `/work-periods/cash-handovers/${id}/actions/link-deposit`, { bank_deposit_id: depositId }));

// ---------- tips and risk (§8, addendum §6–7) ----------
export const useTips = (params: { branch_id: string; date_from?: string; date_to?: string; user_id?: string }) =>
  usePosQuery(["tips", params], async () => {
    const data = await posGet<TipsReport>("/pos/tips", params);

    return { ...data, items: listOf<TipsReport["items"][number]>(data).map((row) => ({ ...row, by_method: listOf<TipsReport["items"][number]["by_method"][number]>(row.by_method) })) };
  }, Boolean(params.branch_id));

export const useTipsPool = (params: { branch_id: string; date_from?: string; date_to?: string }, enabled = true) =>
  usePosQuery(["tips-pool", params], () => posGet<unknown>("/pos/tips/pool", params), Boolean(params.branch_id) && enabled);

export const useRisk = (userId: string, branchId: string) =>
  usePosQuery(["risk", userId, branchId], () => posGet<unknown>(`/pos/employees/${userId}/risk`, { branch_id: branchId }), Boolean(userId && branchId));

// ---------- my PIN (§1.2) ----------
export const useSetMyPin = () => usePosMutation((body: { pin: string; password: string }) => posSend<{ user_id: string; pin_changed_at: string }>("put", "/pos/auth/pin", body));

// ---------- W2: waste, kitchen acks, quick notes, PLU ----------
export const useWasteLog = (params: { branch_id: string; from?: string; to?: string }) =>
  usePosQuery(["waste-log", params], () => posGet<unknown>("/pos/waste-log", params), Boolean(params.branch_id));

export const useAckSettings = (branchId: string, enabled = true) =>
  usePosQuery(["ack-settings", branchId], () => posGet<AckSettings>(`/pos/kitchen/ack-settings/${branchId}`), Boolean(branchId) && enabled);

export const useSaveAckSettings = () =>
  usePosMutation(({ branchId, seconds }: { branchId: string; seconds: number }) => posSend<AckSettings>("put", `/pos/kitchen/ack-settings/${branchId}`, { ack_escalate_seconds: seconds }));

export const useQuickNotes = (branchId: string) =>
  usePosQuery(["quick-notes", branchId], async () => listOf<QuickNote>(await posGet<unknown>("/pos/quick-notes", { branch_id: branchId, include_inactive: true })), Boolean(branchId));

export const useSaveQuickNote = () =>
  usePosMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? posSend<QuickNote>("patch", `/pos/quick-notes/${id}`, body) : posSend<QuickNote>("post", "/pos/quick-notes", body)));

export const useDeleteQuickNote = () => usePosMutation((id: string) => posSend<void>("delete", `/pos/quick-notes/${id}`));

export const usePluCodes = (branchId: string) =>
  usePosQuery(["plu-codes", branchId], async () => listOf<PluCode>(await posGet<unknown>("/pos/plu-codes", { branch_id: branchId })), Boolean(branchId));

export const useSavePluCode = () => usePosMutation((body: { branch_id: string; item_id: string; code: string }) => posSend<PluCode>("put", "/pos/plu-codes", body));

export const useDeletePluCode = () => usePosMutation((id: string) => posSend<void>("delete", `/pos/plu-codes/${id}`));

// ---------- W3 §5: tip and service charge distribution ----------
export const useTipSettings = (branchId: string, enabled = true) =>
  usePosQuery(["tip-settings", branchId], async () => {
    /*
     * No settings saved for the branch yet: 404
     * reads as "none", not as an error.
     */
    try {
      return await posGet<TipSettings | null>("/hr/tip-distribution-settings", { branch_id: branchId });
    } catch (error) {
      if ((error as { response?: { status?: number } })?.response?.status === 404) return null;

      throw error;
    }
  }, Boolean(branchId) && enabled);

export const useSaveTipSettings = () => usePosMutation((body: Record<string, unknown>) => posSend<TipSettings>("put", "/hr/tip-distribution-settings", body));

export const useTipDistributions = (params: { branch_id?: string; status?: string; page?: number; limit?: number }) =>
  usePosQuery(["tip-distributions", params], async () => pageOf<TipDistribution>(await posGet<unknown>("/hr/tip-distributions", params), params.page, params.limit));

export const useTipDistribution = (id: string | undefined) => usePosQuery(["tip-distribution", id], () => posGet<TipDistribution>(`/hr/tip-distributions/${id}`), Boolean(id));

/*
 * A preview writes nothing, so nothing is
 * refreshed.
 */
export const usePreviewTipDistribution = () => useMutation({ mutationFn: (body: Record<string, unknown>) => posSend<TipDistribution>("post", "/hr/tip-distributions/preview", body) });

export const useCreateTipDistribution = () => usePosMutation((body: Record<string, unknown>) => posSend<TipDistribution>("post", "/hr/tip-distributions", body));

export const useTipDistributionAction = () =>
  usePosMutation(({ id, action }: { id: string; action: "recalculate" | "cancel" | "approve" }) => posSend<TipDistribution>("post", `/hr/tip-distributions/${id}/actions/${action}`, {}));

// ---------- W3 §7: operating periods ----------
export const usePeriods = (params: { branch_id?: string; status?: string; period_type?: string; page?: number; limit?: number }) =>
  usePosQuery(["periods", params], async () => {
    // the list takes filters only (page/limit → 400): page it here
    const { page = 1, limit = 50, ...filters } = params;
    const all = pageOf<OperatingPeriod>(await posGet<unknown>("/work-periods/periods", filters)).items;

    return { items: all.slice((page - 1) * limit, page * limit), total: all.length, page, limit };
  });

export const usePeriod = (id: string | undefined) => usePosQuery(["period", id], () => posGet<OperatingPeriod>(`/work-periods/periods/${id}`), Boolean(id));

export const usePeriodReadiness = (id: string | undefined, enabled = true) =>
  usePosQuery(["period-readiness", id], () => posGet<PeriodReadiness>(`/work-periods/periods/${id}/readiness`), Boolean(id) && enabled);

export const useCreatePeriod = () => usePosMutation((body: Record<string, unknown>) => posSend<OperatingPeriod>("post", "/work-periods/periods", body));

export const useClosePeriod = () =>
  usePosMutation(({ id, key }: { id: string; key: string }) => posSend<OperatingPeriod>("post", `/work-periods/periods/${id}/actions/close`, {}, key));

export const useReopenPeriod = () =>
  usePosMutation(({ id, reason, key }: { id: string; reason: string; key: string }) =>
    posSend<OperatingPeriod & { warnings?: unknown }>("post", `/work-periods/periods/${id}/actions/reopen`, { reason }, key));

export const useLockedExceptions = (params: { branch_id?: string }, enabled = true) =>
  usePosQuery(["locked-exceptions", params], async () => listOf<LockedException>(await posGet<unknown>("/work-periods/locked-exceptions", params)), enabled);

export const useResolveException = () =>
  usePosMutation(({ id, note }: { id: string; note?: string }) => posSend<LockedException>("post", `/work-periods/locked-exceptions/${id}/actions/resolve`, note ? { resolution_note: note } : {}));

// ---------- W3 §8: electronic settlements ----------
export const useSettlements = (params: { branch_id?: string; status?: string; payment_method?: string; page?: number; limit?: number }) =>
  usePosQuery(["settlements", params], async () => pageOf<Settlement>(await posGet<unknown>("/work-periods/settlements", params), params.page, params.limit));

export const useSettlement = (id: string | undefined) =>
  usePosQuery(["settlement", id], async () => {
    const data = await posGet<Settlement>(`/work-periods/settlements/${id}`);

    return { ...data, matches: listOf<NonNullable<Settlement["matches"]>[number]>(data?.matches), unmatched_payments: listOf<NonNullable<Settlement["unmatched_payments"]>[number]>(data?.unmatched_payments) };
  }, Boolean(id));

export const useCreateSettlement = () =>
  usePosMutation(({ body, key }: { body: Record<string, unknown>; key: string }) => posSend<Settlement>("post", "/work-periods/settlements", body, key));

export const useSetSettled = () =>
  usePosMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => posSend<Settlement>("post", `/work-periods/settlements/${id}/actions/set-settled`, body));

export const useMatchPayment = () =>
  usePosMutation(({ id, body }: { id: string; body: { pos_payment_id: string; bank_reference: string } }) => posSend<Settlement>("post", `/work-periods/settlements/${id}/actions/match`, body));

// ---------- W1 §3: bank cash deposits (the handover's picker only) ----------
export const useCashDeposits = (params: { from?: string; to?: string }, enabled = true) =>
  usePosQuery(["cash-deposits", params], () => posGet<unknown>("/banking/cash-deposits", { ...params, limit: 100 }), enabled);
