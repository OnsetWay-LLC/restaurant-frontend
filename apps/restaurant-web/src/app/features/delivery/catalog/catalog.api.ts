import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapCatalogEntry,
  mapMapping,
  mapPriceList,
  mapPriceRow,
} from "./catalog-logic";

import type {
  CatalogEntry,
  CatalogEntryDto,
  CatalogImportEntry,
  CatalogKind,
  CoverageDto,
  GenerateSummaryDto,
  Mapping,
  MappingDto,
  PriceList,
  PriceListDto,
  PriceListStatus,
  PriceRow,
  PriceRowDto,
  PriceRowParams,
  SaveMappingDto,
  SavePriceListDto,
  SuggestionDto,
} from "./catalog.types";

/*
 * ==========================================
 * PRICE LISTS + MATCHING API (DLV v1 §6–§7)
 * ==========================================
 *
 * Creating / changing / generating needs
 * price_list.manage, publishing
 * price_list.publish, matching
 * menu_mapping.manage — all for the whole
 * restaurant.
 */
const api = () => getApiClient();

// ---------- price lists ----------
export async function listPriceLists(providerId: string, params: { branchId?: string; status?: PriceListStatus } = {}): Promise<PriceList[]> {
  const { data } = await api().get<PriceListDto[]>(`/delivery/providers/${providerId}/price-lists`, {
    params: { branch_id: params.branchId || undefined, status: params.status || undefined },
  });

  return data.map(mapPriceList);
}

export async function getPriceList(listId: string): Promise<PriceList> {
  const { data } = await api().get<PriceListDto>(`/delivery/price-lists/${listId}`);

  return mapPriceList(data);
}

export async function createPriceList(providerId: string, body: SavePriceListDto): Promise<PriceList> {
  const { data } = await api().post<PriceListDto>(`/delivery/providers/${providerId}/price-lists`, body);

  return mapPriceList(data);
}

export async function updatePriceList(listId: string, body: SavePriceListDto): Promise<PriceList> {
  const { data } = await api().patch<PriceListDto>(`/delivery/price-lists/${listId}`, body);

  return mapPriceList(data);
}

export async function deletePriceList(listId: string): Promise<void> {
  await api().delete(`/delivery/price-lists/${listId}`);
}

export async function generatePriceList(listId: string): Promise<{ priceList: PriceList; summary: GenerateSummaryDto }> {
  const { data } = await api().post<{ price_list: PriceListDto; summary: GenerateSummaryDto }>(`/delivery/price-lists/${listId}/generate`);

  return { priceList: mapPriceList(data.price_list), summary: data.summary };
}

export async function publishPriceList(listId: string, confirmBelowBase: boolean): Promise<PriceList> {
  const { data } = await api().post<PriceListDto>(`/delivery/price-lists/${listId}/publish`, confirmBelowBase ? { confirm_below_base: true } : {});

  return mapPriceList(data);
}

export async function newPriceListVersion(listId: string): Promise<PriceList> {
  const { data } = await api().post<PriceListDto>(`/delivery/price-lists/${listId}/new-version`);

  return mapPriceList(data);
}

export async function listPriceRows(listId: string, params: PriceRowParams): Promise<{ items: PriceRow[]; total: number }> {
  const { data } = await api().get<{ items: PriceRowDto[]; total: number }>(`/delivery/price-lists/${listId}/items`, {
    params: {
      kind: params.kind || undefined,
      overridden: params.overridden || undefined,
      orphaned: params.orphaned || undefined,
      below_base: params.belowBase || undefined,
      search: params.search?.trim() || undefined,
      page: params.page,
      limit: params.limit,
    },
  });

  return { items: data.items.map(mapPriceRow), total: data.total };
}

/*
 * null = back to the computed price.
 */
export async function setRowPrice(listId: string, rowId: string, price: number | null): Promise<PriceRow> {
  const { data } = await api().patch<PriceRowDto>(`/delivery/price-lists/${listId}/items/${rowId}`, { price });

  return mapPriceRow(data);
}

export async function removeRow(listId: string, rowId: string): Promise<void> {
  await api().delete(`/delivery/price-lists/${listId}/items/${rowId}`);
}

// ---------- catalogue ----------
export async function listCatalog(providerId: string, params: { branchId?: string; kind?: CatalogKind; search?: string } = {}): Promise<CatalogEntry[]> {
  const { data } = await api().get<CatalogEntryDto[] | { items: CatalogEntryDto[] }>(`/delivery/providers/${providerId}/catalog`, {
    params: { branch_id: params.branchId || undefined, kind: params.kind || undefined, search: params.search?.trim() || undefined },
  });

  return (Array.isArray(data) ? data : data.items).map(mapCatalogEntry);
}

export async function importCatalog(
  providerId: string,
  body: { branch_id?: string | null; kind: CatalogKind; replace: boolean; entries: CatalogImportEntry[] },
): Promise<{ added: number; updated: number; removed: number }> {
  const { data } = await api().put<{ added: number; updated: number; removed: number }>(`/delivery/providers/${providerId}/catalog`, body);

  return data;
}

// ---------- matching ----------
export async function suggestMappings(providerId: string, body: { branch_id?: string | null; kind?: CatalogKind }): Promise<SuggestionDto[]> {
  const { data } = await api().post<SuggestionDto[]>(`/delivery/providers/${providerId}/menu-mappings/suggest`, body);

  return data;
}

export async function listMappings(providerId: string, params: { branchId?: string; kind?: CatalogKind; status?: "active" | "void" | "all"; search?: string } = {}): Promise<Mapping[]> {
  const { data } = await api().get<MappingDto[]>(`/delivery/providers/${providerId}/menu-mappings`, {
    params: { branch_id: params.branchId || undefined, kind: params.kind || undefined, status: params.status || undefined, search: params.search?.trim() || undefined },
  });

  return data.map(mapMapping);
}

export async function createMapping(providerId: string, body: SaveMappingDto): Promise<Mapping> {
  const { data } = await api().post<MappingDto>(`/delivery/providers/${providerId}/menu-mappings`, body);

  return mapMapping(data);
}

export async function voidMapping(mappingId: string): Promise<void> {
  await api().delete(`/delivery/menu-mappings/${mappingId}`);
}

export async function getCoverage(providerId: string, branchId?: string): Promise<CoverageDto> {
  const { data } = await api().get<CoverageDto>(`/delivery/providers/${providerId}/menu-mappings/coverage`, { params: { branch_id: branchId || undefined } });

  return data;
}
