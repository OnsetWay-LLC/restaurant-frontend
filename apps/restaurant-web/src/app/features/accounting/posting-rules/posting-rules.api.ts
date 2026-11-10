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
  listOf,
} from "../n7-common";

import type {
  PostingEvent,
  PostingRule,
  RulePreview,
} from "./posting-rules.types";

/*
 * ==========================================
 * POSTING RULES — REQUESTS (N7 §3)
 * ==========================================
 */
const BASE = "/accounting/posting-rules";

function usePrQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["accounting", "posting-rules", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function usePrMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["accounting", "posting-rules"] });
    },
  });
}

export const usePostingRules = (params: { book_branch_id?: string; event_key?: string; active?: boolean }, enabled = true) =>
  usePrQuery(["list", params], async () => listOf<PostingRule>(await menuGet<unknown>(BASE, params)), enabled);

export const usePostingEvents = () => usePrQuery(["events"], async () => listOf<PostingEvent>(await menuGet<unknown>(`${BASE}/events`)));

export const useSaveRule = () =>
  usePrMutation(({ id, body, key }: { id?: string; body: Record<string, unknown>; key?: string }) => (id ? menuSend<PostingRule>("patch", `${BASE}/${id}`, body) : menuSend<PostingRule>("post", BASE, body, key)));

export const useRuleActivation = () =>
  usePrMutation(({ id, active }: { id: string; active: boolean }) => menuSend<PostingRule>("post", `${BASE}/${id}/actions/${active ? "activate" : "deactivate"}`, {}));

/*
 * Nothing is saved: a plain mutation.
 */
export const usePreviewRule = () => useMutation({ mutationFn: (body: Record<string, unknown>) => menuSend<RulePreview>("post", `${BASE}/preview`, body) });
