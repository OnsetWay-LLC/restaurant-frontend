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
  menuGet,
  menuSend,
} from "../menu/menu-common";

import {
  listOf,
  pageOf,
} from "../pos/pos-logic";

import {
  readSettings,
  type AdjustmentStatus,
  type BonusType,
  type CardStatus,
  type ReportKey,
  type RewardType,
} from "./loyalty-logic";

/*
 * ==========================================
 * LOYALTY & GIFT CARDS — SHARED (LOY v1.0)
 * ==========================================
 *
 * Queries live under ["loyalty", …]; every write
 * refreshes them (and the CRM profile, which
 * shows the points tab).
 */
export const LOY = {
  view: "loy.view",
  redeem: "loy.redeem",
  adjust: "loy.adjust",
  settings: "loy.settings",
  reports: "loy.reports",
  tierGrant: "loy.tier.grant",
  rewardManage: "loy.reward.manage",
  cardView: "giftcard.view",
  cardIssue: "giftcard.issue",
  cardPromo: "giftcard.promo",
  cardRedeem: "giftcard.redeem",
  cardReload: "giftcard.reload",
  cardBlock: "giftcard.block",
  cardBatch: "giftcard.batch.manage",
  cardCashRefund: "giftcard.cash_refund",
} as const;

// ---------- shapes ----------
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface HistoryRow {
  id: string;
  changes?: Record<string, unknown> | null;
  reason?: string | null;
  effective_from?: string | null;
  created_at?: string | null;
  created_by_name?: string | null;
  changed_by_name?: string | null;
}

export interface BranchState {
  branch_id: string;
  branch_name?: string | null;
  name?: string | null;
  enabled: boolean;
  accounts_mapped?: boolean | null;
}

export interface CategoryRate {
  id: string;
  category_id: string;
  category_name?: string | null;
  earn_rate: string;
  is_active: boolean;
}

export interface LoyaltyTier {
  id?: string;
  tier_id?: string;
  name?: string | null;
  tier_name?: string | null;
  priority?: number | null;
  earn_multiplier: string | number | null;
  is_active?: boolean;
}

export interface BonusRule {
  id: string;
  bonus_type: BonusType;
  points: number;
  is_active: boolean;
}

export interface Reward {
  id: string;
  name: string;
  description?: string | null;
  points_cost: number;
  reward_type: RewardType;
  menu_item_id?: string | null;
  menu_item_name?: string | null;
  discount_value?: string | null;
  branch_ids?: string[] | null;
  min_tier_id?: string | null;
  min_tier_name?: string | null;
  valid_from?: string | null;
  valid_to?: string | null;
  is_active: boolean;
}

export interface RewardRedemption {
  id: string;
  reward_id?: string;
  reward_name?: string | null;
  customer_id?: string;
  customer_name?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
  points?: number | null;
  points_cost?: number | null;
  status?: string | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  created_at?: string | null;
}

export interface Adjustment {
  id: string;
  customer_id: string;
  customer_name?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
  points: number;
  reason?: string | null;
  status: AdjustmentStatus;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at?: string | null;
  decided_by_name?: string | null;
  decided_at?: string | null;
  decision_note?: string | null;
  note?: string | null;
}

export interface LoyaltyTierInfo {
  tier_id: string;
  tier_code?: string | null;
  name: string;
  source?: string | null;
  valid_until?: string | null;
}

export interface LoyaltySummary {
  customer_id: string;
  name?: string | null;
  enrolled: boolean;
  enrolled_at?: string | null;
  tier: LoyaltyTierInfo | null;
  balance?: number | null;
  negative?: boolean | null;
  available?: number | null;
  next_expiry_at?: string | null;
  expiring_soon?: { within_days: number; points: number } | null;
  value?: string | null;
  lifetime?: { earned?: number; redeemed?: number; expired?: number; adjusted?: number } | null;
  has_pin?: boolean | null;
  blocked?: boolean | null;
}

export interface LoyaltyProgress {
  current_tier?: { name?: string | null } | null;
  next_tier?: { name?: string | null } | null;
  spend?: string | number | null;
  spend_needed?: string | number | null;
  spend_target?: string | number | null;
  visits?: number | null;
  visits_target?: number | null;
  [key: string]: unknown;
}

export interface PointsTx {
  id: string;
  type?: string | null;
  tx_type?: string | null;
  points: number;
  balance_after?: number | null;
  branch_id?: string | null;
  branch_name?: string | null;
  reason?: string | null;
  meta?: { promo_multiplier?: string | number | null; promo_bonus_points?: number | null; promo_codes?: string[] | null } | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface PointsLot {
  id: string;
  points: number;
  remaining?: number | null;
  remaining_points?: number | null;
  earned_at?: string | null;
  created_at?: string | null;
  expires_at?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
  source?: string | null;
}

export interface TierGrant {
  id: string;
  tier_id: string;
  tier_name?: string | null;
  name?: string | null;
  valid_until?: string | null;
  reason?: string | null;
  created_by_name?: string | null;
  created_at?: string | null;
  revoked_at?: string | null;
}

export interface CardType {
  id: string;
  name: string;
  face_value?: string | null;
  min_amount?: string | null;
  max_amount?: string | null;
  validity_months: number;
  reloadable: boolean;
  pin_required: boolean;
  is_active: boolean;
}

export interface CardBatch {
  id: string;
  type_id?: string;
  type_name?: string | null;
  quantity: number;
  created_at?: string | null;
  created_by_name?: string | null;
  status?: string | null;
}

export interface GiftCard {
  id: string;
  masked_number?: string | null;
  card_number?: string | null;
  last4?: string | null;
  status: CardStatus;
  balance: string;
  initial_amount?: string | null;
  currency_code?: string | null;
  expires_at?: string | null;
  type_id?: string | null;
  type_name?: string | null;
  reloadable?: boolean | null;
  has_pin?: boolean | null;
  buyer_name?: string | null;
  recipient_name?: string | null;
  activated_at?: string | null;
  created_at?: string | null;
  blocked_reason?: string | null;
}

export interface CardTx {
  id: string;
  type?: string | null;
  tx_type?: string | null;
  amount: string;
  balance_after?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
  method?: string | null;
  reason?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface CardIssueResult {
  card: GiftCard;
  pin: string | null;
  duplicate?: boolean;
}

export interface CardBalance {
  card_id: string;
  masked_number: string;
  status: CardStatus;
  balance: string;
  currency_code?: string | null;
  expires_at?: string | null;
}

// ---------- plumbing ----------
function useLoyQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["loyalty", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useLoyMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all([client.invalidateQueries({ queryKey: ["loyalty"] }), client.invalidateQueries({ queryKey: ["crm"] })]);
    },
  });
}

type Body = Record<string, unknown>;

const cl = (id: string) => `/customers/${id}/loyalty`;

// ---------- settings & branches (§1) ----------
export const useLoyaltySettings = (enabled = true) => useLoyQuery(["settings"], async () => readSettings(await menuGet<unknown>("/loyalty/settings")), enabled);

export const useSaveLoyaltySettings = () => useLoyMutation((body: Body) => menuSend<unknown>("put", "/loyalty/settings", body));

export const useSettingsHistory = (params: { page: number; limit: number }, enabled = true) =>
  useLoyQuery(["settings-history", params], async () => pageOf<HistoryRow>(await menuGet<unknown>("/loyalty/settings/history", params), params.page, params.limit), enabled);

export const useCancelUpcoming = () => useLoyMutation((id: string) => menuSend<void>("delete", `/loyalty/settings/upcoming/${id}`));

export const useLoyaltyBranches = (enabled = true) => useLoyQuery(["branches"], async () => listOf<BranchState>(await menuGet<unknown>("/loyalty/branches")), enabled);

export const useSetBranch = () => useLoyMutation(({ branchId, enabled }: { branchId: string; enabled: boolean }) => menuSend<BranchState>("put", `/loyalty/branches/${branchId}`, { enabled }));

export const useCategoryRates = () => useLoyQuery(["category-rates"], async () => listOf<CategoryRate>(await menuGet<unknown>("/loyalty/category-rates")));

export const useSaveCategoryRate = () =>
  useLoyMutation(({ id, body }: { id?: string; body: Body }) => (id ? menuSend<CategoryRate>("patch", `/loyalty/category-rates/${id}`, body) : menuSend<CategoryRate>("post", "/loyalty/category-rates", body)));

export const useDeleteCategoryRate = () => useLoyMutation((id: string) => menuSend<void>("delete", `/loyalty/category-rates/${id}`));

export const useLoyaltyTiers = (enabled = true) => useLoyQuery(["tiers"], async () => listOf<LoyaltyTier>(await menuGet<unknown>("/loyalty/tiers")), enabled);

export const useSetMultiplier = () => useLoyMutation(({ tierId, value }: { tierId: string; value: string }) => menuSend<unknown>("put", `/loyalty/tiers/${tierId}/multiplier`, { earn_multiplier: value }));

export const useBonusRules = () => useLoyQuery(["bonus-rules"], async () => listOf<BonusRule>(await menuGet<unknown>("/loyalty/bonus-rules")));

export const useSaveBonusRule = () =>
  useLoyMutation(({ id, body }: { id?: string; body: Body }) => (id ? menuSend<BonusRule>("patch", `/loyalty/bonus-rules/${id}`, body) : menuSend<BonusRule>("post", "/loyalty/bonus-rules", body)));

export const useRunJobs = () => useLoyMutation(() => menuSend<{ skipped?: boolean; message?: string } & Record<string, unknown>>("post", "/loyalty/jobs/actions/run"));

export const useRecomputeAll = () => useLoyMutation((fix: boolean) => menuSend<Record<string, unknown>>("post", `/loyalty/actions/recompute-all?fix=${fix ? "true" : "false"}`));

// ---------- rewards (§2) ----------
export const useRewards = (params: { active?: boolean; page: number; limit: number }, enabled = true) =>
  useLoyQuery(["rewards", params], async () => pageOf<Reward>(await menuGet<unknown>("/loyalty/rewards", params), params.page, params.limit), enabled);

export const useSaveReward = () => useLoyMutation(({ id, body }: { id?: string; body: Body }) => (id ? menuSend<Reward>("patch", `/loyalty/rewards/${id}`, body) : menuSend<Reward>("post", "/loyalty/rewards", body)));

export const useDisableReward = () => useLoyMutation((id: string) => menuSend<void>("delete", `/loyalty/rewards/${id}`));

export const useRedemptions = (params: { customer_id?: string; branch_id?: string; page: number; limit: number }, enabled = true) =>
  useLoyQuery(["redemptions", params], async () => pageOf<RewardRedemption>(await menuGet<unknown>("/loyalty/reward-redemptions", params), params.page, params.limit), enabled);

export const useCancelRedemption = () => useLoyMutation(({ id, reason }: { id: string; reason: string }) => menuSend<unknown>("post", `/loyalty/reward-redemptions/${id}/actions/cancel`, { reason }));

// ---------- customer file (§3) ----------
export const useCustomerLoyalty = (id: string, enabled = true) => useLoyQuery(["customer", id], () => menuGet<LoyaltySummary>(cl(id)), enabled && Boolean(id));

export const useLoyaltyProgress = (id: string, enabled = true) => useLoyQuery(["progress", id], () => menuGet<LoyaltyProgress>(`${cl(id)}/progress`), enabled && Boolean(id));

export const usePointsTx = (id: string, params: { type?: string; from?: string; to?: string; page: number; limit: number }, enabled = true) =>
  useLoyQuery(["tx", id, params], async () => pageOf<PointsTx>(await menuGet<unknown>(`${cl(id)}/transactions`, params), params.page, params.limit), enabled);

export const usePointsLots = (id: string, enabled = true) => useLoyQuery(["lots", id], async () => listOf<PointsLot>(await menuGet<unknown>(`${cl(id)}/lots`)), enabled);

export const useCustomerRewards = (id: string, branchId: string, enabled = true) =>
  useLoyQuery(["customer-rewards", id, branchId], async () => listOf<Reward>(await menuGet<unknown>(`${cl(id)}/rewards`, { branch_id: branchId })), enabled && Boolean(branchId));

export const useEnroll = () => useLoyMutation(({ id, body }: { id: string; body: Body }) => menuSend<unknown>("post", `${cl(id)}/actions/enroll`, body));

export const useUnenroll = () => useLoyMutation(({ id, reason }: { id: string; reason: string }) => menuSend<unknown>("post", `${cl(id)}/actions/unenroll`, { reason }));

/*
 * K (§0): the sheet keeps one key per attempt.
 */
export const useAdjustPoints = () =>
  useLoyMutation(({ id, body, key }: { id: string; body: Body; key: string }) => menuSend<Adjustment | Record<string, unknown>>("post", `${cl(id)}/adjustments`, body, key));

export const useSetPin = () => useLoyMutation(({ id, body }: { id: string; body: Body }) => menuSend<unknown>("put", `${cl(id)}/pin`, body));

export const useClearPin = () => useLoyMutation((id: string) => menuSend<void>("delete", `${cl(id)}/pin`));

export const useRecomputeCustomer = () => useLoyMutation(({ id, fix }: { id: string; fix: boolean }) => menuSend<Record<string, unknown>>("post", `${cl(id)}/actions/recompute?fix=${fix ? "true" : "false"}`));

export const useTierGrants = (id: string, enabled = true) => useLoyQuery(["grants", id], async () => listOf<TierGrant>(await menuGet<unknown>(`${cl(id)}/tier-grants`)), enabled);

export const useGrantTier = () => useLoyMutation(({ id, body }: { id: string; body: Body }) => menuSend<TierGrant>("post", `${cl(id)}/tier-grants`, body));

export const useRevokeGrant = () => useLoyMutation((grantId: string) => menuSend<void>("delete", `/loyalty/tier-grants/${grantId}`));

export const downloadStatement = (id: string, params: { from?: string; to?: string; branch_id?: string }) => downloadFile(`${cl(id)}/statement`, { ...params, format: "csv" }, "loyalty-statement.csv");

// ---------- approvals and lots (§3) ----------
export const useAdjustments = (params: { status?: AdjustmentStatus; page: number; limit: number }, enabled = true) =>
  useLoyQuery(["adjustments", params], async () => pageOf<Adjustment>(await menuGet<unknown>("/loyalty/adjustments", params), params.page, params.limit), enabled);

export const useDecideAdjustment = () =>
  useLoyMutation(({ id, action, note }: { id: string; action: "approve" | "reject"; note?: string }) => menuSend<unknown>("post", `/loyalty/adjustments/${id}/actions/${action}`, note ? { note } : {}));

export const useExtendLot = () => useLoyMutation(({ lotId, body }: { lotId: string; body: Body }) => menuSend<unknown>("post", `/loyalty/lots/${lotId}/actions/extend-expiry`, body));

// ---------- reports (§4) ----------
export const useLoyaltyReport = (report: ReportKey, params: Record<string, unknown>, enabled = true) =>
  useLoyQuery(["report", report, params], () => menuGet<unknown>(`/loyalty/reports/${report}`, { ...params, format: "json" }), enabled);

export const downloadReport = (report: ReportKey, params: Record<string, unknown>) => downloadFile(`/loyalty/reports/${report}`, { ...params, format: "csv" }, `loyalty-${report}.csv`);

// ---------- gift cards (§5) ----------
export const useCardTypes = (activeOnly = false, enabled = true) =>
  useLoyQuery(["card-types", activeOnly], async () => listOf<CardType>(await menuGet<unknown>("/gift-cards/types", activeOnly ? { active: true } : {})), enabled);

export const useSaveCardType = () => useLoyMutation(({ id, body }: { id?: string; body: Body }) => (id ? menuSend<CardType>("patch", `/gift-cards/types/${id}`, body) : menuSend<CardType>("post", "/gift-cards/types", body)));

export const useCardBatches = (params: { page: number; limit: number }, enabled = true) =>
  useLoyQuery(["card-batches", params], async () => pageOf<CardBatch>(await menuGet<unknown>("/gift-cards/batches", params), params.page, params.limit), enabled);

export const useCreateBatch = () => useLoyMutation((body: { type_id: string; quantity: number }) => menuSend<CardBatch>("post", "/gift-cards/batches", body));

export const downloadBatch = (id: string) => downloadFile(`/gift-cards/batches/${id}/export`, {}, "gift-card-batch.csv");

export const useGiftCards = (params: { status?: string; type_id?: string; batch_id?: string; last4?: string; page: number; limit: number }, enabled = true) =>
  useLoyQuery(["cards", params], async () => pageOf<GiftCard>(await menuGet<unknown>("/gift-cards", params), params.page, params.limit), enabled);

export const useGiftCard = (id: string | undefined) => useLoyQuery(["card", id], () => menuGet<GiftCard>(`/gift-cards/${id}`), Boolean(id));

export const useCardTx = (id: string, params: { page: number; limit: number }, enabled = true) =>
  useLoyQuery(["card-tx", id, params], async () => pageOf<CardTx>(await menuGet<unknown>(`/gift-cards/${id}/transactions`, params), params.page, params.limit), enabled);

export const useSellCard = () => useLoyMutation(({ body, key }: { body: Body; key: string }) => menuSend<CardIssueResult>("post", "/gift-cards", body, key));

/*
 * A balance check writes nothing.
 */
export const useCheckBalance = () => useMutation({ mutationFn: (body: { card_number: string; pin?: string }) => menuSend<CardBalance>("post", "/gift-cards/actions/balance", body) });

export type CardAction = "activate" | "reload" | "block" | "unblock" | "void" | "replace" | "cash-refund" | "extend";

/*
 * activate / reload / cash-refund are K (§5.2).
 */
export const useCardAction = () =>
  useLoyMutation(({ id, action, body, key }: { id: string; action: CardAction; body: Body; key?: string }) => menuSend<CardIssueResult>("post", `/gift-cards/${id}/actions/${action}`, body, key));
