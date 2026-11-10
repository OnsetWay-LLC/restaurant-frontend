import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  mapGeocode,
  mapProofStatus,
  mapProofs,
  mapTrackingLink,
} from "./orders-logic";

import type {
  GeocodeReply,
  Proof,
  ProofStatus,
  TrackingLink,
} from "./orders.types";

/*
 * ==========================================
 * MAP CALLS USED BY A DELIVERY ORDER (D2_MAP)
 * ==========================================
 *
 * §2 geocode (the address field), §5 the
 * customer's tracking link, §6 proof of
 * delivery.
 */
const api = () => getApiClient();

export async function geocode(query: string): Promise<GeocodeReply> {
  const { data } = await api().get<unknown>("/map/geocode", { params: { q: query, limit: 5 } });

  return mapGeocode(data);
}

/*
 * 404 = no link yet.
 */
export async function getTrackingLink(orderId: string): Promise<TrackingLink | null> {
  try {
    const { data } = await api().get<unknown>(`/map/tracking-links/${orderId}`);

    return mapTrackingLink(data);
  } catch (error) {
    if (toApiError(error).status === 404) return null;

    throw error;
  }
}

export async function createTrackingLink(body: { delivery_order_id: string; branch_id: string; driver_id?: string; order_ref?: string; status?: string; dest_lat?: number; dest_lng?: number }): Promise<TrackingLink | null> {
  const { data } = await api().post<unknown>("/map/tracking-links", body);

  return mapTrackingLink(data);
}

export async function closeTrackingLink(orderId: string, status: "delivered" | "cancelled" | "failed" | "returned"): Promise<void> {
  await api().post(`/map/tracking-links/${orderId}/close`, { status });
}

export async function getProofStatus(orderId: string, branchId: string): Promise<ProofStatus> {
  const { data } = await api().get<unknown>(`/map/delivery-proofs/${orderId}/status`, { params: { branch_id: branchId } });

  return mapProofStatus(data);
}

export async function listProofs(orderId: string): Promise<Proof[]> {
  const { data } = await api().get<unknown>(`/map/delivery-proofs/${orderId}`);

  return mapProofs(data);
}

export async function issueOtp(body: { delivery_order_id: string; branch_id: string; phone: string }): Promise<void> {
  await api().post("/map/delivery-proofs/otp/issue", body);
}

export async function verifyOtp(body: { delivery_order_id: string; code: string }): Promise<void> {
  await api().post("/map/delivery-proofs/otp/verify", body);
}

/*
 * The photo / signature needs the token: read
 * it as a blob, show it from an object URL.
 */
export async function proofFileUrl(orderId: string, proofId: string): Promise<string> {
  const { data } = await api().get<Blob>(`/map/delivery-proofs/${orderId}/file/${proofId}`, { responseType: "blob" });

  return URL.createObjectURL(data);
}
