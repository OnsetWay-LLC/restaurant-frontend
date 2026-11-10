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

import {
  listOf,
  pageOf,
} from "../pos/pos-logic";

import type {
  AssetKind,
  MessagingProvider,
  OfferChannel,
  PingResult,
  Platform,
  Purpose,
} from "./geo-logic";

/*
 * ==========================================
 * GEO MARKETING — SHARED (N2_GEO_MKT + G1)
 * ==========================================
 *
 * QR consent, wallet passes and location ping
 * (staff side). Queries live under ["geo", …];
 * every write refreshes them. Reply shapes the
 * contracts don't spell out are read
 * defensively (optional fields).
 */
export const GEO = {
  view: "marketing.geo.view",
  manage: "marketing.geo.manage",
  subscribers: "marketing.geo.subscribers",
  passes: "marketing.geo.passes",
  providerManage: "marketing.provider.manage",
} as const;

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ---------- shapes ----------
export interface Fence {
  branch_id: string;
  code?: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  radius_m: number | null;
  is_active: boolean;
  phone?: string | null;
  address?: string | null;
  website?: string | null;
  has_override_coordinates?: boolean;
}

export interface GeoOffer {
  id: string;
  code?: string;
  name: string;
  title_ar: string;
  title_en: string;
  body_ar: string;
  body_en: string;
  branch_id: string | null;
  branch_name?: string | null;
  coupon_code: string | null;
  link_url: string | null;
  radius_m: number | null;
  valid_from: string | null;
  valid_to: string | null;
  days_of_week: number[] | null;
  time_from: string | null;
  time_to: string | null;
  channels: OfferChannel[];
  priority: number | null;
  cooldown_minutes: number | null;
  is_active: boolean;
  pass_sync?: { apple_marked_for_update?: number | boolean; google?: unknown } | null;
}

export interface SimulateResult {
  in_range: boolean;
  radius_m: number | null;
  offers: GeoOffer[];
}

export interface WalletAsset {
  kind: AssetKind;
  url: string | null;
  width?: number | null;
  height?: number | null;
  bytes?: number | null;
}

export interface GeoPass {
  id: string;
  platform: Platform;
  status: "active" | "voided";
  void_reason: string | null;
  offer_id?: string | null;
  offer_name?: string | null;
  subscriber_id?: string | null;
  phone_masked?: string | null;
  mode?: string | null;
  google_sync_status: "ok" | "skipped" | "failed" | null;
  google_sync_error?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SubscriberConsent {
  purpose: Purpose;
  granted: boolean;
  text_version?: number | null;
  source?: string | null;
  recorded_at?: string | null;
}

export interface Subscriber {
  id: string;
  name?: string | null;
  phone_masked?: string | null;
  email_masked?: string | null;
  phone_verified?: boolean;
  customer_linked?: boolean;
  locale?: string | null;
  branch_name?: string | null;
  consents?: SubscriberConsent[];
  history?: SubscriberConsent[];
  consent_log?: SubscriberConsent[];
  created_at?: string | null;
}

export interface Ping {
  id: string;
  result: PingResult;
  distance_m: number | null;
  accuracy_m: number | null;
  branch_name?: string | null;
  branch_id?: string | null;
  offer_name?: string | null;
  created_at?: string | null;
}

export interface TestSend {
  id?: string;
  channel?: string | null;
  provider_code?: string | null;
  to_masked?: string | null;
  to?: string | null;
  ok?: boolean;
  status?: string | null;
  error_code?: string | null;
  requested_by?: string | null;
  requested_by_name?: string | null;
  created_at?: string | null;
}

export interface SendOutcome {
  ok?: boolean;
  status?: string | null;
  provider_code?: string | null;
  error_code?: string | null;
  retryable?: boolean;
  auth_error?: boolean;
}

// ---------- plumbing ----------
function useGeoQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["geo", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useGeoMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["geo"] });
    },
  });
}

const G = "/marketing/geo";

// ---------- settings, fences, consent texts (§5.1) ----------
export const useGeoSettings = (enabled = true) => useGeoQuery(["settings"], () => menuGet<Record<string, unknown>>(`${G}/settings`), enabled);

export const useSaveGeoSettings = () => useGeoMutation((body: Record<string, unknown>) => menuSend<Record<string, unknown>>("patch", `${G}/settings`, body));

export const useFences = (enabled = true) =>
  useGeoQuery(["fences"], async () => {
    const data = await menuGet<unknown>(`${G}/fences`);
    const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;

    return { items: listOf<Fence>(data), default_radius_m: typeof box.default_radius_m === "number" ? box.default_radius_m : null };
  }, enabled);

export const useSaveFence = () => useGeoMutation(({ branchId, body }: { branchId: string; body: Record<string, unknown> }) => menuSend<Fence>("put", `${G}/fences/${branchId}`, body));

export const useConsentTexts = (enabled = true) => useGeoQuery(["consent-texts"], () => menuGet<unknown>(`${G}/consent-texts`), enabled);

export const useAddConsentText = () => useGeoMutation((body: { purpose: Purpose; text_ar: string; text_en: string }) => menuSend<unknown>("post", `${G}/consent-texts`, body));

export const useCleanup = () => useGeoMutation(() => menuSend<Record<string, unknown>>("post", `${G}/jobs/cleanup`));

// ---------- offers (§5.2) ----------
export const useGeoOffers = (active?: boolean) => useGeoQuery(["offers", active], async () => listOf<GeoOffer>(await menuGet<unknown>(`${G}/offers`, { active })));

export const useSaveGeoOffer = () =>
  useGeoMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? menuSend<GeoOffer>("patch", `${G}/offers/${id}`, body) : menuSend<GeoOffer>("post", `${G}/offers`, body)));

export const useActivateGeoOffer = () => useGeoMutation(({ id, active }: { id: string; active: boolean }) => menuSend<GeoOffer>("post", `${G}/offers/${id}/activate`, { active }));

export const useDeleteGeoOffer = () => useGeoMutation((id: string) => menuSend<void>("delete", `${G}/offers/${id}`));

export const useSimulate = () =>
  useMutation({
    mutationFn: async (body: { branch_id: string; distance_m: number }) => {
      const data = await menuSend<Record<string, unknown>>("post", `${G}/simulate`, body);

      return { in_range: data?.in_range === true, radius_m: typeof data?.radius_m === "number" ? data.radius_m : null, offers: listOf<GeoOffer>(data?.offers) } satisfies SimulateResult;
    },
  });

// ---------- wallet (§5.3 + G1 §1–3) ----------
export const useGeoWallet = (enabled = true) => useGeoQuery(["wallet"], () => menuGet<unknown>(`${G}/wallet`), enabled);

export const useSaveWallet = () => useGeoMutation(({ kind, body }: { kind: Platform; body: Record<string, unknown> }) => menuSend<unknown>("put", `${G}/wallet/${kind}`, body));

export const useWalletAssets = (enabled = true) => useGeoQuery(["wallet-assets"], async () => listOf<WalletAsset>(await menuGet<unknown>(`${G}/wallet/assets`)), enabled);

/*
 * PUT multipart, field `file` (G1 §2).
 */
export const useUploadAsset = () =>
  useGeoMutation(async ({ kind, file }: { kind: AssetKind; file: File }) => {
    const form = new FormData();

    form.append("file", file, file.name);

    const { data } = await getApiClient().put<WalletAsset>(`${G}/wallet/assets/${kind}`, form, { headers: { "Content-Type": "multipart/form-data" } });

    return data;
  });

export const useDeleteAsset = () => useGeoMutation((kind: AssetKind) => menuSend<void>("delete", `${G}/wallet/assets/${kind}`));

export const useWalletReadiness = (live: boolean, enabled = true) => useGeoQuery(["wallet-readiness", live], () => menuGet<unknown>(`${G}/wallet/readiness`, { live }), enabled);

export const useGeoReadiness = (enabled = true) => useGeoQuery(["readiness"], () => menuGet<unknown>(`${G}/readiness`), enabled);

/*
 * Apple preview is a .pkpass file; Google's is
 * a JSON with save_url (#33–34).
 */
export async function downloadApplePreview(params: { branch_id: string; offer_id?: string }): Promise<void> {
  const { data } = await getApiClient().get<Blob>(`${G}/wallet/preview/apple`, { params, responseType: "blob" });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");

  link.href = url;
  link.download = "preview.pkpass";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const googlePreview = (params: { branch_id: string; offer_id?: string }) => menuGet<{ kind?: string; mode?: string; save_url?: string }>(`${G}/wallet/preview/google`, params);

// ---------- passes (G1 §4) ----------
export interface PassFilters {
  platform?: string;
  status?: string;
  offer_id?: string;
  page: number;
  limit: number;
}

export const usePasses = (params: PassFilters, enabled = true) => useGeoQuery(["passes", params], async () => pageOf<GeoPass>(await menuGet<unknown>(`${G}/passes`, { ...params }), params.page, params.limit), enabled);

export const usePassStep = () => useGeoMutation(({ id, step }: { id: string; step: "void" | "reactivate" }) => menuSend<GeoPass>("post", `${G}/passes/${id}/${step}`));

export const useVoidPasses = () => useGeoMutation((body: { offer_id?: string; subscriber_id?: string; platform?: Platform }) => menuSend<Record<string, unknown>>("post", `${G}/passes/void`, body));

export const useRefreshPasses = () => useGeoMutation(async () => (await getApiClient().post<Record<string, unknown>>(`${G}/passes/refresh`, {}, { params: { wait: true } })).data);

// ---------- messaging (G1 §5) ----------
export const useMessaging = (enabled = true) => useGeoQuery(["messaging"], () => menuGet<unknown>(`${G}/messaging`), enabled);

export const useSaveMessaging = () => useGeoMutation(({ provider, body }: { provider: MessagingProvider; body: Record<string, unknown> }) => menuSend<unknown>("put", `${G}/messaging/${provider}`, body));

export const useDeactivateMessaging = () => useGeoMutation((provider: MessagingProvider) => menuSend<unknown>("post", `${G}/messaging/${provider}/deactivate`));

export const useTestMessaging = () =>
  useGeoMutation(async ({ provider, to, text }: { provider: MessagingProvider; to: string; text?: string }) => {
    const data = await menuSend<Record<string, unknown>>("post", `${G}/messaging/${provider}/test`, { to, ...(text ? { text } : {}) });
    const outcome = (data?.outcome ?? data ?? {}) as SendOutcome;

    return outcome;
  });

export const useTestSends = (enabled = true) => useGeoQuery(["test-sends"], async () => listOf<TestSend>(await menuGet<unknown>(`${G}/test-sends`)), enabled);

// ---------- subscribers & reports (§5.5) ----------
export interface SubscriberFilters {
  q?: string;
  purpose?: string;
  page: number;
  limit: number;
}

export const useSubscribers = (params: SubscriberFilters) => useGeoQuery(["subscribers", params], async () => pageOf<Subscriber>(await menuGet<unknown>(`${G}/subscribers`, { ...params }), params.page, params.limit));

export const useSubscriber = (id: string | null) => useGeoQuery(["subscriber", id], () => menuGet<Subscriber>(`${G}/subscribers/${id}`), Boolean(id));

export const useWithdrawSubscriber = () => useGeoMutation(({ id, reason }: { id: string; reason: string }) => menuSend<unknown>("post", `${G}/subscribers/${id}/withdraw`, { reason }));

export const useEraseSubscriber = () => useGeoMutation((id: string) => menuSend<unknown>("delete", `${G}/subscribers/${id}`));

export interface ReportFilters {
  from?: string;
  to?: string;
  branch_id?: string;
  offer_id?: string;
}

export const useGeoReport = (params: ReportFilters, enabled = true) => useGeoQuery(["report", params], () => menuGet<unknown>(`${G}/report`, { ...params }), enabled);

export const usePings = (params: ReportFilters & { result?: string; page: number; limit: number }, enabled = true) =>
  useGeoQuery(["pings", params], async () => pageOf<Ping>(await menuGet<unknown>(`${G}/pings`, { ...params }), params.page, params.limit), enabled);
