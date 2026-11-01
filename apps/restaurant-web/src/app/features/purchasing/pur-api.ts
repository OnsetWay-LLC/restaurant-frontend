import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * PURCHASING — SHARED API PLUMBING (PUR v1.0)
 * ==========================================
 *
 * Every purchasing query lives under
 * ["purchasing", …]: a document that moves
 * (submit, post, receive…) changes the others
 * (an order's progress, a supplier's
 * balance), so any write refreshes the
 * module. Lists are {items, total, page,
 * limit}; amounts are 4-decimal strings.
 */
export interface Page<T> {
  items: T[];
  total: number;
}

/*
 * Drops empty values so the server never
 * sees a parameter it doesn't take.
 */
export function cleanParams(params: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    out[key] = value as string | number | boolean;
  }

  return out;
}

export async function apiGet<T>(path: string, params: Record<string, unknown> = {}): Promise<T> {
  const { data } = await getApiClient().get<T>(path, { params: cleanParams(params) });

  return data;
}

export async function apiSend<T>(method: "post" | "put" | "patch" | "delete", path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
  const client = getApiClient();
  const { data } =
    method === "delete"
      ? await client.delete<T>(path)
      : await client[method]<T>(path, body ?? {}, headers ? { headers } : undefined);

  return data;
}

export function usePurQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["purchasing", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

/*
 * A write that refreshes the whole module —
 * and accounting (every posted purchasing
 * document makes an entry).
 */
export function usePurMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["purchasing"] });
      await client.invalidateQueries({ queryKey: ["accounting"] });
    },
  });
}

/*
 * Amounts in a request: the contract wants
 * strings for payments and JSON numbers for
 * the rest (§0-أ) — the callers pick.
 */
export function toNumber(value: string): number {
  return Number(value.trim().replace(",", "."));
}

export function toAmountString(value: string): string {
  return toNumber(value).toFixed(4);
}

export const DECIMAL = /^\d+([.,]\d{1,4})?$/;
