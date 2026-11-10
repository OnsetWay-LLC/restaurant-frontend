import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  menuGet,
  menuSend,
} from "../../menu/menu-common";

import {
  rowsOf,
} from "./form-logic";

/*
 * ==========================================
 * PRODUCTION / QUALITY — REQUESTS
 * ==========================================
 *
 * One query hook and one write hook per area
 * (production, planning, quality). Each write
 * refreshes its own area and the ones it
 * touches (stock, recipes). PATCH and DELETE
 * carry an Idempotency-Key (menuSend); a caller
 * may pass its own key for POSTs that take one.
 */
export interface SendArgs {
  method?: "post" | "put" | "patch" | "delete";
  path: string;
  body?: unknown;
  key?: string;
}

export function makeArea(root: string, also: readonly string[] = []) {
  function useAreaQuery<T>(key: readonly unknown[], path: string, params: Record<string, unknown> = {}, enabled = true) {
    return useQuery({
      queryKey: [root, ...key, params],
      queryFn: () => menuGet<T>(path, params),
      enabled,
      placeholderData: keepPreviousData,
    });
  }

  /*
   * A list in whatever shape the server sends
   * (array, { items }, { data }).
   */
  function useAreaList<T>(key: readonly unknown[], path: string, params: Record<string, unknown> = {}, enabled = true) {
    return useQuery({
      queryKey: [root, ...key, "rows", params],
      queryFn: async () => rowsOf<T>(await menuGet<unknown>(path, params)),
      enabled,
      placeholderData: keepPreviousData,
    });
  }

  function useAreaSend<T = unknown>() {
    const client = useQueryClient();

    return useMutation({
      mutationFn: ({ method = "post", path, body, key }: SendArgs) => menuSend<T>(method, path, body, key),
      onSuccess: async () => {
        await Promise.all([root, ...also].map((queryKey) => client.invalidateQueries({ queryKey: [queryKey] })));
      },
    });
  }

  return { useAreaQuery, useAreaList, useAreaSend };
}
