import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

/*
 * ==========================================
 * GUEST RATINGS — management (N4 RTG)
 * ==========================================
 *
 * The ratings list (with the review queue and
 * alerts), one rating with a reply and
 * moderation, dashboards and export, and the
 * branch settings. Staff names are hidden by
 * the server without rtg.rating.view_staff
 * (waiter_hidden) — the screens respect it.
 * Queries live under ["ratings", …].
 */
export const RTG = {
  view: "rtg.rating.view",
  viewStaff: "rtg.rating.view_staff",
  create: "rtg.rating.create",
  respond: "rtg.rating.respond",
  moderate: "rtg.rating.moderate",
  report: "rtg.report.view",
  settings: "rtg.settings.manage",
} as const;

export type RatingStatus = "published" | "flagged" | "hidden" | "removed_soft";

export const RATING_STATUSES: readonly RatingStatus[] = ["published", "flagged", "hidden", "removed_soft"];

export type ModerateAction = "publish" | "hide" | "flag" | "remove";

export const CHANNELS = ["invoice_qr", "sms", "table_qr", "direct_app", "staff", "kiosk_survey"] as const;

export interface RatingRow {
  id: string;
  orderNo: string | null;
  branchName: string | null;
  channel: string;
  verified: boolean;
  overall: number;
  food: number | null;
  service: number | null;
  ambiance: number | null;
  waiter: number | null;
  comment: string | null;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  status: RatingStatus;
  response: string | null;
  respondedAt: string | null;
  ratedAt: string | null;
  waiterName: string | null;
  waiterHidden: boolean;
}

export interface RatingDetail extends RatingRow {
  orderId: string | null;
  items: { name: string; rating: number; comment: string | null }[];
  flags: string[];
  fraudScore: number | null;
}

const box = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : typeof value === "number" ? String(value) : null);

const stars = (value: unknown): number | null => {
  const number = Number(value);

  return value === null || value === undefined || value === "" || !Number.isFinite(number) ? null : number;
};

export function list<T>(data: unknown, keys = ["items", "data", "rows"]): T[] {
  if (Array.isArray(data)) return data as T[];

  const root = box(data);
  const inner = keys.map((key) => root[key]).find(Array.isArray);

  return (inner ?? []) as T[];
}

export function rowOf(raw: unknown): RatingRow {
  const row = box(raw);
  const status = text(row.status) as RatingStatus | null;
  const hidden = row.waiter_hidden === true;

  return {
    id: text(row.id) ?? "",
    orderNo: text(row.order_no),
    branchName: text(row.branch_name),
    channel: text(row.source_channel) ?? "staff",
    verified: row.verified_purchase === true,
    overall: stars(row.overall_rating) ?? 0,
    food: stars(row.food_rating),
    service: stars(row.service_rating),
    ambiance: stars(row.ambiance_rating),
    waiter: stars(row.waiter_rating),
    comment: text(row.comment),
    customerName: text(row.customer_name),
    customerPhone: text(row.customer_phone),
    customerEmail: text(row.customer_email),
    status: status && RATING_STATUSES.includes(status) ? status : "published",
    response: text(row.response_text),
    respondedAt: text(row.responded_at),
    ratedAt: text(row.rated_at) ?? text(row.server_received_at),
    // "—" from the server = hidden; never show a staff id
    waiterName: hidden ? null : text(row.waiter_name) === "—" ? null : text(row.waiter_name),
    waiterHidden: hidden,
  };
}

export function detailOf(raw: unknown): RatingDetail {
  const row = box(raw);
  const flags = Array.isArray(row.flags) ? row.flags : [];

  return {
    ...rowOf(raw),
    orderId: text(row.order_id),
    items: list<Record<string, unknown>>(row.items ?? []).map((item) => ({
      name: text(item.item_name) ?? text(item.name) ?? "",
      rating: stars(item.rating) ?? 0,
      comment: text(item.comment),
    })),
    flags: flags.flatMap((flag) => {
      if (typeof flag === "string") return [flag];

      const entry = box(flag);
      const code = text(entry.code) ?? text(entry.reason) ?? text(entry.flag);

      return code ? [code] : [];
    }),
    fraudScore: stars(row.fraud_score),
  };
}

/*
 * Moderation moves the server allows (others
 * answer RATING_INVALID_TRANSITION).
 */
export function moderateActions(status: RatingStatus): ModerateAction[] {
  switch (status) {
    case "published":
      return ["flag", "hide", "remove"];
    case "flagged":
      return ["publish", "hide", "remove"];
    case "hidden":
      return ["publish", "remove"];
    default:
      return [];
  }
}

export const needsReason = (action: ModerateAction) => action === "hide" || action === "remove";

export const canReply = (status: RatingStatus) => status === "published" || status === "flagged";

// ---------- list filters ----------
export interface RatingFilters {
  branchId: string;
  from: string;
  to: string;
  status: RatingStatus | "";
  minRating: string;
  maxRating: string;
  channel: string;
  unanswered: boolean;
  page: number;
}

export const PAGE_SIZE = 25;

export function filterParams(filters: RatingFilters): Record<string, unknown> {
  const params: Record<string, unknown> = { page: filters.page, limit: PAGE_SIZE };

  if (filters.branchId) params.branch_id = filters.branchId;
  if (filters.from) params.from = filters.from;
  if (filters.to) params.to = filters.to;
  if (filters.status) params.status = filters.status;
  if (filters.minRating) params.min_rating = Number(filters.minRating);
  if (filters.maxRating) params.max_rating = Number(filters.maxRating);
  if (filters.channel) params.channel = filters.channel;
  if (filters.unanswered) params.unanswered = true;

  return params;
}

export function totalOf(data: unknown, shown: number): number {
  const root = box(data);
  const meta = box(root.meta);
  const total = Number(root.total ?? meta.total);

  return Number.isFinite(total) && total >= 0 ? total : shown;
}

// ---------- analytics ----------
export interface Kpi {
  count: number;
  avgOverall: number | null;
  avgFood: number | null;
  avgService: number | null;
  avgAmbiance: number | null;
  avgWaiter: number | null;
  lowCount: number;
  lowPct: number | null;
  respondedPct: number | null;
  flaggedPending: number;
}

export function kpiOf(raw: unknown): Kpi {
  const k = box(raw);

  return {
    count: Number(k.count ?? 0) || 0,
    avgOverall: stars(k.avg_overall),
    avgFood: stars(k.avg_food),
    avgService: stars(k.avg_service),
    avgAmbiance: stars(k.avg_ambiance),
    avgWaiter: stars(k.avg_waiter),
    lowCount: Number(k.low_count ?? 0) || 0,
    lowPct: stars(k.low_pct),
    respondedPct: stars(k.responded_pct),
    flaggedPending: Number(k.flagged_pending ?? 0) || 0,
  };
}

export interface Summary {
  kpi: Kpi;
  distribution: { stars: number; count: number }[];
  trend: { period: string; count: number; avg: number | null }[];
  byChannel: { channel: string; count: number; avg: number | null }[];
}

export function summaryOf(data: unknown): Summary {
  const root = box(data);
  const counts = new Map(list<Record<string, unknown>>(root.distribution ?? []).map((row) => [Number(row.stars), Number(row.count ?? 0) || 0]));

  return {
    kpi: kpiOf(root.kpi),
    // always 5 → 1, missing stars as 0
    distribution: [5, 4, 3, 2, 1].map((value) => ({ stars: value, count: counts.get(value) ?? 0 })),
    trend: list<Record<string, unknown>>(root.trend ?? []).map((row) => ({ period: text(row.period) ?? "", count: Number(row.count ?? 0) || 0, avg: stars(row.avg_overall) })),
    byChannel: list<Record<string, unknown>>(root.by_channel ?? []).map((row) => ({ channel: text(row.channel) ?? text(row.source_channel) ?? "other", count: Number(row.count ?? 0) || 0, avg: stars(row.avg_overall ?? row.avg) })),
  };
}

export const average = (value: number | null) => (value === null ? "—" : value.toFixed(1));

export interface AnalyticsParams {
  branch_id?: string;
  from?: string;
  to?: string;
  channel?: string;
  bucket?: "day" | "week" | "month";
  sort?: "worst" | "best" | "count";
  min_count?: number;
}

export function analyticsParams(params: AnalyticsParams): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;

    // dates go as the start / end of the day (ISO)
    if (key === "from") out.from = `${value}T00:00:00.000Z`;
    else if (key === "to") out.to = `${value}T23:59:59.999Z`;
    else out[key] = value;
  }

  return out;
}

// ---------- settings ----------
export interface RatingSettings {
  enabled: boolean;
  tokenValidDays: number;
  autoLinkEnabled: boolean;
  lowThreshold: number;
  itemLowThreshold: number;
  alertEnabled: boolean;
  fraudMaxAttempts: number;
  fraudWindowMinutes: number;
  dispatchEnabled: boolean;
  dispatchDelayMinutes: number;
}

export function settingsOf(data: unknown): RatingSettings {
  const root = box(data);
  const number = (value: unknown, fallback: number) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Number(value) : fallback);

  return {
    enabled: root.enabled !== false,
    tokenValidDays: number(root.token_valid_days, 14),
    autoLinkEnabled: root.auto_link_enabled !== false,
    lowThreshold: number(root.low_threshold, 2),
    itemLowThreshold: number(root.item_low_threshold, 2),
    alertEnabled: root.alert_enabled !== false,
    fraudMaxAttempts: number(root.fraud_max_attempts, 5),
    fraudWindowMinutes: number(root.fraud_window_minutes, 60),
    dispatchEnabled: root.dispatch_enabled === true,
    dispatchDelayMinutes: number(root.dispatch_delay_minutes, 30),
  };
}

export type SettingsProblem = "tokenValidDays" | "lowThreshold" | "itemLowThreshold" | "fraudMaxAttempts" | "fraudWindowMinutes" | "dispatchDelayMinutes";

export function settingsProblems(values: RatingSettings): SettingsProblem[] {
  const whole = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;
  const problems: SettingsProblem[] = [];

  if (!whole(values.tokenValidDays, 1, 90)) problems.push("tokenValidDays");
  if (!whole(values.lowThreshold, 1, 4)) problems.push("lowThreshold");
  if (!whole(values.itemLowThreshold, 1, 4)) problems.push("itemLowThreshold");
  if (!whole(values.fraudMaxAttempts, 1, 1000)) problems.push("fraudMaxAttempts");
  if (!whole(values.fraudWindowMinutes, 1, 10_080)) problems.push("fraudWindowMinutes");
  if (!whole(values.dispatchDelayMinutes, 0, 10_080)) problems.push("dispatchDelayMinutes");

  return problems;
}

export function settingsBody(values: RatingSettings): Record<string, unknown> {
  return {
    enabled: values.enabled,
    token_valid_days: values.tokenValidDays,
    auto_link_enabled: values.autoLinkEnabled,
    low_threshold: values.lowThreshold,
    item_low_threshold: values.itemLowThreshold,
    alert_enabled: values.alertEnabled,
    fraud_max_attempts: values.fraudMaxAttempts,
    fraud_window_minutes: values.fraudWindowMinutes,
    dispatch_enabled: values.dispatchEnabled,
    dispatch_delay_minutes: values.dispatchDelayMinutes,
  };
}

// ---------- queries ----------
function useRatingQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["ratings", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useRatingMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({ mutationFn: fn, onSuccess: async () => client.invalidateQueries({ queryKey: ["ratings"] }) });
}

export const useRatings = (filters: RatingFilters) =>
  useRatingQuery(["list", filters], async () => {
    const data = await menuGet<unknown>("/ratings", filterParams(filters));
    const rows = list(data).map(rowOf).filter((row) => row.id);

    return { rows, total: totalOf(data, rows.length) };
  });

export const useFlagged = (branchId: string, enabled = true) =>
  useRatingQuery(["flagged", branchId], async () => list(await menuGet<unknown>("/ratings/flagged", { branch_id: branchId || undefined })).map(rowOf).filter((row) => row.id), enabled);

export interface RatingAlert {
  id: string;
  kind: string;
  orderNo: string | null;
  overall: number | null;
  at: string | null;
  ratingId: string | null;
}

export const useAlerts = (branchId: string, enabled = true) =>
  useRatingQuery(
    ["alerts", branchId],
    async () =>
      list<Record<string, unknown>>(await menuGet<unknown>("/ratings/alerts", { branch_id: branchId || undefined })).map((row, index) => {
        const params = box(row.params ?? row.payload);

        return {
          id: text(row.id) ?? `a${index}`,
          kind: text(row.type) ?? text(row.alert_type) ?? text(row.kind) ?? "rtg.low_rating",
          orderNo: text(row.order_no) ?? text(params.order_no),
          overall: stars(row.overall ?? params.overall),
          at: text(row.created_at) ?? text(row.sent_at),
          ratingId: text(row.rating_id) ?? text(row.entity_id),
        };
      }),
    enabled,
  );

export const useRating = (id: string | undefined) => useRatingQuery(["one", id], async () => detailOf(await menuGet<unknown>(`/ratings/${id}`)), Boolean(id));

export const useReply = () => useRatingMutation(({ id, text: reply }: { id: string; text: string }) => menuSend<unknown>("post", `/ratings/${id}/reply`, { text: reply }));

export const useModerate = () =>
  useRatingMutation(({ id, action, reason }: { id: string; action: ModerateAction; reason?: string }) => menuSend<unknown>("post", `/ratings/${id}/moderate`, { action, ...(reason ? { reason } : {}) }));

export const useSummary = (params: AnalyticsParams, enabled = true) => useRatingQuery(["summary", params], async () => summaryOf(await menuGet<unknown>("/ratings/analytics/summary", analyticsParams(params))), enabled);

export const useBranchAnalytics = (params: AnalyticsParams, enabled = true) =>
  useRatingQuery(
    ["branches", params],
    async () => list<Record<string, unknown>>(await menuGet<unknown>("/ratings/analytics/branches", analyticsParams(params))).map((row, index) => ({ key: text(row.branch_id) ?? `b${index}`, name: text(row.branch_name) ?? "", kpi: kpiOf(row.kpi ?? row) })),
    enabled,
  );

export const useItemAnalytics = (params: AnalyticsParams, enabled = true) =>
  useRatingQuery(
    ["items", params],
    async () =>
      list<Record<string, unknown>>(await menuGet<unknown>("/ratings/analytics/items", analyticsParams(params))).map((row, index) => ({
        key: text(row.item_id) ?? `i${index}`,
        name: text(row.item_name) ?? "",
        count: Number(row.count ?? 0) || 0,
        avg: stars(row.avg_rating),
        low: Number(row.low_count ?? 0) || 0,
        last: text(row.last_rated_at),
      })),
    enabled,
  );

export const useWaiterAnalytics = (params: AnalyticsParams, enabled = true) =>
  useRatingQuery(
    ["waiters", params],
    async () => {
      const data = await menuGet<unknown>("/ratings/analytics/waiters", analyticsParams(params));

      return {
        minCount: Number(box(data).min_count ?? 5) || 5,
        rows: list<Record<string, unknown>>(data).map((row, index) => ({
          key: text(row.waiter_user_id) ?? `w${index}`,
          name: text(row.waiter_name) ?? "—",
          count: Number(row.count ?? 0) || 0,
          avgWaiter: stars(row.avg_waiter),
          avgOverall: stars(row.avg_overall),
          enough: row.enough_data !== false && stars(row.avg_waiter) !== null,
        })),
      };
    },
    enabled,
  );

/*
 * CSV (UTF-8 with BOM) — fetched with the
 * token, then saved by the browser.
 */
export async function exportRatings(params: AnalyticsParams): Promise<Blob> {
  const { data } = await getApiClient().get<Blob>("/ratings/analytics/export", { params: analyticsParams(params), responseType: "blob" });

  return data;
}

export const useRatingSettings = (branchId: string) => useRatingQuery(["settings", branchId], async () => settingsOf(await menuGet<unknown>(`/ratings/settings/${branchId}`)), Boolean(branchId));

export const useSaveRatingSettings = () =>
  useRatingMutation(async ({ branchId, values }: { branchId: string; values: RatingSettings }) => settingsOf(await menuSend<unknown>("put", `/ratings/settings/${branchId}`, settingsBody(values))));
