import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  downloadFile,
} from "../../../lib/file-download";

import {
  menuGet,
  menuSend,
} from "../../menu/menu-common";

import {
  listOf,
  pageOf,
} from "../n7-common";

import type {
  AssetCategory,
  AssetSettings,
  DepreciationRun,
  Disposal,
  FixedAsset,
  ForecastRow,
  RegisterReport,
  RegisterRow,
  ScheduleRow,
} from "./fixed-assets.types";

/*
 * ==========================================
 * FIXED ASSETS — REQUESTS (N7 §2)
 * ==========================================
 *
 * Queries live under ["accounting", "fixed-
 * assets", …]: every accounting write (and
 * ours) refreshes them; a posting also
 * refreshes the journal.
 */
const BASE = "/accounting/fixed-assets";

type Params = Record<string, string | number | boolean | undefined>;

function useFaQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["accounting", "fixed-assets", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useFaMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["accounting"] });
    },
  });
}

// ---------- categories + settings ----------
export const useAssetCategories = (bookId: string | null | undefined, enabled = true) =>
  useFaQuery(["categories", bookId ?? ""], async () => listOf<AssetCategory>(await menuGet<unknown>(`${BASE}/categories`, { book_branch_id: bookId || undefined })), enabled);

export const useSaveCategory = () =>
  useFaMutation(({ id, body, key }: { id?: string; body: Record<string, unknown>; key?: string }) =>
    id ? menuSend<AssetCategory>("patch", `${BASE}/categories/${id}`, body) : menuSend<AssetCategory>("post", `${BASE}/categories`, body, key));

export const useAssetSettings = (enabled = true) => useFaQuery(["settings"], () => menuGet<AssetSettings>(`${BASE}/settings`), enabled);

export const useSaveAssetSettings = () => useFaMutation((body: Partial<AssetSettings>) => menuSend<AssetSettings>("patch", `${BASE}/settings`, body));

// ---------- assets ----------
export const useFixedAssets = (params: Params, enabled = true) =>
  useFaQuery(["list", params], async () => pageOf<FixedAsset>(await menuGet<unknown>(BASE, params), Number(params.page ?? 1), Number(params.limit ?? 50)), enabled);

export const useFixedAsset = (id: string | undefined) => useFaQuery(["asset", id], () => menuGet<FixedAsset>(`${BASE}/${id}`), Boolean(id));

export const useAssetSchedule = (id: string | undefined) =>
  useFaQuery(["schedule", id], async () => listOf<ScheduleRow>(await menuGet<unknown>(`${BASE}/${id}/schedule`)), Boolean(id));

export const useSaveAsset = () =>
  useFaMutation(({ id, body, key }: { id?: string; body: Record<string, unknown>; key?: string }) => (id ? menuSend<FixedAsset>("patch", `${BASE}/${id}`, body) : menuSend<FixedAsset>("post", BASE, body, key)));

export const useAdjustCost = () =>
  useFaMutation(({ id, body, key }: { id: string; body: Record<string, unknown>; key: string }) => menuSend<FixedAsset>("post", `${BASE}/${id}/actions/adjust-cost`, body, key));

export const useDisposeAsset = () =>
  useFaMutation(({ id, body, key }: { id: string; body: Record<string, unknown>; key: string }) => menuSend<Disposal>("post", `${BASE}/${id}/actions/dispose`, body, key));

// ---------- depreciation runs ----------
export const useDepreciationRuns = (params: Params, enabled = true) =>
  useFaQuery(["runs", params], async () => pageOf<DepreciationRun>(await menuGet<unknown>(`${BASE}/depreciation-runs`, params), Number(params.page ?? 1), Number(params.limit ?? 50)), enabled);

export const useDepreciationRun = (id: string | null) => useFaQuery(["run", id], () => menuGet<DepreciationRun>(`${BASE}/depreciation-runs/${id}`), Boolean(id));

/*
 * dry_run:true only previews (nothing saved),
 * so it must not refresh anything.
 */
export function useRunDepreciation() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ body, key }: { body: { period_month: string; branch_id?: string; dry_run?: boolean }; key?: string }) => menuSend<DepreciationRun>("post", `${BASE}/depreciation-runs`, body, key),
    onSuccess: async (_data, vars) => {
      if (!vars.body.dry_run) await client.invalidateQueries({ queryKey: ["accounting"] });
    },
  });
}

// ---------- disposals ----------
export const useDisposals = (status: string | undefined, enabled = true) =>
  useFaQuery(["disposals", status ?? ""], async () => listOf<Disposal>(await menuGet<unknown>(`${BASE}/disposals`, { status })), enabled);

export const useDisposalAction = () =>
  useFaMutation(({ id, action, note }: { id: string; action: "approve" | "reject" | "cancel"; note?: string }) =>
    menuSend<Disposal>("post", `${BASE}/disposals/${id}/actions/${action}`, note ? { note } : {}));

// ---------- reports ----------
export const useAssetRegister = (params: Params, enabled = true) =>
  useFaQuery(["register", params], async () => {
    const data = await menuGet<unknown>(`${BASE}/reports/register`, params);
    const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Partial<RegisterReport>;

    return { ...box, items: listOf<RegisterRow>(data) } as RegisterReport;
  }, enabled);

export const exportRegister = (params: Params) => downloadFile(`${BASE}/reports/register/export`, params, `fixed-assets-${String(params.as_of ?? "register")}.csv`);

export const useAssetForecast = (params: Params, enabled = true) =>
  useFaQuery(["forecast", params], async () => listOf<ForecastRow>(await menuGet<unknown>(`${BASE}/reports/forecast`, params)), enabled);
