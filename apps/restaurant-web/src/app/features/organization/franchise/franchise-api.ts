import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  listAccounts,
} from "../../accounting/accounting.api";

import type {
  AccountType,
} from "../../accounting/accounting.types";

import {
  menuGet,
  menuSend,
} from "../../menu/menu-common";

import {
  listOf,
} from "../governance/governance.logic";

import type {
  FrnRate,
  FrnRun,
  FrnRunStatus,
  FrnSettings,
} from "./franchise.types";

/*
 * ==========================================
 * FRANCHISE FEES — requests (FRN, 2026-11-12)
 * ==========================================
 *
 *   GET / PUT /franchise/settings
 *   GET / POST /franchise/branches/:id/rates
 *   POST /franchise/runs/calculate
 *   GET /franchise/runs · GET /:id
 *   DELETE /:id (draft) · POST /:id/post
 *   POST /:id/reverse { reason }
 */
const ROOT = "/franchise";
const KEY = ["franchise"] as const;

function useFrnMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

export const useFrnSettings = () =>
  useQuery({ queryKey: [...KEY, "settings"], queryFn: () => menuGet<FrnSettings>(`${ROOT}/settings`), retry: false });

export const useSaveFrnSettings = () =>
  useFrnMutation((body: { royalty_revenue_account_id: string | null; receivable_account_id: string | null }) => menuSend<FrnSettings>("put", `${ROOT}/settings`, body));

export const useFrnRates = (branchId: string) =>
  useQuery({
    queryKey: [...KEY, "rates", branchId],
    queryFn: async () => listOf<FrnRate>(await menuGet<unknown>(`${ROOT}/branches/${branchId}/rates`)),
    enabled: Boolean(branchId),
    retry: false,
  });

export const useAddFrnRate = () =>
  useFrnMutation(({ branchId, body }: { branchId: string; body: { rate_percent: number; effective_from: string; reason?: string } }) =>
    menuSend<FrnRate>("post", `${ROOT}/branches/${branchId}/rates`, body),
  );

export const useFrnRuns = (params: { branch_id?: string; status?: FrnRunStatus; period_month?: string }) =>
  useQuery({
    queryKey: [...KEY, "runs", params],
    queryFn: async () => listOf<FrnRun>(await menuGet<unknown>(`${ROOT}/runs`, params)),
    retry: false,
  });

export const useCalculateFrnRun = () =>
  useFrnMutation((body: { branch_id: string; period_month: string }) => menuSend<FrnRun>("post", `${ROOT}/runs/calculate`, body));

export const useFrnRunAction = () =>
  useFrnMutation(({ id, action, reason }: { id: string; action: "post" | "delete" | "reverse"; reason?: string }) =>
    action === "delete"
      ? menuSend<unknown>("delete", `${ROOT}/runs/${id}`)
      : menuSend<FrnRun>("post", `${ROOT}/runs/${id}/${action}`, action === "reverse" ? { reason } : {}),
  );

/*
 * Postable, active accounts of the parent's
 * book of one type (revenue / asset).
 */
export const useParentBookAccounts = (bookId: string, type: AccountType) =>
  useQuery({
    queryKey: [...KEY, "accounts", bookId, type],
    queryFn: () => listAccounts({ bookId: bookId || undefined, type, isPostable: true, isActive: true }),
    retry: false,
  });
