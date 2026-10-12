import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  PageDto,
  Paged,
} from "../attendance/attendance.types";

import {
  mapCandidate,
  mapSwap,
} from "./swap-logic";

import type {
  CreateSwapRequestDto,
  ShiftSwap,
  ShiftSwapDto,
  SwapCandidate,
  SwapCandidatesDto,
  SwapStatus,
} from "./swaps.types";

/*
 * ==========================================
 * SHIFT SWAPS API (HR v1.2 §4)
 * ==========================================
 *
 *   POST /hr/shift-swap-requests                               hr.shift_swap.create
 *   GET  /hr/shift-swap-requests/candidates?shift_assignment_id= hr.shift_swap.create (colleagues + their next 14 days)
 *   GET  /hr/me/shift-swap-requests                            hr.shift_swap.create (mine + sent to me)
 *   GET  /hr/shift-swap-requests                               hr.shift_swap.approve
 *   POST /hr/shift-swap-requests/:id/actions/approve-peer      hr.shift_swap.create (the colleague)
 *   POST /hr/shift-swap-requests/:id/actions/approve-manager   hr.shift_swap.approve
 *   POST /hr/shift-swap-requests/:id/actions/reject            hr.shift_swap.create ({ reason })
 *   POST /hr/shift-swap-requests/:id/actions/cancel            hr.shift_swap.create (the requester)
 */
export interface SwapListParams {
  branchId?: string;
  status?: SwapStatus;
  page: number;
  limit: number;
}

const params = (p: SwapListParams) => ({ branch_id: p.branchId, status: p.status, page: p.page, limit: p.limit });

const paged = (data: PageDto<ShiftSwapDto>): Paged<ShiftSwap> => ({ items: data.items.map(mapSwap), total: data.total });

export async function createSwap(body: CreateSwapRequestDto): Promise<ShiftSwap> {
  const { data } = await getApiClient().post<ShiftSwapDto>("/hr/shift-swap-requests", body);

  return mapSwap(data);
}

export async function listMySwaps(p: SwapListParams): Promise<Paged<ShiftSwap>> {
  const { data } = await getApiClient().get<PageDto<ShiftSwapDto>>("/hr/me/shift-swap-requests", { params: params(p) });

  return paged(data);
}

export async function listSwaps(p: SwapListParams): Promise<Paged<ShiftSwap>> {
  const { data } = await getApiClient().get<PageDto<ShiftSwapDto>>("/hr/shift-swap-requests", { params: params(p) });

  return paged(data);
}

export type SwapAction = "approve-peer" | "approve-manager" | "reject" | "cancel";

export async function swapAction(id: string, action: SwapAction, reason?: string): Promise<ShiftSwap> {
  const { data } = await getApiClient().post<ShiftSwapDto>(
    `/hr/shift-swap-requests/${id}/actions/${action}`,
    action === "reject" ? { reason } : undefined,
  );

  return mapSwap(data);
}

/*
 * Who I can ask for this shift of mine.
 * 403 NOT_YOUR_SHIFT · 404 SHIFT_ASSIGNMENT_NOT_FOUND.
 */
export async function listSwapCandidates(shiftAssignmentId: string): Promise<SwapCandidate[]> {
  const { data } = await getApiClient().get<SwapCandidatesDto>("/hr/shift-swap-requests/candidates", {
    params: { shift_assignment_id: shiftAssignmentId },
  });

  return (data.candidates ?? []).map(mapCandidate);
}
