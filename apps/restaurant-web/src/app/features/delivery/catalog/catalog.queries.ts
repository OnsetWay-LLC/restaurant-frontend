import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createMapping,
  createPriceList,
  deletePriceList,
  generatePriceList,
  getCoverage,
  getPriceList,
  importCatalog,
  listCatalog,
  listMappings,
  listPriceLists,
  listPriceRows,
  newPriceListVersion,
  publishPriceList,
  removeRow,
  setRowPrice,
  suggestMappings,
  updatePriceList,
  voidMapping,
} from "./catalog.api";

import type {
  CatalogImportEntry,
  CatalogKind,
  PriceRowParams,
  SaveMappingDto,
  SavePriceListDto,
} from "./catalog.types";

export const catalogKeys = {
  lists: (providerId: string) => ["delivery", "price-lists", providerId] as const,
  list: (listId: string) => ["delivery", "price-list", listId] as const,
  rows: (listId: string, params: PriceRowParams) => ["delivery", "price-list", listId, "rows", params] as const,
  matching: (providerId: string) => ["delivery", "matching", providerId] as const,
};

/*
 * A price-list change refreshes its rows,
 * its counts and the company's lists.
 */
function usePriceListMutation<TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([client.invalidateQueries({ queryKey: ["delivery", "price-lists"] }), client.invalidateQueries({ queryKey: ["delivery", "price-list"] })]),
  });
}

export function usePriceLists(providerId: string, enabled = true) {
  return useQuery({ queryKey: catalogKeys.lists(providerId), queryFn: () => listPriceLists(providerId), enabled: enabled && Boolean(providerId) });
}

export function usePriceList(listId: string) {
  return useQuery({ queryKey: catalogKeys.list(listId), queryFn: () => getPriceList(listId), enabled: Boolean(listId) });
}

export function usePriceRows(listId: string, params: PriceRowParams) {
  return useQuery({ queryKey: catalogKeys.rows(listId, params), queryFn: () => listPriceRows(listId, params), placeholderData: keepPreviousData, enabled: Boolean(listId) });
}

export function useSavePriceList(providerId: string, listId: string | null) {
  return usePriceListMutation((body: SavePriceListDto) => (listId ? updatePriceList(listId, body) : createPriceList(providerId, body)));
}

export function useDeletePriceList() {
  return usePriceListMutation((listId: string) => deletePriceList(listId));
}

export function useGeneratePriceList() {
  return usePriceListMutation((listId: string) => generatePriceList(listId));
}

export function usePublishPriceList() {
  return usePriceListMutation(({ listId, confirmBelowBase }: { listId: string; confirmBelowBase: boolean }) => publishPriceList(listId, confirmBelowBase));
}

export function useNewPriceListVersion() {
  return usePriceListMutation((listId: string) => newPriceListVersion(listId));
}

export function useSetRowPrice(listId: string) {
  return usePriceListMutation(({ rowId, price }: { rowId: string; price: number | null }) => setRowPrice(listId, rowId, price));
}

export function useRemoveRow(listId: string) {
  return usePriceListMutation((rowId: string) => removeRow(listId, rowId));
}

// ---------- matching ----------
function useMatchingMutation<TArgs, TResult>(providerId: string, mutationFn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: catalogKeys.matching(providerId) }),
  });
}

export function useCatalog(providerId: string, branchId: string, kind: CatalogKind) {
  return useQuery({ queryKey: [...catalogKeys.matching(providerId), "catalog", branchId, kind], queryFn: () => listCatalog(providerId, { branchId, kind }) });
}

export function useImportCatalog(providerId: string) {
  return useMatchingMutation(providerId, (body: { branch_id?: string | null; kind: CatalogKind; replace: boolean; entries: CatalogImportEntry[] }) => importCatalog(providerId, body));
}

export function useMappings(providerId: string, branchId: string, status: "active" | "void" | "all") {
  return useQuery({ queryKey: [...catalogKeys.matching(providerId), "mappings", branchId, status], queryFn: () => listMappings(providerId, { branchId, status }) });
}

export function useCoverage(providerId: string, branchId: string) {
  return useQuery({ queryKey: [...catalogKeys.matching(providerId), "coverage", branchId], queryFn: () => getCoverage(providerId, branchId) });
}

export function useSuggestions(providerId: string) {
  return useMutation({ mutationFn: (body: { branch_id?: string | null; kind?: CatalogKind }) => suggestMappings(providerId, body) });
}

export function useCreateMapping(providerId: string) {
  return useMatchingMutation(providerId, (body: SaveMappingDto) => createMapping(providerId, body));
}

export function useVoidMapping(providerId: string) {
  return useMatchingMutation(providerId, (mappingId: string) => voidMapping(mappingId));
}
