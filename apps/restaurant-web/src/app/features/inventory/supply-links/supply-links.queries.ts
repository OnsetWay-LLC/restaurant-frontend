import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createSupplyLink,
  deleteSupplyLink,
  getSupplyLinkMode,
  listLinkSources,
  listLinkTargets,
  listSupplierTargets,
  listSupplyLinks,
  setSupplyLinkMode,
  updateSupplyLink,
} from "./supply-links.api";

import type {
  CreateSupplyLinkRequestDto,
  SetSupplyLinkModeRequestDto,
  SupplyLinkListParams,
  UpdateSupplyLinkRequestDto,
} from "./supply-links.types";

/*
 * ["inventory", "supply-links"] covers the
 * list, the mode and every dropdown: one
 * invalidate after any change refreshes the
 * transfer / receiving screens too.
 */
export const supplyLinksKeys = {
  all: ["inventory", "supply-links"] as const,
  mode: ["inventory", "supply-links", "mode"] as const,
  list: (params: SupplyLinkListParams) => ["inventory", "supply-links", "list", params] as const,
  targets: (sourceId: string) => ["inventory", "supply-links", "targets", sourceId] as const,
  sources: (targetId: string) => ["inventory", "supply-links", "sources", targetId] as const,
  supplierTargets: (supplierId: string) =>
    ["inventory", "supply-links", "supplier-targets", supplierId] as const,
};

export function useSupplyLinkMode(enabled = true) {
  return useQuery({
    queryKey: supplyLinksKeys.mode,
    queryFn: getSupplyLinkMode,
    enabled,
  });
}

export function useSupplyLinks(params: SupplyLinkListParams = {}, enabled = true) {
  return useQuery({
    queryKey: supplyLinksKeys.list(params),
    queryFn: () => listSupplyLinks(params),
    enabled,
  });
}

/*
 * Where this warehouse may send (transfer
 * form: "To" after "From").
 */
export function useLinkTargets(sourceWarehouseId: string) {
  return useQuery({
    queryKey: supplyLinksKeys.targets(sourceWarehouseId),
    queryFn: () => listLinkTargets(sourceWarehouseId),
    enabled: Boolean(sourceWarehouseId),
  });
}

/*
 * Who may send to this warehouse ("From"
 * when "To" was picked first).
 */
export function useLinkSources(targetWarehouseId: string) {
  return useQuery({
    queryKey: supplyLinksKeys.sources(targetWarehouseId),
    queryFn: () => listLinkSources(targetWarehouseId),
    enabled: Boolean(targetWarehouseId),
  });
}

/*
 * Where this supplier may deliver.
 */
export function useSupplierTargets(supplierId: string) {
  return useQuery({
    queryKey: supplyLinksKeys.supplierTargets(supplierId),
    queryFn: () => listSupplierTargets(supplierId),
    enabled: Boolean(supplierId),
  });
}

function useRefreshLinks() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: supplyLinksKeys.all });
}

export function useSetSupplyLinkMode() {
  const refresh = useRefreshLinks();

  return useMutation({
    mutationFn: (body: SetSupplyLinkModeRequestDto) => setSupplyLinkMode(body),
    onSuccess: refresh,
  });
}

export function useCreateSupplyLink() {
  const refresh = useRefreshLinks();

  return useMutation({
    mutationFn: (body: CreateSupplyLinkRequestDto) => createSupplyLink(body),
    onSuccess: refresh,
  });
}

export function useUpdateSupplyLink() {
  const refresh = useRefreshLinks();

  return useMutation({
    mutationFn: ({ linkId, body }: { linkId: string; body: UpdateSupplyLinkRequestDto }) =>
      updateSupplyLink(linkId, body),
    onSuccess: refresh,
  });
}

export function useDeleteSupplyLink() {
  const refresh = useRefreshLinks();

  return useMutation({
    mutationFn: (linkId: string) => deleteSupplyLink(linkId),
    onSuccess: refresh,
  });
}
