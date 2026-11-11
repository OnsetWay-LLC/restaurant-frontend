import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  generateSheets,
  getMySheet,
  getSheet,
  hrApproveSheet,
  listSheets,
  managerApproveSheet,
  rejectSheet,
  type SheetParams,
} from "./monthly.api";

export const sheetKeys = {
  all: ["monthly-sheets"] as const,
  list: (params: SheetParams) => ["monthly-sheets", "list", params] as const,
  detail: (id: string) => ["monthly-sheets", "detail", id] as const,
  mine: (period: string) => ["monthly-sheets", "mine", period] as const,
};

export function useSheets(params: SheetParams, enabled = true) {
  return useQuery({
    queryKey: sheetKeys.list(params),
    queryFn: () => listSheets(params),
    placeholderData: keepPreviousData,
    enabled: enabled && Boolean(params.period),
  });
}

export function useSheet(id: string | undefined) {
  return useQuery({
    queryKey: sheetKeys.detail(id ?? ""),
    queryFn: () => getSheet(id as string),
    enabled: Boolean(id),
  });
}

export function useMySheet(period: string, enabled = true) {
  return useQuery({
    queryKey: sheetKeys.mine(period),
    queryFn: () => getMySheet(period),
    enabled: enabled && Boolean(period),
  });
}

/*
 * A sheet's status changes the lists and its
 * page; generating changes every sheet.
 */
function useRefresh() {
  const client = useQueryClient();

  return () => client.invalidateQueries({ queryKey: sheetKeys.all });
}

export function useGenerateSheets() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: generateSheets,
    onSuccess: refresh,
  });
}

export type SheetDecision =
  | { id: string; action: "manager"; reason?: string }
  | { id: string; action: "hr"; reason?: string }
  | { id: string; action: "reject"; reason: string };

export function decideSheet(decision: SheetDecision) {
  if (decision.action === "manager") return managerApproveSheet(decision.id, decision.reason);
  if (decision.action === "hr") return hrApproveSheet(decision.id, decision.reason);

  return rejectSheet(decision.id, decision.reason);
}

export function useDecideSheet() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: decideSheet,
    onSuccess: refresh,
  });
}
