import {
  useQuery,
} from "@tanstack/react-query";

import {
  listOrders,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

/*
 * The branch's latest orders (GET
 * /pos/orders, newest first, no lines).
 */
export function useOrdersList() {
  const pos = usePos();

  return useQuery({
    queryKey: ["pos", "orders", pos.branchId],
    queryFn: () => listOrders(pos.branchId),
    staleTime: 10_000,
    refetchInterval: 15_000,
  });
}
