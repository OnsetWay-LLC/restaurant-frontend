import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  useApproval,
} from "./approval-context";

import {
  getOrder,
  heartbeatOrder,
  listPayments,
  lockOrder,
  unlockOrder,
  type Approval,
} from "./pos-api";

import {
  errorCode,
  showError,
} from "./pos-errors";

import {
  isActiveOrder,
} from "./pos-logic";

import {
  isLocalId,
} from "./offline/outbox";

import type {
  OrderDetail,
  PaymentsReply,
} from "./pos-types";

/*
 * ==========================================
 * ONE ORDER ON SCREEN
 * ==========================================
 *
 * - the order and its payments (cached)
 * - the 30 s lock (§4.3): lock on open,
 *   heartbeat every 12 s, release on leave;
 *   someone else's lock → read-only notice
 * - run(): a change with busy state, manager
 *   approval when asked, error toast, and the
 *   returned Order Detail put in the cache
 */
export const orderKey = (orderId: string | null) => ["pos", "order", orderId] as const;

export const paymentsKey = (orderId: string | null) => ["pos", "payments", orderId] as const;

const HEARTBEAT_MS = 12_000;

export interface RunOptions<T> {
  onResult?: (result: T) => void;
  quiet?: boolean;

  /*
   * Handle a failure yourself; return true to
   * skip the standard error toast.
   */
  onError?: (error: unknown) => boolean;
}

export function useOrder(orderId: string | null) {
  const queryClient = useQueryClient();
  const approve = useApproval();
  const [busy, setBusy] = useState<string | null>(null);
  const [lockedByOther, setLockedByOther] = useState(false);

  const orderQuery = useQuery({
    queryKey: orderKey(orderId),
    queryFn: () => getOrder(orderId!),
    enabled: Boolean(orderId) && !isLocalId(orderId),
    staleTime: 5_000,
  });

  const paymentsQuery = useQuery({
    queryKey: paymentsKey(orderId),
    queryFn: () => listPayments(orderId!),
    enabled: Boolean(orderId) && !isLocalId(orderId),
    staleTime: 5_000,
  });

  const order = orderQuery.data ?? null;
  const lockable = Boolean(order && isActiveOrder(order.status) && !isLocalId(order.id));

  useEffect(() => {
    if (!orderId || !lockable) return;

    let stop = false;

    const onLockError = (error: unknown) => {
      if (stop) return;

      if (errorCode(error) === "ORDER_LOCKED") {
        setLockedByOther(true);
      }
    };

    lockOrder(orderId)
      .then(() => !stop && setLockedByOther(false))
      .catch(onLockError);

    const timer = window.setInterval(() => {
      heartbeatOrder(orderId)
        .then(() => !stop && setLockedByOther(false))
        .catch((error) => {
          if (errorCode(error) === "ORDER_LOCKED") {
            // someone else holds it: try to take it once it expires
            lockOrder(orderId)
              .then(() => !stop && setLockedByOther(false))
              .catch(onLockError);
          }
        });
    }, HEARTBEAT_MS);

    return () => {
      stop = true;
      window.clearInterval(timer);
      setLockedByOther(false);
      void unlockOrder(orderId).catch(() => undefined);
    };
  }, [orderId, lockable]);

  const apply = useCallback(
    (detail: OrderDetail) => {
      queryClient.setQueryData(orderKey(detail.id), detail);
      void queryClient.invalidateQueries({ queryKey: ["pos", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["pos", "floor"] });
    },
    [queryClient],
  );

  const setPayments = useCallback((id: string, reply: PaymentsReply) => queryClient.setQueryData(paymentsKey(id), reply), [queryClient]);

  /*
   * Runs a change. Returns the result, or
   * null when it failed (the toast is shown).
   */
  const run = useCallback(
    async <T>(key: string, action: (approval?: Approval) => Promise<T>, options: RunOptions<T> = {}): Promise<T | null> => {
      setBusy(key);

      try {
        const result = await approve(action);
        const detail = result as unknown as Partial<OrderDetail>;

        if (detail && typeof detail === "object" && "lines" in detail && "status" in detail) {
          apply(result as unknown as OrderDetail);
        }

        options.onResult?.(result);

        return result;
      } catch (error) {
        if (errorCode(error) === "ORDER_LOCKED") {
          setLockedByOther(true);
        }

        if (!options.quiet && !options.onError?.(error)) {
          showError(error);
        }

        if (errorCode(error) === "POS_TOTAL_CHANGED" || errorCode(error) === "POS_ORDER_HAS_PAYMENTS") {
          void orderQuery.refetch();
        }

        /*
         * P1 §1: a payment that couldn't send the
         * unsent items (no stock) took nothing and
         * the order stays open; a close with unsent
         * items was refused — show it as it is.
         */
        if (errorCode(error) === "INSUFFICIENT_STOCK" || errorCode(error) === "POS_UNSENT_LINES") {
          void orderQuery.refetch();
          void paymentsQuery.refetch();
        }

        return null;
      } finally {
        setBusy(null);
      }
    },
    [apply, approve, orderQuery, paymentsQuery],
  );

  return {
    order,
    loading: orderQuery.isLoading,
    failed: orderQuery.isError,
    payments: paymentsQuery.data ?? null,
    refetchPayments: paymentsQuery.refetch,
    refetch: orderQuery.refetch,
    apply,
    setPayments,
    run,
    busy,
    lockedByOther,
  };
}
