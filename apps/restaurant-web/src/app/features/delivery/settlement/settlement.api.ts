import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  menuSend,
} from "../../menu/menu-common";

import {
  cleanParams,
} from "../../purchasing/pur-api";

/*
 * ==========================================
 * SETTLEMENT API (D1_DLV §6–§7)
 * ==========================================
 *
 * Base /delivery. Reads return the raw reply
 * (mapped by the screens with
 * settlement-logic); writes go through
 * menuSend (PATCH/DELETE carry an
 * Idempotency-Key).
 */
const KEY = ["delivery", "settlement"] as const;

export async function dlvGet(path: string, params: Record<string, unknown> = {}): Promise<unknown> {
  const { data } = await getApiClient().get<unknown>(`/delivery/${path}`, { params: cleanParams(params) });

  return data;
}

export const dlvSend = (method: "post" | "put" | "patch" | "delete", path: string, body?: unknown) => menuSend<unknown>(method, `/delivery/${path}`, body);

/*
 * One read; `null` path = not yet (e.g. no
 * row picked).
 */
export function useDlvRead(path: string | null, params: Record<string, unknown> = {}, options: { paged?: boolean } = {}) {
  return useQuery({
    queryKey: [...KEY, path, params],
    queryFn: () => dlvGet(path ?? "", params),
    enabled: Boolean(path),
    placeholderData: options.paged ? keepPreviousData : undefined,
  });
}

/*
 * Any write refreshes every settlement read
 * (and platform orders, whose payout figures
 * move with statements).
 */
export function useDlvWrite<TArgs>(fn: (args: TArgs) => Promise<unknown>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: KEY });
      await client.invalidateQueries({ queryKey: ["delivery", "platform-orders"] });
    },
  });
}

export const useDlvSend = () => useDlvWrite(({ method = "post", path, body }: { method?: "post" | "put" | "patch" | "delete"; path: string; body?: unknown }) => dlvSend(method, path, body));
