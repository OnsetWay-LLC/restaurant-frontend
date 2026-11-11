import { getApiClient } from "@onsetway/api-client";

import { isNetworkFailure, markNetworkDown, markNetworkUp } from "../offline/sync-store";

import type { Approval } from "../pos-api";

import type { PaymentResult } from "../pos-types";

import { toBrief, toPreview, type giftPaymentBody, type pointsPaymentBody } from "./loyalty-logic";

import { toRewards, type redeemBody } from "./rewards-logic";

/*
 * ==========================================
 * POS — LOYALTY & GIFT CARD REQUESTS (LOY §2, §3, §5, §6)
 * ==========================================
 *
 * Same session and network watch as pos-api;
 * every write that moves points or money sends
 * an Idempotency-Key (K in the contract).
 */
async function watched<T>(request: () => Promise<T>): Promise<T> {
  try {
    const result = await request();

    markNetworkUp();

    return result;
  } catch (error) {
    if (isNetworkFailure(error)) markNetworkDown();
    else markNetworkUp();

    throw error;
  }
}

const get = <T>(path: string, params?: Record<string, unknown>) => watched(async () => (await getApiClient().get<T>(path, { params })).data);

const post = <T>(path: string, body: unknown, key?: string) => watched(async () => (await getApiClient().post<T>(path, body ?? {}, key ? { headers: { "Idempotency-Key": key } } : undefined)).data);

export const getCustomerLoyalty = async (customerId: string) => toBrief(await get<unknown>(`/customers/${customerId}/loyalty`));

export const previewRedemption = async (body: { customer_id: string; branch_id: string; order_id?: string; bill_remaining?: string; requested_points?: number }) =>
  toPreview(await post<unknown>("/loyalty/actions/preview-redemption", body));

/*
 * §6 (planned): POST /pos/orders/:id/payments
 * with method loyalty_points / gift_card.
 */
export const payWithPoints = (orderId: string, body: ReturnType<typeof pointsPaymentBody>, key: string, approval?: Approval) =>
  post<PaymentResult & { remaining_to_pay?: string }>(`/pos/orders/${orderId}/payments`, { ...body, client_generated_id: key, ...(approval ? { approver_pin: approval.approver_pin } : {}) }, key);

export const payWithGiftCard = (orderId: string, body: ReturnType<typeof giftPaymentBody>, key: string, approval?: Approval) =>
  post<PaymentResult & { remaining_to_pay?: string }>(`/pos/orders/${orderId}/payments`, { ...body, client_generated_id: key, ...(approval ? { approver_pin: approval.approver_pin } : {}) }, key);

export interface CardBalance {
  card_id: string;
  masked_number: string;
  status: string;
  balance: string;
  currency_code?: string | null;
  expires_at?: string | null;
}

export const giftCardBalance = (cardNumber: string, pin?: string) => post<CardBalance>("/gift-cards/actions/balance", { card_number: cardNumber, ...(pin ? { pin } : {}) });

export interface PosCardType {
  id: string;
  name: string;
  face_value?: string | null;
  min_amount?: string | null;
  max_amount?: string | null;
  reloadable: boolean;
  is_active?: boolean;
}

export const listCardTypes = async () => {
  const data = await get<unknown>("/gift-cards/types", { active: true });
  const box = (data && typeof data === "object" ? data : {}) as { items?: unknown };
  const list = Array.isArray(data) ? data : Array.isArray(box.items) ? box.items : [];

  return list as PosCardType[];
};

export interface IssuedCard {
  card: { id: string; card_number?: string | null; masked_number?: string | null; status: string; balance: string; expires_at?: string | null; has_pin?: boolean };
  pin: string | null;
  duplicate?: boolean;
}

/*
 * §6: selling a card from inside an order isn't
 * wired — the counter sells it standalone.
 */
export const sellGiftCard = (body: Record<string, unknown>, key: string) => post<IssuedCard>("/gift-cards", body, key);

export const reloadGiftCard = (cardId: string, body: Record<string, unknown>, key: string) => post<IssuedCard>(`/gift-cards/${cardId}/actions/reload`, body, key);

/*
 * §5.2: a barcode / camera read gives the same
 * answer as the balance check.
 */
export const scanGiftCard = (code: string, pin?: string) => get<CardBalance>(`/gift-cards/scan/${encodeURIComponent(code)}`, pin ? { pin } : undefined);

/*
 * §3: what the customer can buy with their
 * points in this branch (branch_id required).
 */
export const listCustomerRewards = async (customerId: string, branchId: string) => toRewards(await get<unknown>(`/customers/${customerId}/loyalty/rewards`, { branch_id: branchId }));

/*
 * §2 (K): spends the points; the answer
 * carries the reward the POS then applies.
 */
export const redeemReward = (rewardId: string, body: ReturnType<typeof redeemBody>, key: string) => post<unknown>(`/loyalty/rewards/${rewardId}/actions/redeem`, body, key);
