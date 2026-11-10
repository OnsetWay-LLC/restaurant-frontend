import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  downloadFile,
} from "../../lib/file-download";

import {
  createIdempotencyKey,
} from "../../lib/idempotency";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

import {
  listOf,
  pageOf,
} from "../pos/pos-logic";

import {
  batchFileName,
  readDefinition,
  type PromoStatus,
  type PromoType,
} from "./promotions.logic";

/*
 * ==========================================
 * PROMOTIONS — SHARED (PRM v1.0)
 * ==========================================
 *
 * Queries live under ["promotions", …]; every
 * write refreshes them. Writes are head office
 * only (§10); viewing, simulation, reports and
 * exception requests work per branch.
 */
export const PRM = {
  view: "promotion.view",
  create: "promotion.create",
  update: "promotion.update",
  submit: "promotion.submit",
  approve: "promotion.approve",
  approveFinance: "promotion.approve.finance",
  publish: "promotion.publish",
  rollback: "promotion.rollback",
  stacking: "promotion.stacking.manage",
  settings: "promotion.settings.manage",
  overrideMargin: "promotion.override_margin",
  margin: "promotion.margin.manage",
  simulate: "promotion.simulate",
  evaluate: "promotion.evaluate",
  exceptionRequest: "promotion.exception.request",
  reportView: "promotion.report.view",
  auditView: "promotion.audit.view",
  varianceReview: "promotion.variance.review",
  costReport: "report.promotion_cost.view",
  couponView: "coupon.view",
  couponManage: "coupon.manage",
  couponGenerate: "coupon.generate",
  couponValidate: "coupon.validate",
} as const;

// ---------- shapes ----------
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface Promotion {
  id: string;
  code: string;
  version_no?: number;
  name_ar: string;
  name_en: string | null;
  description?: string | null;
  promo_type: PromoType;
  status: PromoStatus;
  valid_from: string | null;
  valid_to: string | null;
  priority?: number;
  exclusivity?: string;
  apply_on?: "item" | "order";
  requires_coupon?: boolean;
  requires_finance_approval?: boolean;
  params?: Record<string, unknown> | null;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at?: string;
  updated_at?: string;
  published_at?: string | null;
  paused_reason?: string | null;
  rejection_reason?: string | null;
  budget_amount?: string | null;
  budget_used?: string | null;
  redemptions_count?: number | null;
}

export interface Version {
  id: string;
  version_no: number;
  status: PromoStatus;
  created_at?: string;
  created_by_name?: string | null;
  published_at?: string | null;
}

export interface Coupon {
  id: string;
  code: string;
  promotion_code: string;
  promotion_name?: string | null;
  promotion_name_ar?: string | null;
  promotion_name_en?: string | null;
  coupon_kind: string;
  status: string;
  max_redemptions: number | null;
  max_per_customer: number | null;
  redeemed_count?: number;
  redemptions_count?: number;
  used_count?: number;
  customer_id?: string | null;
  customer_name?: string | null;
  batch_id?: string | null;
  batch_name?: string | null;
  valid_from: string | null;
  valid_to: string | null;
  disabled_reason?: string | null;
  created_at?: string;
  redemptions?: CouponRedemption[];
}

export interface CouponRedemption {
  id: string;
  order_id?: string | null;
  order_no?: string | number | null;
  customer_name?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
  discount_amount?: string | null;
  redeemed_at?: string;
  created_at?: string;
}

export interface CouponBatch {
  id: string;
  name: string;
  promotion_code: string;
  promotion_name?: string | null;
  count: number;
  coupon_kind: string;
  prefix?: string | null;
  code_length?: number;
  valid_from?: string | null;
  valid_to?: string | null;
  redeemed_count?: number;
  created_at?: string;
  created_by_name?: string | null;
}

export interface ExceptionRequest {
  id: string;
  branch_id: string;
  branch_name?: string | null;
  promotion_id: string | null;
  promotion_name?: string | null;
  promotion_name_ar?: string | null;
  promotion_name_en?: string | null;
  request_type: string;
  requested_value_json: unknown;
  reason: string;
  status: string;
  requested_by_name?: string | null;
  decided_by_name?: string | null;
  decision_comment?: string | null;
  comment?: string | null;
  rejection_reason?: string | null;
  created_at?: string;
  decided_at?: string | null;
}

export interface Application {
  id: string;
  promotion_id?: string | null;
  promotion_name?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
  order_id: string | null;
  order_no?: string | number | null;
  customer_name?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
  channel?: string | null;
  status: string;
  discount_amount?: string | null;
  free_item_value?: string | null;
  coupon_code?: string | null;
  version_no?: number | null;
  created_at?: string;
  committed_at?: string | null;
}

export interface AuditRow {
  id: string;
  action: string;
  actor_name?: string | null;
  user_name?: string | null;
  note?: string | null;
  reason?: string | null;
  from_status?: string | null;
  to_status?: string | null;
  created_at: string;
}

export interface Variance {
  id: string;
  order_id?: string | null;
  order_no?: string | number | null;
  branch_id?: string | null;
  branch_name?: string | null;
  promotion_name?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
  offline_amount?: string | null;
  server_amount?: string | null;
  variance_amount?: string | null;
  review_status: string;
  review_note?: string | null;
  created_at?: string;
}

export interface Alert {
  id: string;
  alert_type?: string;
  type?: string;
  promotion_id?: string | null;
  promotion_name?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
  message?: string | null;
  message_ar?: string | null;
  percent_used?: number | string | null;
  acknowledged_at?: string | null;
  created_at?: string;
}

export interface Simulation {
  id: string;
  status: string;
  window_from?: string;
  window_to?: string;
  created_at?: string;
  [key: string]: unknown;
}

// ---------- plumbing ----------
const p = (id: string) => `/promotions/${id}`;

export function usePrmQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true, refetchInterval?: number | false) {
  return useQuery({ queryKey: ["promotions", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData, refetchInterval });
}

function usePrmMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["promotions"] });
    },
  });
}

// ---------- promotions (§2) ----------
export interface PromotionFilters {
  status?: string;
  type?: string;
  branch_id?: string;
  q?: string;
  current_only?: boolean;
  page?: number;
  limit?: number;
}

export const usePromotions = (params: PromotionFilters, enabled = true) =>
  usePrmQuery(["list", params], async () => pageOf<Promotion>(await menuGet<unknown>("/promotions", { ...params }), params.page, params.limit), enabled);

export const usePromotion = (id: string | undefined) => usePrmQuery(["one", id], () => menuGet<Promotion>(p(id ?? "")), Boolean(id));

export const useDefinition = (id: string | undefined, enabled = true) =>
  usePrmQuery(["definition", id], async () => readDefinition(await menuGet<unknown>(`${p(id ?? "")}/definition`)), Boolean(id) && enabled);

export const useApprovals = (id: string, enabled = true) => usePrmQuery(["approvals", id], () => menuGet<unknown>(`${p(id)}/approvals`), enabled);

export const useVersions = (id: string, enabled = true) => usePrmQuery(["versions", id], async () => listOf<Version>(await menuGet<unknown>(`${p(id)}/versions`)), enabled);

export const useCreatePromotion = () => usePrmMutation((body: Record<string, unknown>) => menuSend<Promotion>("post", "/promotions", body));

export const usePatchPromotion = () => usePrmMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => menuSend<Promotion>("patch", p(id), body));

export const useDeletePromotion = () => usePrmMutation((id: string) => menuSend<void>("delete", p(id)));

/*
 * Rules, then the PUTs that replace each part
 * (§2). One function so the wizard saves in order.
 */
export async function addRule(id: string, body: Record<string, unknown>) {
  return menuSend<{ id: string }>("post", `${p(id)}/rules`, body);
}

export async function putPart(id: string, part: string, body: Record<string, unknown>) {
  return menuSend<unknown>("put", `${p(id)}/${part}`, body);
}

export const useLifecycle = () =>
  usePrmMutation(({ id, action, body }: { id: string; action: "submit" | "approve" | "approve-finance" | "reject" | "publish" | "pause" | "resume" | "archive"; body?: Record<string, unknown> }) =>
    menuSend<Promotion>("post", `${p(id)}/${action}`, body ?? {}));

export const useNewVersion = () => usePrmMutation((id: string) => menuSend<Promotion>("post", `${p(id)}/versions`));

export const useRollback = () => usePrmMutation(({ id, versionId, reason }: { id: string; versionId: string; reason: string }) => menuSend<Promotion>("post", `${p(id)}/versions/${versionId}/rollback`, { reason }));

export const useInvalidatePromotions = () => {
  const client = useQueryClient();

  return () => client.invalidateQueries({ queryKey: ["promotions"] });
};

// ---------- simulation & margin (§5) ----------
export const useMarginSimulation = () => useMutation({ mutationFn: ({ id, branchIds }: { id: string; branchIds: string[] }) => menuSend<unknown>("post", `${p(id)}/margin-simulation`, branchIds.length ? { branch_ids: branchIds } : {}) });

export const useStartSimulation = () => usePrmMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => menuSend<Simulation>("post", `${p(id)}/simulations`, body));

export const useSimulations = (id: string, enabled = true, poll = false) =>
  usePrmQuery(["simulations", id], async () => listOf<Simulation>(await menuGet<unknown>(`${p(id)}/simulations`)), enabled, poll ? 4000 : false);

/*
 * POST /promotions/preview — a promotion (even
 * a draft) on a sample basket.
 */
export const usePreview = () => useMutation({ mutationFn: (body: Record<string, unknown>) => menuSend<unknown>("post", "/promotions/preview", body) });

// ---------- coupons (§4) ----------
export interface CouponFilters {
  promotion_code?: string;
  status?: string;
  batch_id?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export const useCoupons = (params: CouponFilters, enabled = true) =>
  usePrmQuery(["coupons", params], async () => pageOf<Coupon>(await menuGet<unknown>("/coupons", { ...params }), params.page, params.limit), enabled);

export const useCoupon = (id: string | null) => usePrmQuery(["coupon", id], () => menuGet<Coupon>(`/coupons/${id}`), Boolean(id));

export const useBatches = (enabled = true) => usePrmQuery(["batches"], async () => listOf<CouponBatch>(await menuGet<unknown>("/coupons/batches")), enabled);

export const useCreateCoupon = () => usePrmMutation((body: Record<string, unknown>) => menuSend<Coupon>("post", "/coupons", body));

export const useUpdateCoupon = () => usePrmMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => menuSend<Coupon>("patch", `/coupons/${id}`, body));

export const useCreateBatch = () => usePrmMutation((body: Record<string, unknown>) => menuSend<CouponBatch>("post", "/coupons/batches", body));

export const exportBatch = (batch: Pick<CouponBatch, "id" | "name">) => downloadFile(`/coupons/batches/${batch.id}/export`, {}, batchFileName(batch.name));

export const useValidateCoupon = () => useMutation({ mutationFn: (body: Record<string, unknown>) => menuSend<unknown>("post", "/coupons/validate", body) });

/*
 * Idempotency-Key is required (§0): one per
 * attempt, kept by the caller across retries.
 */
export const useRedeemCoupon = () => usePrmMutation(({ body, key }: { body: Record<string, unknown>; key?: string }) => menuSend<unknown>("post", "/coupons/redeem", body, key ?? createIdempotencyKey()));

// ---------- settings & policies (§6) ----------
export const usePrmSettings = (enabled = true) => usePrmQuery(["settings"], () => menuGet<unknown>("/promotions/settings"), enabled);

export const useSavePrmSettings = () => usePrmMutation((body: Record<string, unknown>) => menuSend<unknown>("put", "/promotions/settings", body));

export const useMarginPolicies = (enabled = true) => usePrmQuery(["margin-policies"], () => menuGet<unknown>("/promotions/margin-policies"), enabled);

export const useSaveMarginPolicies = () => usePrmMutation((body: Record<string, unknown>) => menuSend<unknown>("put", "/promotions/margin-policies", body));

export const useConflicts = (enabled = true) => usePrmQuery(["conflicts"], () => menuGet<unknown>("/promotions/conflicts"), enabled);

export const useSaveConflicts = () => usePrmMutation((body: Record<string, unknown>) => menuSend<unknown>("put", "/promotions/conflicts", body));

// ---------- reports & audit (§7) ----------
export type ReportQuery = Record<string, string | number | boolean | undefined>;

export const usePerformance = (params: ReportQuery, enabled = true) => usePrmQuery(["performance", params], () => menuGet<unknown>("/promotions/performance", params), enabled);

export const usePromotionReport = (id: string, kind: "performance" | "timeseries" | "usage", params: ReportQuery, enabled = true) =>
  usePrmQuery(["report", id, kind, params], () => menuGet<unknown>(`${p(id)}/${kind}`, params), enabled);

export const useCostReport = (params: ReportQuery, enabled = true) => usePrmQuery(["cost", params], () => menuGet<unknown>("/promotions/reports/cost", params), enabled);

export const useApplications = (params: ReportQuery, enabled = true) =>
  usePrmQuery(["applications", params], async () => pageOf<Application>(await menuGet<unknown>("/promotions/applications", params), Number(params.page) || 1, Number(params.limit) || 50), enabled);

export const useAudit = (id: string, params: ReportQuery, enabled = true) =>
  usePrmQuery(["audit", id, params], async () => pageOf<AuditRow>(await menuGet<unknown>(`${p(id)}/audit`, params), Number(params.page) || 1, Number(params.limit) || 50), enabled);

export const useVariances = (params: ReportQuery, enabled = true) =>
  usePrmQuery(["variances", params], async () => pageOf<Variance>(await menuGet<unknown>("/promotions/offline-variances", params), Number(params.page) || 1, Number(params.limit) || 50), enabled);

export const useReviewVariance = () =>
  usePrmMutation(({ id, body }: { id: string; body: { review_status: "accepted" | "disputed"; review_note?: string } }) => menuSend<unknown>("post", `/promotions/offline-variances/${id}/review`, body));

export const useAlerts = (openOnly: boolean, enabled = true) => usePrmQuery(["alerts", openOnly], async () => listOf<Alert>(await menuGet<unknown>("/promotions/alerts", openOnly ? { open_only: true } : {})), enabled);

export const useAcknowledgeAlert = () => usePrmMutation((id: string) => menuSend<unknown>("post", `/promotions/alerts/${id}/acknowledge`));

// ---------- branch exception requests (§8) ----------
export const useExceptionRequests = (status: string | undefined, enabled = true) =>
  usePrmQuery(["exceptions", status], async () => listOf<ExceptionRequest>(await menuGet<unknown>("/promotions/exception-requests", status ? { status } : {})), enabled);

export const useCreateException = () => usePrmMutation((body: Record<string, unknown>) => menuSend<ExceptionRequest>("post", "/promotions/exception-requests", body));

export const useDecideException = () =>
  usePrmMutation(({ id, decision, body }: { id: string; decision: "approve" | "reject"; body: Record<string, unknown> }) => menuSend<ExceptionRequest>("post", `/promotions/exception-requests/${id}/${decision}`, body));
