import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createFxRate,
  deleteFxRate,
  fetchFxNow,
  getFxStatus,
  listFxRates,
  putFxSettings,
} from "./fx.api";

import type {
  CreateFxRateDto,
  FxRateParams,
  FxSettingsDto,
} from "./fx.types";

export const fxKeys = {
  all: ["accounting", "fx"] as const,
  status: ["accounting", "fx", "status"] as const,
  rates: (params: FxRateParams) => ["accounting", "fx", "rates", params] as const,
};

/*
 * A new rate can unblock entries: refresh
 * the entries too.
 */
function useFxMutation<TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: fxKeys.all }),
  });
}

export function useFxStatus(enabled = true) {
  return useQuery({ queryKey: fxKeys.status, queryFn: getFxStatus, enabled });
}

export function useFxRates(params: FxRateParams) {
  return useQuery({ queryKey: fxKeys.rates(params), queryFn: () => listFxRates(params), placeholderData: keepPreviousData });
}

export function useCreateFxRate() {
  return useFxMutation((body: CreateFxRateDto) => createFxRate(body));
}

export function useDeleteFxRate() {
  return useFxMutation((id: string) => deleteFxRate(id));
}

export function usePutFxSettings() {
  return useFxMutation((body: FxSettingsDto) => putFxSettings(body));
}

/*
 * A failed fetch is recorded too (the red
 * banner): refresh either way.
 */
export function useFetchFxNow() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => fetchFxNow(),
    onSettled: () => client.invalidateQueries({ queryKey: fxKeys.all }),
  });
}
