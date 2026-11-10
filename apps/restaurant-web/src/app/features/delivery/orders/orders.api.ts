import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  menuSend,
} from "../../menu/menu-common";

import {
  boardOrders,
  listOf,
  mapCandidates,
  mapDispatchBoard,
  mapOrder,
  mapOrders,
  mapSuggestions,
  totalOf,
} from "./orders-logic";

import type {
  Candidate,
  CreateOrderBody,
  DeliveryOrder,
  DispatchBoard,
  FailDecision,
  OrderListParams,
  OrderStatus,
  Suggestion,
} from "./orders.types";

/*
 * ==========================================
 * DELIVERY ORDERS API (D1_DLV §2–§3)
 * ==========================================
 */
const api = () => getApiClient();

const BASE = "/delivery";

const clean = (params: Record<string, unknown>) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ""));

export async function listOrders(params: OrderListParams): Promise<{ items: DeliveryOrder[]; total: number }> {
  const { data } = await api().get<unknown>(`${BASE}/orders`, {
    params: clean({ branch_id: params.branchId, status: params.status, driver_id: params.driverId, from: params.from, to: params.to, page: params.page, limit: params.limit }),
  });
  const items = mapOrders(data);

  return { items, total: totalOf(data, items.length) };
}

export async function getOrderBoard(branchId?: string): Promise<DeliveryOrder[]> {
  const { data } = await api().get<unknown>(`${BASE}/orders/board`, { params: clean({ branch_id: branchId }) });

  return boardOrders(data);
}

export async function getOrder(id: string): Promise<DeliveryOrder> {
  const { data } = await api().get<unknown>(`${BASE}/orders/${id}`);

  return mapOrder(data);
}

export async function createOrder(body: CreateOrderBody, key: string): Promise<DeliveryOrder> {
  const { data } = await api().post<unknown>(`${BASE}/orders`, body, { headers: { [IDEMPOTENCY_HEADER]: key } });

  return mapOrder(data);
}

const action = async (id: string, name: string, body: Record<string, unknown>) => {
  const { data } = await api().post<unknown>(`${BASE}/orders/${id}/actions/${name}`, body);

  return mapOrder(data);
};

export const transitionOrder = (id: string, to: OrderStatus, extra: { reason?: string; cash_collected?: string } = {}) => action(id, "transition", clean({ to, ...extra }));

export const forceStatus = (id: string, to: OrderStatus, reason: string) => action(id, "force-status", { to, reason });

export const failOrder = (id: string, reasonCode: string, note?: string) => action(id, "fail", clean({ reason_code: reasonCode, note }));

export const decideOrder = (id: string, decision: FailDecision) => action(id, "decide", { decision });

export const cancelOrder = (id: string, reason: string) => action(id, "cancel", { reason });

export const adjustPromise = (id: string, addMinutes: number, reason: string) => action(id, "adjust-promise", { add_minutes: addMinutes, reason });

/*
 * PATCH → Idempotency-Key through menuSend.
 */
export async function changeAddress(id: string, address: { line1: string; area?: string; lat: number; lng: number }): Promise<DeliveryOrder> {
  return mapOrder(await menuSend<unknown>("patch", `${BASE}/orders/${id}/address`, { address }));
}

// ---------- dispatch ----------
export async function getDispatchBoard(branchId?: string): Promise<DispatchBoard> {
  const { data } = await api().get<unknown>(`${BASE}/dispatch/board`, { params: clean({ branch_id: branchId }) });

  return mapDispatchBoard(data);
}

export async function getSuggestions(branchId: string): Promise<Suggestion[]> {
  const { data } = await api().get<unknown>(`${BASE}/dispatch/suggestions`, { params: { branch_id: branchId } });

  return mapSuggestions(data);
}

export async function getCandidates(orderId: string): Promise<Candidate[]> {
  const { data } = await api().get<unknown>(`${BASE}/dispatch/orders/${orderId}/candidates`);

  return mapCandidates(data);
}

export async function assignDriver(orderId: string, driverId: string): Promise<void> {
  await api().post(`${BASE}/dispatch/assign`, { order_id: orderId, driver_id: driverId });
}

export async function createTrip(driverId: string, orderIds: string[]): Promise<void> {
  await api().post(`${BASE}/dispatch/trips`, { driver_id: driverId, order_ids: orderIds });
}

export async function unassignOrder(orderId: string): Promise<void> {
  await api().post(`${BASE}/dispatch/orders/${orderId}/unassign`, {});
}

export async function rejectOrder(orderId: string, reason: string): Promise<void> {
  await api().post(`${BASE}/dispatch/orders/${orderId}/reject`, { reason });
}

// ---------- customer (CRM) for the create form ----------
export interface CustomerHit {
  id: string;
  name: string;
  phone: string;
  addresses: { id: string; label: string; line: string; located: boolean }[];
}

/*
 * GET /customers/lookup: 404 = nobody has
 * this phone (not an error here).
 */
export async function findCustomer(phone: string): Promise<CustomerHit | null> {
  let customer: Record<string, unknown>;

  try {
    const { data } = await api().get<Record<string, unknown>>("/customers/lookup", { params: { phone } });

    customer = data ?? {};
  } catch (error) {
    if (toApiError(error).status === 404) return null;

    throw error;
  }

  const id = String(customer.id ?? "");

  if (!id) return null;

  const { data: rows } = await api().get<unknown>(`/customers/${id}/addresses`);

  return {
    id,
    name: String(customer.name ?? ""),
    phone: String(customer.phone ?? phone),
    addresses: listOf(rows).map((raw) => {
      const row = (raw ?? {}) as Record<string, unknown>;

      return {
        id: String(row.id ?? ""),
        label: String(row.label ?? ""),
        line: [row.line1, row.area, row.city].filter(Boolean).join("، "),
        located: row.latitude !== null && row.latitude !== undefined && row.latitude !== "",
      };
    }),
  };
}
