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
  downloadFile,
} from "../../lib/file-download";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../lib/idempotency";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

import {
  listOf,
  pageOf,
} from "../pos/pos-logic";

import type {
  AudienceType,
  CampaignStatus,
  Channel,
  EnrollmentState,
  Locale,
  MessageClass,
  MessageStatus,
  SendPolicy,
  SuppressionReason,
  SuppressionState,
  SuppressionType,
  TemplateValues,
  TriggerType,
} from "./marketing-logic";

import type {
  AutomationValues,
  CampaignValues,
} from "./marketing-logic";

import {
  readConsents,
} from "./marketing-logic";

/*
 * ==========================================
 * MARKETING — SHARED (MKT v1.0)
 * ==========================================
 *
 * Queries live under ["marketing", …]; every
 * write refreshes them. Reply shapes the
 * contract doesn't spell out are read
 * defensively (optional fields).
 */
export const MKT = {
  settingsView: "marketing.settings.view",
  settingsManage: "marketing.settings.manage",
  providerManage: "marketing.provider.manage",
  consentView: "marketing.consent.view",
  consentManage: "marketing.consent.manage",
  suppressionView: "marketing.suppression.view",
  suppressionManage: "marketing.suppression.manage",
  suppressionRemove: "marketing.suppression.remove",
  templateView: "marketing.template.view",
  templateManage: "marketing.template.manage",
  campaignView: "marketing.campaign.view",
  campaignCreate: "marketing.campaign.create",
  campaignLaunch: "marketing.campaign.launch",
  campaignCancel: "marketing.campaign.cancel",
  automationView: "marketing.automation.view",
  automationManage: "marketing.automation.manage",
  automationActivate: "marketing.automation.activate",
  budgetManage: "marketing.budget.manage",
  analyticsView: "marketing.analytics.view",
  analyticsMargin: "marketing.analytics.view_margin",
} as const;

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ---------- shapes ----------
export interface MktSettings {
  window_start: string;
  window_end: string;
  blocked_dates: string[];
  freq_cap_count: number;
  freq_cap_hours: number;
  default_throttle_per_minute: number;
  attribution_window_days: number;
  consent_validity_months: number | null;
  channel_costs: Partial<Record<Channel, string | number>> | null;
  unsubscribe_url_template: string | null;
  click_url_template: string | null;
  token_ttl_days: number;
  timezone?: string | null;
  updated_at?: string | null;
}

export interface SendWindows {
  timezone?: string | null;
  window_start?: string | null;
  window_end?: string | null;
  blocked_dates?: string[];
  is_open?: boolean;
  open_now?: boolean;
  next_open_at?: string | null;
  next_close_at?: string | null;
}

export interface Provider {
  id: string;
  channel: Channel;
  provider_code: string;
  display_name: string;
  sender_id: string | null;
  is_active: boolean;
  has_credentials?: boolean;
  has_webhook_secret?: boolean;
  config?: Record<string, unknown> | null;
  credit_balance: string | null;
  created_at?: string;
}

export interface Template {
  id: string;
  name: string;
  channel: Channel;
  message_class: MessageClass;
  subject_ar: string | null;
  subject_en: string | null;
  body_ar: string | null;
  body_en: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface TemplatePreview {
  subject?: string | null;
  body?: string | null;
  text?: string | null;
  segments?: number;
  sms_segments?: number;
  encoding?: string;
  opt_out_present?: boolean;
}

export interface ConsentRow {
  id: string;
  channel: Channel;
  status: "granted" | "withdrawn";
  source: string;
  consent_text?: string | null;
  reason?: string | null;
  expires_at?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface Suppression {
  id: string;
  identifier_type: SuppressionType;
  identifier_value: string;
  customer_name?: string | null;
  channel: Channel | "all";
  reason: SuppressionReason;
  note: string | null;
  expires_at: string | null;
  state?: SuppressionState;
  source?: string | null;
  lifted_at?: string | null;
  lift_reason?: string | null;
  created_at: string;
}

export interface Campaign {
  id: string;
  name: string;
  channel: Channel;
  fallback_channel: Channel | null;
  audience_type: AudienceType;
  audience_config: Record<string, unknown> | null;
  template_id: string;
  template_name?: string | null;
  segment_name?: string | null;
  locale: Locale | null;
  status: CampaignStatus;
  scheduled_at: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  throttle_per_minute: number | null;
  send_window_policy: SendPolicy | null;
  coupon_code: string | null;
  link_url: string | null;
  control_group_pct: number | null;
  attribution_window_days: number | null;
  budget_limit: string | null;
  pause_reason?: string | null;
  cancel_reason?: string | null;
  recipients_count?: number | null;
  sent_count?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface CampaignMessage {
  id: string;
  customer_id: string | null;
  customer_name?: string | null;
  channel: Channel;
  status: MessageStatus;
  attempts?: number;
  error_code?: string | null;
  sent_at?: string | null;
  delivered_at?: string | null;
  clicked_at?: string | null;
  created_at?: string;
}

export interface Attribution {
  id: string;
  invoice_no?: string | null;
  customer_name?: string | null;
  revenue?: string | null;
  method?: string | null;
  is_control?: boolean;
  attributed_at?: string | null;
  reversed_at?: string | null;
  cogs_amount?: string | null;
  margin_amount?: string | null;
}

export interface RoiRow {
  campaign_id?: string;
  name?: string;
  campaign_name?: string;
  channel?: Channel;
  sent?: number;
  revenue?: string | null;
  cost?: string | null;
  margin?: string | null;
  roi?: string | number | null;
}

export interface Automation {
  id: string;
  name: string;
  trigger_type: TriggerType;
  trigger_config: { days_before?: number; inactive_days?: number } | null;
  channel: Channel;
  fallback_channel: Channel | null;
  template_id: string;
  template_name?: string | null;
  locale: Locale | null;
  delay_minutes: number | null;
  cooldown_days: number | null;
  coupon_code: string | null;
  link_url: string | null;
  is_active: boolean;
  last_run_at?: string | null;
  created_at?: string;
}

export interface Enrollment {
  id: string;
  customer_id?: string | null;
  customer_name?: string | null;
  state: EnrollmentState;
  scheduled_for?: string | null;
  sent_at?: string | null;
  skip_reason?: string | null;
  reason?: string | null;
  created_at?: string;
}

export interface Budget {
  id: string;
  channel: Channel | "all" | null;
  period_month: string;
  limit_amount: string;
  spent_amount?: string | null;
  spent?: string | null;
  remaining_amount?: string | null;
}

export interface SpendRow {
  channel?: Channel | "all" | null;
  period_month?: string | null;
  messages?: number | null;
  spent?: string | null;
  amount?: string | null;
  limit_amount?: string | null;
}

export function valuesOfTemplate(row: Template): TemplateValues {
  return {
    name: row.name ?? "",
    channel: row.channel,
    message_class: row.message_class ?? "marketing",
    subject_ar: row.subject_ar ?? "",
    subject_en: row.subject_en ?? "",
    body_ar: row.body_ar ?? "",
    body_en: row.body_en ?? "",
    is_active: row.is_active,
  };
}

const str = (value: unknown) => (value === null || value === undefined ? "" : String(value));

export function valuesOfCampaign(row: Campaign): CampaignValues {
  const config = row.audience_config ?? {};

  return {
    name: row.name ?? "",
    channel: row.channel,
    fallback_channel: row.fallback_channel ?? "",
    template_id: row.template_id ?? "",
    locale: row.locale ?? "",
    audience_type: row.audience_type,
    segment_id: str(config.segment_id),
    occasion_type: config.occasion_type === "anniversary" || config.occasion_type === "other" ? config.occasion_type : "birthday",
    days: str(config.days ?? 7),
    send_window_policy: row.send_window_policy ?? "defer",
    throttle_per_minute: str(row.throttle_per_minute),
    coupon_code: row.coupon_code ?? "",
    link_url: row.link_url ?? "",
    control_group_pct: str(row.control_group_pct),
    attribution_window_days: str(row.attribution_window_days),
    budget_limit: row.budget_limit ?? "",
  };
}

export function valuesOfAutomation(row: Automation): AutomationValues {
  return {
    name: row.name ?? "",
    trigger_type: row.trigger_type,
    channel: row.channel,
    template_id: row.template_id ?? "",
    days_before: str(row.trigger_config?.days_before ?? 0),
    inactive_days: str(row.trigger_config?.inactive_days ?? 60),
    fallback_channel: row.fallback_channel ?? "",
    locale: row.locale ?? "",
    delay_minutes: str(row.delay_minutes),
    cooldown_days: str(row.cooldown_days),
    coupon_code: row.coupon_code ?? "",
    link_url: row.link_url ?? "",
  };
}

// ---------- plumbing ----------
function useMktQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["marketing", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useMktMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["marketing"] });
    },
  });
}

/*
 * DELETE with a body or query (menuSend sends
 * none), still with an Idempotency-Key.
 */
async function deleteWith<T>(path: string, options: { data?: unknown; params?: Record<string, unknown> }): Promise<T> {
  const params = Object.fromEntries(Object.entries(options.params ?? {}).filter(([, value]) => value !== undefined && value !== ""));
  const { data } = await getApiClient().delete<T>(path, { data: options.data, params, headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } });

  return data;
}

// ---------- settings (§1) ----------
export const useMktSettings = (enabled = true) => useMktQuery(["settings"], () => menuGet<MktSettings>("/marketing/settings"), enabled);

export const useSendWindows = (enabled = true) => useMktQuery(["send-windows"], () => menuGet<SendWindows>("/marketing/send-windows"), enabled);

export const useSaveMktSettings = () => useMktMutation((body: Record<string, unknown>) => menuSend<MktSettings>("patch", "/marketing/settings", body));

// ---------- providers (§2) ----------
export const useProviders = (enabled = true) => useMktQuery(["providers"], async () => listOf<Provider>(await menuGet<unknown>("/marketing/providers")), enabled);

export const useSaveProvider = () =>
  useMktMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? menuSend<Provider>("patch", `/marketing/providers/${id}`, body) : menuSend<Provider>("post", "/marketing/providers", body)));

export const useActivateProvider = () => useMktMutation((id: string) => menuSend<Provider>("post", `/marketing/providers/${id}/activate`));

export const useCreditProvider = () => useMktMutation(({ id, amount }: { id: string; amount: string }) => menuSend<Provider>("post", `/marketing/providers/${id}/credit`, { amount }));

// ---------- templates (§3) ----------
export interface TemplateFilters {
  channel?: string;
  is_active?: boolean;
  page?: number;
  limit?: number;
}

export const useTemplates = (params: TemplateFilters, enabled = true) =>
  useMktQuery(["templates", params], async () => pageOf<Template>(await menuGet<unknown>("/marketing/templates", { ...params }), params.page, params.limit), enabled);

export const useTemplate = (id: string | undefined) => useMktQuery(["template", id], () => menuGet<Template>(`/marketing/templates/${id}`), Boolean(id));

export const useSaveTemplate = () =>
  useMktMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? menuSend<Template>("patch", `/marketing/templates/${id}`, body) : menuSend<Template>("post", "/marketing/templates", body)));

/*
 * A preview writes nothing: nothing to refresh.
 */
export const usePreviewTemplate = () =>
  useMutation({
    mutationFn: ({ id, body }: { id: string; body: { locale?: Locale; customer_name?: string; coupon_code?: string } }) => menuSend<TemplatePreview>("post", `/marketing/templates/${id}/preview`, body),
  });

// ---------- consents (§4) ----------
export const useConsents = (customerId: string, enabled = true) =>
  useMktQuery(["consents", customerId], async () => readConsents(await menuGet<unknown>(`/marketing/consents/${customerId}`)), Boolean(customerId) && enabled);

export const useConsentHistory = (customerId: string, enabled = true) =>
  useMktQuery(["consent-history", customerId], async () => listOf<ConsentRow>(await menuGet<unknown>(`/marketing/consents/${customerId}/history`)), Boolean(customerId) && enabled);

export const useRecordConsent = () => useMktMutation((body: Record<string, unknown>) => menuSend<unknown>("post", "/marketing/consents", body));

export const useWithdrawConsent = () =>
  useMktMutation(({ customerId, channel, source, reason }: { customerId: string; channel: Channel; source: string; reason?: string }) =>
    deleteWith<unknown>(`/marketing/consents/${customerId}/${channel}`, { params: { source, reason } }));

// ---------- suppressions (§5) ----------
export interface SuppressionFilters {
  channel?: string;
  reason?: string;
  state?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export const useSuppressions = (params: SuppressionFilters) =>
  useMktQuery(["suppressions", params], async () => pageOf<Suppression>(await menuGet<unknown>("/marketing/suppressions", { ...params }), params.page, params.limit));

export const useAddSuppression = () => useMktMutation((body: Record<string, unknown>) => menuSend<Suppression>("post", "/marketing/suppressions", body));

export const useImportSuppressions = () =>
  useMktMutation((body: { csv: string; source: string }) => menuSend<{ added?: number; rejected?: unknown[] }>("post", "/marketing/suppressions/import", body));

export const useLiftSuppression = () => useMktMutation(({ id, reason }: { id: string; reason: string }) => deleteWith<unknown>(`/marketing/suppressions/${id}`, { data: { reason } }));

export const exportSuppressions = (params: SuppressionFilters) => downloadFile("/marketing/suppressions/export", { ...params, page: undefined, limit: undefined }, "suppressions.csv");

// ---------- campaigns (§6) ----------
export interface CampaignFilters {
  status?: string;
  channel?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export const useCampaigns = (params: CampaignFilters) =>
  useMktQuery(["campaigns", params], async () => pageOf<Campaign>(await menuGet<unknown>("/marketing/campaigns", { ...params }), params.page, params.limit));

export const useCampaign = (id: string | undefined) => useMktQuery(["campaign", id], () => menuGet<Campaign>(`/marketing/campaigns/${id}`), Boolean(id));

export const useSaveCampaign = () =>
  useMktMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? menuSend<Campaign>("patch", `/marketing/campaigns/${id}`, body) : menuSend<Campaign>("post", "/marketing/campaigns", body)));

export const useDeleteCampaign = () => useMktMutation((id: string) => menuSend<void>("delete", `/marketing/campaigns/${id}`));

/*
 * "Preview" counts recipients, exclusions and
 * cost; it changes nothing.
 */
export const usePreviewCampaign = () => useMutation({ mutationFn: (id: string) => menuSend<Record<string, unknown>>("post", `/marketing/campaigns/${id}/preview`) });

export const useSchedulePreview = (id: string, scheduledAt: string | null) =>
  useMktQuery(["schedule-preview", id, scheduledAt], () => menuGet<Record<string, unknown>>(`/marketing/campaigns/${id}/schedule-preview`, { scheduled_at: scheduledAt }), Boolean(id && scheduledAt));

/*
 * Idempotency-Key is required on launch only
 * (§0): the dialog keeps one key per attempt.
 */
export const useLaunchCampaign = () => useMktMutation(({ id, key }: { id: string; key: string }) => menuSend<Campaign>("post", `/marketing/campaigns/${id}/launch`, {}, key));

export const useScheduleCampaign = () =>
  useMktMutation(({ id, scheduledAt, policy }: { id: string; scheduledAt: string; policy?: SendPolicy }) =>
    menuSend<Campaign>("post", `/marketing/campaigns/${id}/schedule`, { scheduled_at: scheduledAt, ...(policy ? { send_window_policy: policy } : {}) }));

export const useCampaignStep = () => useMktMutation(({ id, step }: { id: string; step: "pause" | "resume" }) => menuSend<Campaign>("post", `/marketing/campaigns/${id}/${step}`));

export const useCancelCampaign = () => useMktMutation(({ id, reason }: { id: string; reason: string }) => menuSend<Campaign>("post", `/marketing/campaigns/${id}/cancel`, { reason }));

export const useCampaignMessages = (id: string, params: { status?: string; page: number; limit: number }) =>
  useMktQuery(["messages", id, params], async () => pageOf<CampaignMessage>(await menuGet<unknown>(`/marketing/campaigns/${id}/messages`, params), params.page, params.limit), Boolean(id));

export const useDispatchRun = () => useMktMutation(() => menuSend<Record<string, unknown>>("post", "/marketing/dispatch/run"));

// ---------- analytics (§7) ----------
export const usePerformance = (id: string, enabled = true) => useMktQuery(["performance", id], () => menuGet<Record<string, unknown>>(`/marketing/campaigns/${id}/performance`), Boolean(id) && enabled);

export const useAttributions = (id: string, params: { page: number; limit: number }, enabled = true) =>
  useMktQuery(["attributions", id, params], async () => pageOf<Attribution>(await menuGet<unknown>(`/marketing/campaigns/${id}/attributions`, params), params.page, params.limit), Boolean(id) && enabled);

export const useRecomputeAttribution = () =>
  useMktMutation(({ id, days }: { id: string; days?: number }) => menuSend<unknown>("post", `/marketing/campaigns/${id}/recompute-attribution`, days ? { attribution_window_days: days } : {}));

export const useRoiReport = (params: { from: string; to: string; channel?: string }) =>
  useMktQuery(["roi", params], async () => {
    const data = await menuGet<Record<string, unknown>>("/marketing/reports/roi", params);

    return { items: listOf<RoiRow>(data), totals: (data && typeof data === "object" && !Array.isArray(data) ? (data.totals ?? data.total ?? null) : null) as Record<string, unknown> | null };
  }, Boolean(params.from && params.to));

// ---------- automations (§8) ----------
export const useAutomations = () => useMktQuery(["automations"], async () => listOf<Automation>(await menuGet<unknown>("/marketing/automations")));

export const useAutomation = (id: string | undefined) => useMktQuery(["automation", id], () => menuGet<Automation>(`/marketing/automations/${id}`), Boolean(id));

export const useSaveAutomation = () =>
  useMktMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? menuSend<Automation>("patch", `/marketing/automations/${id}`, body) : menuSend<Automation>("post", "/marketing/automations", body)));

export const useActivateAutomation = () => useMktMutation(({ id, active }: { id: string; active: boolean }) => menuSend<Automation>("patch", `/marketing/automations/${id}/activate`, { active }));

export const useEnrollments = (id: string, params: { state?: string; page: number; limit: number }) =>
  useMktQuery(["enrollments", id, params], async () => pageOf<Enrollment>(await menuGet<unknown>(`/marketing/automations/${id}/enrollments`, params), params.page, params.limit), Boolean(id));

export const useSimulateAutomation = () =>
  useMutation({ mutationFn: (id: string) => menuSend<{ wouldEnrollCount?: number; would_enroll_count?: number }>("post", `/marketing/automations/${id}/simulate`) });

export const useRunAutomation = () => useMktMutation((id: string) => menuSend<Record<string, unknown>>("post", `/marketing/automations/${id}/run`));

// ---------- budgets (§9) ----------
export const useBudgets = (period: string) => useMktQuery(["budgets", period], async () => listOf<Budget>(await menuGet<unknown>("/marketing/budgets", { period })), Boolean(period));

export const useSaveBudget = () =>
  useMktMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? menuSend<Budget>("patch", `/marketing/budgets/${id}`, body) : menuSend<Budget>("post", "/marketing/budgets", body)));

export const useSpendReport = (params: { from: string; to: string }) =>
  useMktQuery(["spend", params], async () => {
    const data = await menuGet<Record<string, unknown>>("/marketing/spend-report", params);

    return { items: listOf<SpendRow>(data), total: (data && typeof data === "object" && !Array.isArray(data) ? (data.total ?? data.total_spent ?? null) : null) as string | number | null };
  }, Boolean(params.from && params.to));
