import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  addItemUnit,
  convertQty,
  createCategory,
  createUnit,
  getDefaultUnits,
  getDensity,
  getFactorHistory,
  listAllCategories,
  listAllUnits,
  listCategories,
  listItemUnits,
  listUnits,
  reviseFactor,
  setBaseUnit,
  setDefaultUnits,
  setDensity,
  setDisplaySettings,
  updateCategory,
  updateUnit,
} from "./uom.api";

import type {
  AddItemUnitRequestDto,
  CategoryListParams,
  ConvertRequestDto,
  CreateCategoryRequestDto,
  CreateUnitRequestDto,
  DisplaySettingsRequestDto,
  SetDefaultUnitsRequestDto,
  SetDensityRequestDto,
  UnitListParams,
  UpdateCategoryRequestDto,
  UpdateUnitRequestDto,
} from "./uom.types";

/*
 * ["inventory", "uom"] = catalogue (units,
 * categories); ["inventory", "uom", "item",
 * id] = one item's unit set-up. After any
 * change to an item's units, its whole set-up
 * reloads (§21).
 */
export const uomKeys = {
  all: ["inventory", "uom"] as const,
  categories: (params: CategoryListParams) => ["inventory", "uom", "categories", params] as const,
  allCategories: ["inventory", "uom", "categories", "all"] as const,
  units: (params: UnitListParams) => ["inventory", "uom", "units", params] as const,
  allUnits: ["inventory", "uom", "units", "all"] as const,
  item: (itemId: string) => ["inventory", "uom", "item", itemId] as const,
  itemUnits: (itemId: string) => ["inventory", "uom", "item", itemId, "units"] as const,
  defaults: (itemId: string) => ["inventory", "uom", "item", itemId, "defaults"] as const,
  density: (itemId: string) => ["inventory", "uom", "item", itemId, "density"] as const,
  history: (itemId: string, linkId: string) =>
    ["inventory", "uom", "item", itemId, "history", linkId] as const,
  convert: (body: ConvertRequestDto) => ["inventory", "uom", "convert", body] as const,
};

/* ---------- catalogue ---------- */

export function useCategories(params: CategoryListParams, enabled = true) {
  return useQuery({
    queryKey: uomKeys.categories(params),
    queryFn: () => listCategories(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAllCategories(enabled = true) {
  return useQuery({
    queryKey: uomKeys.allCategories,
    queryFn: listAllCategories,
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useUnitsPage(params: UnitListParams, enabled = true) {
  return useQuery({
    queryKey: uomKeys.units(params),
    queryFn: () => listUnits(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * Every unit (names for quantities, pickers).
 * Units rarely change: cached for 5 minutes.
 */
export function useAllUnits(enabled = true) {
  return useQuery({
    queryKey: uomKeys.allUnits,
    queryFn: listAllUnits,
    enabled,
    staleTime: 5 * 60_000,
  });
}

function useRefreshCatalogue() {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["inventory", "uom", "categories"] }),
      queryClient.invalidateQueries({ queryKey: ["inventory", "uom", "units"] }),
    ]);
}

export function useCreateCategory() {
  const refresh = useRefreshCatalogue();

  return useMutation({
    mutationFn: (body: CreateCategoryRequestDto) => createCategory(body),
    onSuccess: refresh,
  });
}

export function useUpdateCategory(categoryId: string) {
  const refresh = useRefreshCatalogue();

  return useMutation({
    mutationFn: (body: UpdateCategoryRequestDto) => updateCategory(categoryId, body),
    onSuccess: refresh,
  });
}

export function useCreateUnit() {
  const refresh = useRefreshCatalogue();

  return useMutation({
    mutationFn: (body: CreateUnitRequestDto) => createUnit(body),
    onSuccess: refresh,
  });
}

export function useUpdateUnit(unitId: string) {
  const refresh = useRefreshCatalogue();

  return useMutation({
    mutationFn: (body: UpdateUnitRequestDto) => updateUnit(unitId, body),
    onSuccess: refresh,
  });
}

/* ---------- one item ---------- */

export function useItemUnits(itemId: string | null, enabled = true) {
  return useQuery({
    queryKey: uomKeys.itemUnits(itemId ?? ""),
    queryFn: () => listItemUnits(itemId ?? ""),
    enabled: Boolean(itemId) && enabled,
    staleTime: 30_000,
  });
}

export function useDefaultUnits(itemId: string, enabled = true) {
  return useQuery({
    queryKey: uomKeys.defaults(itemId),
    queryFn: () => getDefaultUnits(itemId),
    enabled,
  });
}

export function useDensity(itemId: string, enabled = true) {
  return useQuery({
    queryKey: uomKeys.density(itemId),
    queryFn: () => getDensity(itemId),
    enabled,
  });
}

export function useFactorHistory(itemId: string, linkId: string | null) {
  return useQuery({
    queryKey: uomKeys.history(itemId, linkId ?? ""),
    queryFn: () => getFactorHistory(itemId, linkId ?? ""),
    enabled: Boolean(linkId),
  });
}

function useRefreshItem(itemId: string) {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: uomKeys.item(itemId) }),
      /*
       * The base unit shows on the item too.
       */
      queryClient.invalidateQueries({ queryKey: ["inventory", "items"] }),
    ]);
}

export function useSetBaseUnit(itemId: string) {
  const refresh = useRefreshItem(itemId);

  return useMutation({
    mutationFn: (unitId: string) => setBaseUnit(itemId, unitId),
    onSuccess: refresh,
  });
}

export function useAddItemUnit(itemId: string) {
  const refresh = useRefreshItem(itemId);

  return useMutation({
    mutationFn: (body: AddItemUnitRequestDto) => addItemUnit(itemId, body),
    onSuccess: refresh,
  });
}

export function useSetDefaultUnits(itemId: string) {
  const refresh = useRefreshItem(itemId);

  return useMutation({
    mutationFn: (body: SetDefaultUnitsRequestDto) => setDefaultUnits(itemId, body),
    onSuccess: refresh,
  });
}

export function useReviseFactor(itemId: string) {
  const refresh = useRefreshItem(itemId);

  return useMutation({
    mutationFn: ({ linkId, factor, reason }: { linkId: string; factor: number; reason: string }) =>
      reviseFactor(itemId, linkId, { new_factor: factor, reason }),
    onSuccess: refresh,
  });
}

export function useSetDensity(itemId: string) {
  const refresh = useRefreshItem(itemId);

  return useMutation({
    mutationFn: (body: SetDensityRequestDto) => setDensity(itemId, body),
    onSuccess: refresh,
  });
}

export function useSetDisplaySettings(itemId: string) {
  const refresh = useRefreshItem(itemId);

  return useMutation({
    mutationFn: ({ linkId, body }: { linkId: string; body: DisplaySettingsRequestDto }) =>
      setDisplaySettings(itemId, linkId, body),
    onSuccess: refresh,
  });
}

/* ---------- conversion ---------- */

/*
 * Live "= 50 kg" previews. Pass null while
 * the input isn't a valid quantity.
 */
export function useConversion(body: ConvertRequestDto | null, enabled = true) {
  return useQuery({
    queryKey: uomKeys.convert(body ?? { item_id: "", from_unit_id: "", to_unit_id: "", qty: 0 }),
    queryFn: () => convertQty(body!),
    enabled: Boolean(body) && enabled,
    staleTime: 60_000,
    retry: false,
    placeholderData: keepPreviousData,
  });
}
