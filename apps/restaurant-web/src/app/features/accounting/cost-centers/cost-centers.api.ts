import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  useMemo,
} from "react";

import {
  i18n,
} from "@onsetway/i18n";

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

import {
  centerName,
  flattenCenters,
} from "./cost-centers.logic";

import type {
  CostCenter,
  CostCenterDefault,
  CostCenterReport,
  CostCenterReportRow,
  EntryTag,
  TaggedLine,
} from "./cost-centers.types";

/*
 * ==========================================
 * COST CENTERS — REQUESTS (N7 §4)
 * ==========================================
 */
const BASE = "/accounting/cost-centers";

type Params = Record<string, string | number | boolean | undefined>;

function useCcQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["accounting", "cost-centers", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useCcMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["accounting"] });
    },
  });
}

export const useCostCenters = (params: { status?: string; branch_id?: string } = {}, enabled = true) =>
  useCcQuery(["tree", params], async () => listOf<CostCenter>(await menuGet<unknown>(BASE, { view: "tree", ...params })), enabled);

/*
 * Names for any cost_center_id (never the
 * id itself) and the rows for pickers.
 */
export function useCostCenterNames(enabled = true) {
  const query = useCostCenters({}, enabled);
  const language = i18n.resolvedLanguage ?? "en";
  const rows = useMemo(() => flattenCenters(query.data ?? []), [query.data]);
  const byId = useMemo(() => new Map(rows.map((row) => [row.center.id, row.center])), [rows]);

  return {
    query,
    rows,
    nameOf: (id: string | null | undefined) => (id ? centerName(byId.get(id), language) : "—"),
    options: (withEmpty?: string, activeOnly = true) => [
      ...(withEmpty ? [{ value: "", label: withEmpty }] : []),
      ...rows
        .filter((row) => !activeOnly || row.center.status === "active")
        .map((row) => ({ value: row.center.id, label: `${"— ".repeat(row.depth)}${centerName(row.center, language)}` })),
    ],
  };
}

export const useSaveCostCenter = () =>
  useCcMutation(({ id, body, key }: { id?: string; body: Record<string, unknown>; key?: string }) => (id ? menuSend<CostCenter>("patch", `${BASE}/${id}`, body) : menuSend<CostCenter>("post", BASE, body, key)));

export const useCostCenterReport = (params: Params, enabled = true) =>
  useCcQuery(["report", params], async () => {
    const data = await menuGet<unknown>(`${BASE}/report`, params);
    const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Partial<CostCenterReport>;

    return { ...box, items: listOf<CostCenterReportRow>(data) } as CostCenterReport;
  }, enabled);

export const exportCostCenterReport = (params: Params) => downloadFile(`${BASE}/report/export`, params, `cost-centers-${String(params.from ?? "")}-${String(params.to ?? "")}.csv`);

export const useCostCenterLines = (id: string | null, params: Params, enabled = true) =>
  useCcQuery(["lines", id, params], async () => pageOf<TaggedLine>(await menuGet<unknown>(`${BASE}/${id}/lines`, params), Number(params.page ?? 1), Number(params.limit ?? 50)), enabled && Boolean(id));

export const useCostCenterDefaults = (enabled = true) => useCcQuery(["defaults"], async () => listOf<CostCenterDefault>(await menuGet<unknown>(`${BASE}/defaults`)), enabled);

export const useSaveCostCenterDefault = () =>
  useCcMutation((body: { account_id: string; branch_id?: string; cost_center_id: string }) => menuSend<CostCenterDefault>("put", `${BASE}/defaults`, body));

export const useDeleteCostCenterDefault = () => useCcMutation((id: string) => menuSend<unknown>("delete", `${BASE}/defaults/${id}`));

export const useApplyCostCenterDefaults = () =>
  useCcMutation(({ from, to, key }: { from: string; to: string; key: string }) => menuSend<{ tagged_lines?: number }>("post", `${BASE}/defaults/apply`, { from, to }, key));

export const useEntryTags = (entryId: string | null) => useCcQuery(["tags", entryId], async () => listOf<EntryTag>(await menuGet<unknown>(`${BASE}/tags/${entryId}`)), Boolean(entryId));

export const useSaveEntryTags = () => useCcMutation((body: { entry_id: string; tags: EntryTag[] }) => menuSend<unknown>("put", `${BASE}/tags`, body));
