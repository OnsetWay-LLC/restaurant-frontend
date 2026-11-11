import {
  getApiClient,
} from "@onsetway/api-client";

import {
  isNetworkFailure,
  markNetworkDown,
  markNetworkUp,
} from "../offline/sync-store";

/*
 * ==========================================
 * POS PROMOTIONS — requests (PRM §3, §4)
 * ==========================================
 *
 * Like the rest of the POS: an answer says the
 * network is up, no answer says it's down.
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

export const listApplications = (orderId: string) => watched(async () => (await getApiClient().get<unknown>(`/orders/${orderId}/promotion-applications`)).data);

/*
 * Works the promotions out on the order and
 * keeps them as pending until the bill.
 */
export const applyPromotions = (orderId: string, body: { coupon_codes: string[]; payment_method?: string }) =>
  watched(async () => (await getApiClient().post<unknown>(`/orders/${orderId}/promotion-applications/apply`, body)).data);

/*
 * reserve: true holds a one-use code for this
 * order for a few minutes.
 */
export const validateCoupon = (body: { code: string; branch_id: string; order_id: string; customer_id?: string; channel?: string; reserve?: boolean }) =>
  watched(async () => (await getApiClient().post<unknown>("/coupons/validate", body)).data);

/*
 * §3: room left under the order's total
 * discount cap — asked before a manual
 * discount.
 */
export const getDiscountCapacity = (orderId: string) => watched(async () => (await getApiClient().get<unknown>("/promotions/discount-capacity", { params: { order_id: orderId } })).data);
