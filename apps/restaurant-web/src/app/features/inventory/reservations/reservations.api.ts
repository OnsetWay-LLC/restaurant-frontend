import {
  getApiClient,
} from "@onsetway/api-client";

import {
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  mapAtpRow,
  mapReservation,
} from "./reservation-logic";

import type {
  AtpRow,
  AtpRowDto,
  CreateReservationDto,
  Reservation,
  ReservationAction,
  ReservationDto,
  ReservationListParams,
} from "./reservations.types";

/*
 * ==========================================
 * RESERVATIONS API (W4 §7)
 * ==========================================
 *
 *   POST /inventory/reservations                 inv.reservation.create (any)
 *   GET  /inventory/reservations?item_id&warehouse_id&status&source_type
 *                                                inv.reservation.view (≤ 500)
 *   GET  /inventory/reservations/:id             inv.reservation.view
 *   POST /inventory/reservations/:id/release     inv.reservation.manage
 *   POST /inventory/reservations/:id/consume     inv.reservation.manage
 *   GET  /inventory/available-to-promise?item_id&warehouse_id?
 *
 * Holding / releasing / consuming send an
 * Idempotency-Key (one per opening).
 */
const listOf = <T>(data: T[] | { items: T[] }): T[] => (Array.isArray(data) ? data : (data.items ?? []));

export async function listReservations(params: ReservationListParams): Promise<Reservation[]> {
  const { data } = await getApiClient().get<ReservationDto[] | { items: ReservationDto[] }>("/inventory/reservations", {
    params: {
      item_id: params.itemId,
      warehouse_id: params.warehouseId,
      status: params.status,
      source_type: params.sourceType,
    },
  });

  return listOf(data).map(mapReservation);
}

export async function getReservation(reservationId: string): Promise<Reservation> {
  const { data } = await getApiClient().get<ReservationDto>(`/inventory/reservations/${reservationId}`);

  return mapReservation(data);
}

export async function createReservation(body: CreateReservationDto, idempotencyKey: string): Promise<Reservation> {
  const { data } = await getApiClient().post<ReservationDto>("/inventory/reservations", body, {
    headers: { [IDEMPOTENCY_HEADER]: idempotencyKey },
  });

  return mapReservation(data);
}

export async function reservationAction(
  reservationId: string,
  action: ReservationAction,
  body: { qty?: number },
  idempotencyKey: string,
): Promise<Reservation | null> {
  const { data } = await getApiClient().post<ReservationDto | null>(
    `/inventory/reservations/${reservationId}/${action}`,
    body,
    { headers: { [IDEMPOTENCY_HEADER]: idempotencyKey } },
  );

  return data && data.id ? mapReservation(data) : null;
}

export async function getAvailableToPromise(params: { itemId: string; warehouseId?: string }): Promise<AtpRow[]> {
  const { data } = await getApiClient().get<AtpRowDto[] | { items: AtpRowDto[] }>("/inventory/available-to-promise", {
    params: { item_id: params.itemId, warehouse_id: params.warehouseId },
  });

  return listOf(data).map(mapAtpRow);
}
