import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

import {
  listOf,
  pageOf,
} from "../pos/pos-logic";

import {
  readAuditRow,
  readConsentInfo,
} from "./crm-logic";

import type {
  CustomerValues,
  DsarStatus,
  DsarType,
  Gender,
  Health,
  OccasionType,
  PreferenceType,
  SegmentRules,
  Severity,
} from "./crm-logic";

/*
 * ==========================================
 * CRM — SHARED (CRM C2 + completion v1.0)
 * ==========================================
 *
 * One customer file for the whole restaurant.
 * Queries live under ["crm", …]; every write
 * refreshes them.
 */
export const CRM = {
  customerView: "crm.customer.view",
  customerCreate: "crm.customer.create",
  customerUpdate: "crm.customer.update",
  changePhone: "crm.customer.change-phone",
  merge: "crm.customer.merge",
  preferenceView: "crm.preference.view",
  preferenceManage: "crm.preference.manage",
  vipView: "crm.vip.view",
  vipConfigure: "crm.vip.configure",
  vipOverride: "crm.vip.override",
  visitView: "crm.visit.view",
  visitCreate: "crm.visit.create",
  addressView: "crm.address.view",
  addressManage: "crm.address.manage",
  noteView: "crm.note.view",
  noteManage: "crm.note.manage",
  occasionView: "crm.occasion.view",
  occasionManage: "crm.occasion.manage",
  walletView: "crm.wallet.view",
  walletTopup: "crm.wallet.topup",
  walletAdjust: "crm.wallet.adjust",
  segmentView: "crm.segment.view",
  segmentManage: "crm.segment.manage",
  dsarView: "crm.dsar.view",
  dsarManage: "crm.dsar.manage",
  privacyManage: "crm.privacy.manage",
  settingsView: "crm.settings.view",
  settingsConfigure: "crm.settings.configure",
  consentView: "crm.consent.view",
  auditView: "crm.audit.view",
} as const;

// ---------- shapes (§3–§14) ----------
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface CustomerRow {
  id: string;
  phone: string;
  name: string;
  segment_code: Health | null;
  lifetime_orders: number;
  lifetime_spend: string;
  last_order_at: string | null;
  is_blacklisted: boolean;
  anonymized_at: string | null;
  merged_into?: string | null;
}

export interface VipInfo {
  tier_id: string;
  tier_code?: string;
  tier_name: string;
  priority: number;
  effective_from: string | null;
  at_risk_since: string | null;
}

export interface Allergy {
  id: string;
  value: string;
  severity: Severity | null;
}

export interface Customer extends CustomerRow {
  email: string | null;
  dob: string | null;
  gender: Gender | null;
  acquisition_source: string | null;
  first_order_at: string | null;
  churn_risk_score: number | null;
  health_orders_90d?: number | null;
  health_spend_90d?: string | null;
  merged_into: string | null;
  blacklist_reason: string | null;
  consent_recorded_at: string | null;
  consent_source: string | null;
  consent_version: string | null;
  created_at: string;
  updated_at: string;
  vip: VipInfo | null;
  allergies: Allergy[];
  allergy_alert: boolean;
}

export interface Preference {
  id: string;
  preference_type: PreferenceType;
  value: string;
  severity: Severity | null;
  notes: string | null;
  created_at?: string;
}

export interface Address {
  id: string;
  label: string | null;
  line1: string;
  line2: string | null;
  city: string | null;
  area: string | null;
  building: string | null;
  notes: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  is_default: boolean;
}

export interface Note {
  id: string;
  body: string;
  visibility: "all" | "managers";
  is_pinned: boolean;
  created_by_name?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface Occasion {
  id: string;
  occasion_type: OccasionType;
  month: number;
  day: number;
  year: number | null;
  label: string | null;
}

export interface UpcomingOccasion {
  id?: string;
  customer_id: string;
  customer_name: string;
  occasion_type?: OccasionType;
  label: string | null;
  month: number;
  day: number;
  year: number | null;
  next_date: string;
  days_until: number;
}

export interface Visit {
  id: string;
  branch_id: string;
  branch_name?: string | null;
  order_id: string | null;
  channel: string | null;
  party_size: number | null;
  checked_in_at: string;
  checked_out_at: string | null;
  is_voided: boolean;
}

export interface DiscountPolicy {
  discount_type: "percentage" | "amount";
  discount_value: string | number;
  max_discount_amount: string | number | null;
  scope: "whole_order" | "matched_categories";
  stackable: boolean;
}

export interface VipTier {
  id: string;
  tier_code: string;
  name: string;
  min_spend_threshold: string;
  min_visit_count: number;
  evaluation_window_days: number;
  demotion_grace_days: number;
  priority: number;
  is_active: boolean;
  discount_policy: DiscountPolicy | null;
}

/*
 * The history row isn't spelled out in the
 * contract: read defensively.
 */
export interface VipHistoryRow {
  id: string;
  from_tier_name?: string | null;
  to_tier_name?: string | null;
  from_tier_id?: string | null;
  to_tier_id?: string | null;
  tier_name?: string | null;
  tier_id?: string | null;
  change_type?: string | null;
  source?: string | null;
  reason?: string | null;
  changed_by_name?: string | null;
  created_at?: string;
  effective_from?: string;
}

export interface Wallet {
  customer_id: string;
  balance: string;
  currency_decimals?: number;
  funding_by_branch: { branch_id: string; branch_name: string; balance: string }[];
  updated_at: string | null;
}

export interface WalletTx {
  id: string;
  tx_type: string;
  amount: string;
  balance_after: string;
  branch_id: string | null;
  branch_name?: string | null;
  method?: string | null;
  reference?: string | null;
  reason?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface Segment {
  id: string;
  name: string;
  description: string | null;
  rules: SegmentRules | null;
  is_active: boolean;
  last_count?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface SegmentPreview {
  count: number;
  sample: CustomerRow[];
}

export interface Dsar {
  id: string;
  customer_id: string;
  customer_name?: string | null;
  request_type: DsarType;
  status: DsarStatus;
  details: string | null;
  requested_at?: string;
  created_at?: string;
  due_at: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  rejected_at?: string | null;
  rejection_reason?: string | null;
  result?: unknown;
}

export interface RetentionCandidate {
  id: string;
  name: string;
  phone: string;
  last_order_at?: string | null;
  last_activity_at?: string | null;
  lifetime_orders?: number;
  on_account_history?: boolean;
}

export interface CrmSettings {
  retention_months: number;
  auto_anonymize: boolean;
  consent_version: string | null;
  consent_text: string | null;
  health_active_days: number;
  health_regular_days: number;
  health_at_risk_days: number;
  updated_at?: string | null;
}

// ---------- plumbing ----------
const crmGet = menuGet;
const crmSend = menuSend;

function useCrmQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["crm", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useCrmMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["crm"] });
    },
  });
}

/*
 * A branch's name from the user's branches (the
 * reply's own name when given), never its id.
 */
export function useBranchName() {
  const { branches } = useBranchContext();

  return (id: string | null | undefined, fallback?: string | null) => (id ? (branches.find((branch) => branch.id === id)?.name ?? fallback ?? "—") : (fallback ?? "—"));
}

const c = (id: string) => `/customers/${id}`;

// ---------- customers (§3) ----------
export interface CustomerFilters {
  q?: string;
  segment?: string;
  blacklisted?: boolean;
  page?: number;
  limit?: number;
}

export const useCustomerList = (params: CustomerFilters, enabled = true) =>
  useCrmQuery(["customers", params], async () => pageOf<CustomerRow>(await crmGet<unknown>("/customers", { ...params }), params.page, params.limit), enabled);

export const useCustomer = (id: string | undefined) => useCrmQuery(["customer", id], () => crmGet<Customer>(c(id ?? "")), Boolean(id));

/*
 * GET /customers/lookup: 404 = no one has this
 * phone (not an error here).
 */
export const useCustomerLookup = (phone: string, enabled = true) =>
  useCrmQuery(["lookup", phone], async () => {
    try {
      return await crmGet<Customer>("/customers/lookup", { phone });
    } catch (error) {
      if (toApiError(error).status === 404) return null;

      throw error;
    }
  }, Boolean(phone) && enabled);

/*
 * The profile as form values.
 */
export function customerValues(row: Customer): CustomerValues {
  return {
    name: row.name ?? "",
    phone: row.phone ?? "",
    email: row.email ?? "",
    dob: row.dob ? row.dob.slice(0, 10) : "",
    gender: row.gender ?? "",
    acquisition_source: row.acquisition_source ?? "",
  };
}

export const useCreateCustomer = () => useCrmMutation((body: Record<string, unknown>) => crmSend<Customer>("post", "/customers", body));

export const useUpdateCustomer = () => useCrmMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => crmSend<Customer>("patch", c(id), body));

export const useMergeCustomer = () =>
  useCrmMutation(({ id, duplicateId, reason }: { id: string; duplicateId: string; reason: string }) => crmSend<unknown>("post", `${c(id)}/actions/merge`, { duplicate_id: duplicateId, reason }));

// ---------- preferences (§4) ----------
export const usePreferences = (id: string, enabled = true) => useCrmQuery(["preferences", id], async () => listOf<Preference>(await crmGet<unknown>(`${c(id)}/preferences`)), enabled);

export const useAddPreference = () => useCrmMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => crmSend<Preference>("post", `${c(id)}/preferences`, body));

export const useUpdatePreference = () =>
  useCrmMutation(({ id, prefId, body }: { id: string; prefId: string; body: Record<string, unknown> }) => crmSend<Preference>("patch", `${c(id)}/preferences/${prefId}`, body));

export const useDeletePreference = () => useCrmMutation(({ id, prefId }: { id: string; prefId: string }) => crmSend<void>("delete", `${c(id)}/preferences/${prefId}`));

// ---------- addresses (§5) ----------
export const useAddresses = (id: string, enabled = true) => useCrmQuery(["addresses", id], async () => listOf<Address>(await crmGet<unknown>(`${c(id)}/addresses`)), enabled);

export const useSaveAddress = () =>
  useCrmMutation(({ id, addressId, body }: { id: string; addressId?: string; body: Record<string, unknown> }) =>
    addressId ? crmSend<Address>("patch", `${c(id)}/addresses/${addressId}`, body) : crmSend<Address>("post", `${c(id)}/addresses`, body));

export const useDeleteAddress = () => useCrmMutation(({ id, addressId }: { id: string; addressId: string }) => crmSend<void>("delete", `${c(id)}/addresses/${addressId}`));

// ---------- notes (§6) ----------
export const useNotes = (id: string, enabled = true) => useCrmQuery(["notes", id], async () => listOf<Note>(await crmGet<unknown>(`${c(id)}/notes`)), enabled);

export const useSaveNote = () =>
  useCrmMutation(({ id, noteId, body }: { id: string; noteId?: string; body: Record<string, unknown> }) =>
    noteId ? crmSend<Note>("patch", `${c(id)}/notes/${noteId}`, body) : crmSend<Note>("post", `${c(id)}/notes`, body));

export const useDeleteNote = () => useCrmMutation(({ id, noteId }: { id: string; noteId: string }) => crmSend<void>("delete", `${c(id)}/notes/${noteId}`));

// ---------- occasions (§7) ----------
export const useOccasions = (id: string, enabled = true) => useCrmQuery(["occasions", id], async () => listOf<Occasion>(await crmGet<unknown>(`${c(id)}/occasions`)), enabled);

export const useAddOccasion = () => useCrmMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => crmSend<Occasion>("post", `${c(id)}/occasions`, body));

export const useDeleteOccasion = () => useCrmMutation(({ id, occasionId }: { id: string; occasionId: string }) => crmSend<void>("delete", `${c(id)}/occasions/${occasionId}`));

export const useUpcomingOccasions = (params: { days: number; occasion_type?: string }) =>
  useCrmQuery(["upcoming", params], async () => {
    const data = await crmGet<{ days?: number; items?: unknown }>("/crm/occasions/upcoming", params);

    return { days: data?.days ?? params.days, items: listOf<UpcomingOccasion>(data) };
  });

// ---------- visits (§8) ----------
export const useVisits = (id: string, params: { branch_id?: string; page: number; limit: number }, enabled = true) =>
  useCrmQuery(["visits", id, params], async () => pageOf<Visit>(await crmGet<unknown>(`${c(id)}/visits`, params), params.page, params.limit), enabled);

export const useAddVisit = () => useCrmMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => crmSend<Visit>("post", `${c(id)}/visits`, body));

// ---------- VIP (§9) ----------
export const useVipTiers = (enabled = true) => useCrmQuery(["vip-tiers"], async () => listOf<VipTier>(await crmGet<unknown>("/customers/vip-tiers", { include_inactive: true })), enabled);

export const useSaveTier = () =>
  useCrmMutation(({ tierId, body }: { tierId?: string; body: Record<string, unknown> }) =>
    tierId ? crmSend<VipTier>("patch", `/customers/vip-tiers/${tierId}`, body) : crmSend<VipTier>("post", "/customers/vip-tiers", body));

export const useSavePolicy = () => useCrmMutation(({ tierId, body }: { tierId: string; body: Record<string, unknown> }) => crmSend<DiscountPolicy>("put", `/customers/vip-tiers/${tierId}/discount-policy`, body));

export const useDeletePolicy = () => useCrmMutation((tierId: string) => crmSend<void>("delete", `/customers/vip-tiers/${tierId}/discount-policy`));

export const useVipStatus = (id: string, enabled = true) => useCrmQuery(["vip-status", id], () => crmGet<{ customer_id: string; vip: VipInfo | null }>(`${c(id)}/vip-status`), enabled);

export const useVipHistory = (id: string, params: { page: number; limit: number }, enabled = true) =>
  useCrmQuery(["vip-history", id, params], async () => pageOf<VipHistoryRow>(await crmGet<unknown>(`${c(id)}/vip-status/history`, params), params.page, params.limit), enabled);

export const useVipOverride = () =>
  useCrmMutation(({ id, tierId, reason }: { id: string; tierId: string | null; reason: string }) => crmSend<unknown>("post", `${c(id)}/vip-status/actions/override`, { tier_id: tierId, reason }));

// ---------- wallet (§10) ----------
export const useWallet = (id: string, enabled = true) =>
  useCrmQuery(["wallet", id], async () => {
    const data = await crmGet<Wallet>(`${c(id)}/wallet`);

    return { ...data, balance: data?.balance ?? "0", funding_by_branch: listOf<Wallet["funding_by_branch"][number]>(data?.funding_by_branch) };
  }, enabled);

export const useWalletTx = (id: string, params: { page: number; limit: number }, enabled = true) =>
  useCrmQuery(["wallet-tx", id, params], async () => pageOf<WalletTx>(await crmGet<unknown>(`${c(id)}/wallet/transactions`, params), params.page, params.limit), enabled);

/*
 * Idempotency-Key is required on both (§0): the
 * sheet keeps one key per attempt.
 */
export const useTopup = () =>
  useCrmMutation(({ id, body, key }: { id: string; body: Record<string, unknown>; key: string }) => crmSend<WalletTx>("post", `${c(id)}/wallet/topups`, body, key));

export const useAdjust = () =>
  useCrmMutation(({ id, body, key }: { id: string; body: Record<string, unknown>; key: string }) => crmSend<WalletTx>("post", `${c(id)}/wallet/adjustments`, body, key));

// ---------- segments (§11) ----------
export const useSegments = () => useCrmQuery(["segments"], async () => listOf<Segment>(await crmGet<unknown>("/crm/segments")));

export const useSegment = (id: string | undefined) => useCrmQuery(["segment", id], () => crmGet<Segment>(`/crm/segments/${id}`), Boolean(id));

export const useSegmentMembers = (id: string, params: { page: number; limit: number }) =>
  useCrmQuery(["segment-members", id, params], async () => pageOf<CustomerRow>(await crmGet<unknown>(`/crm/segments/${id}/members`, params), params.page, params.limit), Boolean(id));

/*
 * A preview writes nothing: nothing to refresh.
 */
export const usePreviewSegment = () =>
  useMutation({
    mutationFn: async (rules: SegmentRules) => {
      const data = await crmSend<{ count?: number; sample?: unknown }>("post", "/crm/segments/preview", { rules });

      return { count: data?.count ?? 0, sample: listOf<CustomerRow>(data?.sample) } satisfies SegmentPreview;
    },
  });

export const useSaveSegment = () =>
  useCrmMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? crmSend<Segment>("patch", `/crm/segments/${id}`, body) : crmSend<Segment>("post", "/crm/segments", body)));

export const useDeleteSegment = () => useCrmMutation((id: string) => crmSend<void>("delete", `/crm/segments/${id}`));

export const useRecalculateHealth = () => useCrmMutation(() => crmSend<{ customers_updated: number; vip_customers_checked: number }>("post", "/crm/health/actions/recalculate"));

// ---------- DSAR and retention (§13) ----------
export const useDsarList = (params: { status?: string; customer_id?: string; page: number; limit: number }) =>
  useCrmQuery(["dsar", params], async () => pageOf<Dsar>(await crmGet<unknown>("/crm/dsar", params), params.page, params.limit));

export const useDsar = (id: string | undefined) => useCrmQuery(["dsar-one", id], () => crmGet<Dsar>(`/crm/dsar/${id}`), Boolean(id));

export const useCreateDsar = () => useCrmMutation((body: { customer_id: string; request_type: DsarType; details?: string }) => crmSend<Dsar>("post", "/crm/dsar", body));

export const useDsarAction = () =>
  useCrmMutation(({ id, action, body }: { id: string; action: "start" | "complete" | "reject"; body?: Record<string, unknown> }) => crmSend<Dsar>("post", `/crm/dsar/${id}/actions/${action}`, body ?? {}));

export const useRetentionCandidates = (limit: number, enabled = true) =>
  useCrmQuery(["retention", limit], async () => {
    const data = await crmGet<{ retention_months?: number; items?: unknown }>("/crm/retention/candidates", { limit });

    return { retention_months: data?.retention_months ?? null, items: listOf<RetentionCandidate>(data) };
  }, enabled);

export const useAnonymize = () =>
  useCrmMutation((customerIds?: string[]) =>
    crmSend<{ anonymized?: number; skipped?: unknown[] }>("post", "/crm/retention/actions/anonymize", customerIds ? { customer_ids: customerIds } : {}));

// ---------- settings (§14) ----------
export const useCrmSettings = (enabled = true) => useCrmQuery(["settings"], () => crmGet<CrmSettings>("/crm/settings"), enabled);

export const useSaveCrmSettings = () => useCrmMutation((body: Record<string, unknown>) => crmSend<CrmSettings>("put", "/crm/settings", body));

// ---------- consent text for the cashier (X1 §7) ----------
export const useCrmConsent = (enabled = true) => useCrmQuery(["consent"], async () => readConsentInfo(await crmGet<unknown>("/crm/consent")), enabled);

// ---------- audit log (X1 §8) ----------
export interface AuditFilters {
  action?: string;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

async function auditPage(path: string, params: Record<string, unknown> & { page: number; limit: number }) {
  const data = pageOf<unknown>(await crmGet<unknown>(path, params), params.page, params.limit);

  return { ...data, items: data.items.map(readAuditRow) };
}

export const useCustomerAudit = (id: string, params: AuditFilters, enabled = true) => useCrmQuery(["audit", id, params], () => auditPage(`${c(id)}/audit`, { ...params }), enabled && Boolean(id));

export const useCrmAudit = (params: AuditFilters & { customer_id?: string }, enabled = true) => useCrmQuery(["audit-all", params], () => auditPage("/crm/audit", { ...params }), enabled);
