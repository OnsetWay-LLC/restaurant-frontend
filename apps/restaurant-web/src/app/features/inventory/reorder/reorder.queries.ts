import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  stockKeys,
} from "../stock/stock.queries";

import {
  getReorderPolicy,
  listReorderAlerts,
  setReorderPolicy,
} from "./reorder.api";

import type {
  ReorderAlertParams,
  ReorderPolicyRequestDto,
} from "./reorder.types";

/*
 * Under ["inventory", "stock"]: every
 * movement re-checks the levels (§3.2), so
 * the alerts and an item's branch table
 * refresh with the stock screens.
 */
export const reorderKeys = {
  all: [...stockKeys.all, "reorder"] as const,
  policy: (itemId: string) => [...stockKeys.all, "reorder", "policy", itemId] as const,
  alerts: (params: ReorderAlertParams) => [...stockKeys.all, "reorder", "alerts", params] as const,
};

export function useReorderPolicy(itemId: string, enabled = true) {
  return useQuery({
    queryKey: reorderKeys.policy(itemId),
    queryFn: () => getReorderPolicy(itemId),
    enabled: enabled && Boolean(itemId),
  });
}

/*
 * Changing the level re-checks every branch
 * at once (opens / closes alerts).
 */
export function useSetReorderPolicy(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: ReorderPolicyRequestDto) => setReorderPolicy(itemId, body),
    onSuccess: (policy) => {
      queryClient.setQueryData(reorderKeys.policy(itemId), policy);

      return queryClient.invalidateQueries({ queryKey: reorderKeys.all });
    },
  });
}

export function useReorderAlerts(params: ReorderAlertParams, enabled = true) {
  return useQuery({
    queryKey: reorderKeys.alerts(params),
    queryFn: () => listReorderAlerts(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * Open alerts count (limit 1) — tab / badge.
 */
export function useOpenAlertCount(enabled = true) {
  const params: ReorderAlertParams = {
    page: 1,
    limit: 1,
    status: "open",
  };

  return useQuery({
    queryKey: reorderKeys.alerts(params),
    queryFn: () => listReorderAlerts(params),
    select: (data) => data.total,
    enabled,
  });
}
