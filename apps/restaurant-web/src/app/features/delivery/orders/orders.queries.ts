import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  adjustPromise,
  assignDriver,
  cancelOrder,
  changeAddress,
  createOrder,
  createTrip,
  decideOrder,
  failOrder,
  findCustomer,
  forceStatus,
  getCandidates,
  getDispatchBoard,
  getOrder,
  getOrderBoard,
  getSuggestions,
  listOrders,
  rejectOrder,
  transitionOrder,
  unassignOrder,
} from "./orders.api";

import {
  closeTrackingLink,
  createTrackingLink,
  geocode,
  getProofStatus,
  getTrackingLink,
  issueOtp,
  listProofs,
  verifyOtp,
} from "./order-map.api";

import type {
  CreateOrderBody,
  FailDecision,
  OrderListParams,
  OrderStatus,
} from "./orders.types";

/*
 * Every write refreshes orders, the board and
 * dispatch (they all show the same orders).
 */
const ROOT = ["delivery", "ops"] as const;

export const orderKeys = {
  list: (params: OrderListParams) => [...ROOT, "orders", params] as const,
  board: (branchId: string) => [...ROOT, "board", branchId] as const,
  one: (id: string) => [...ROOT, "order", id] as const,
  dispatch: (branchId: string) => [...ROOT, "dispatch", branchId] as const,
  suggestions: (branchId: string) => [...ROOT, "suggestions", branchId] as const,
  candidates: (id: string) => [...ROOT, "candidates", id] as const,
  link: (id: string) => [...ROOT, "link", id] as const,
  proof: (id: string) => [...ROOT, "proof", id] as const,
};

/*
 * The board is live: refreshed every 30 s
 * (no stream for orders — D1 §9).
 */
const LIVE_MS = 30_000;

function useOpsMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: ROOT }) });
}

export function useOrders(params: OrderListParams, enabled = true) {
  return useQuery({ queryKey: orderKeys.list(params), queryFn: () => listOrders(params), placeholderData: keepPreviousData, enabled });
}

export function useOrderBoard(branchId: string, enabled = true) {
  return useQuery({ queryKey: orderKeys.board(branchId), queryFn: () => getOrderBoard(branchId || undefined), refetchInterval: LIVE_MS, enabled });
}

export function useOrder(id: string) {
  return useQuery({ queryKey: orderKeys.one(id), queryFn: () => getOrder(id) });
}

export function useCreateOrder() {
  return useOpsMutation(({ body, key }: { body: CreateOrderBody; key: string }) => createOrder(body, key));
}

export function useTransition() {
  return useOpsMutation(({ id, to, reason, cash }: { id: string; to: OrderStatus; reason?: string; cash?: string }) => transitionOrder(id, to, { reason, cash_collected: cash }));
}

export function useForceStatus() {
  return useOpsMutation(({ id, to, reason }: { id: string; to: OrderStatus; reason: string }) => forceStatus(id, to, reason));
}

export function useFailOrder() {
  return useOpsMutation(({ id, reasonCode, note }: { id: string; reasonCode: string; note?: string }) => failOrder(id, reasonCode, note));
}

export function useDecide() {
  return useOpsMutation(({ id, decision }: { id: string; decision: FailDecision }) => decideOrder(id, decision));
}

export function useCancelOrder() {
  return useOpsMutation(({ id, reason }: { id: string; reason: string }) => cancelOrder(id, reason));
}

export function useAdjustPromise() {
  return useOpsMutation(({ id, minutes, reason }: { id: string; minutes: number; reason: string }) => adjustPromise(id, minutes, reason));
}

export function useChangeAddress() {
  return useOpsMutation(({ id, address }: { id: string; address: { line1: string; area?: string; lat: number; lng: number } }) => changeAddress(id, address));
}

// ---------- dispatch ----------
export function useDispatchBoard(branchId: string, enabled = true) {
  return useQuery({ queryKey: orderKeys.dispatch(branchId), queryFn: () => getDispatchBoard(branchId || undefined), refetchInterval: LIVE_MS, enabled });
}

export function useSuggestions(branchId: string, enabled = true) {
  return useQuery({ queryKey: orderKeys.suggestions(branchId), queryFn: () => getSuggestions(branchId), enabled: enabled && Boolean(branchId) });
}

export function useCandidates(orderId: string, enabled = true) {
  return useQuery({ queryKey: orderKeys.candidates(orderId), queryFn: () => getCandidates(orderId), enabled });
}

export function useAssign() {
  return useOpsMutation(({ orderId, driverId }: { orderId: string; driverId: string }) => assignDriver(orderId, driverId));
}

export function useCreateTrip() {
  return useOpsMutation(({ driverId, orderIds }: { driverId: string; orderIds: string[] }) => createTrip(driverId, orderIds));
}

export function useUnassign() {
  return useOpsMutation((orderId: string) => unassignOrder(orderId));
}

export function useRejectOrder() {
  return useOpsMutation(({ orderId, reason }: { orderId: string; reason: string }) => rejectOrder(orderId, reason));
}

// ---------- customer + map ----------
export function useFindCustomer() {
  return useMutation({ mutationFn: (phone: string) => findCustomer(phone) });
}

export function useGeocode() {
  return useMutation({ mutationFn: (query: string) => geocode(query) });
}

export function useTrackingLink(orderId: string, enabled = true) {
  return useQuery({ queryKey: orderKeys.link(orderId), queryFn: () => getTrackingLink(orderId), enabled });
}

export function useCreateTrackingLink() {
  return useOpsMutation((body: Parameters<typeof createTrackingLink>[0]) => createTrackingLink(body));
}

export function useCloseTrackingLink() {
  return useOpsMutation(({ orderId, status }: { orderId: string; status: Parameters<typeof closeTrackingLink>[1] }) => closeTrackingLink(orderId, status));
}

export function useProof(orderId: string, branchId: string, enabled = true) {
  return useQuery({
    queryKey: orderKeys.proof(orderId),
    queryFn: async () => {
      const [status, proofs] = await Promise.all([getProofStatus(orderId, branchId), listProofs(orderId)]);

      return { status, proofs };
    },
    enabled: enabled && Boolean(branchId),
  });
}

export function useIssueOtp() {
  return useMutation({ mutationFn: issueOtp });
}

export function useVerifyOtp() {
  return useOpsMutation(verifyOtp);
}
