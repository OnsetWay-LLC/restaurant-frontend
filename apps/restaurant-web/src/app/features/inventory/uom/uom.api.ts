import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  mapCategory,
  mapDefaultUnits,
  mapDensity,
  mapFactorVersion,
  mapItemUnit,
  mapUnit,
} from "./uom-logic";

import type {
  AddItemUnitRequestDto,
  CategoryListParams,
  ConvertRequestDto,
  ConvertResultDto,
  CreateCategoryRequestDto,
  CreateUnitRequestDto,
  DefaultUnits,
  DefaultUnitsDto,
  Density,
  DensityDto,
  DisplaySettingsRequestDto,
  FactorHistoryDto,
  FactorVersion,
  ItemUnit,
  ItemUnitDto,
  Page,
  ReviseFactorResponseDto,
  SetDefaultUnitsRequestDto,
  SetDensityRequestDto,
  Unit,
  UnitDto,
  UnitListParams,
  UomCategory,
  UomCategoryDto,
  UpdateCategoryRequestDto,
  UpdateUnitRequestDto,
} from "./uom.types";

/*
 * ==========================================
 * UNITS OF MEASURE API (UOM-contract.md v1.1)
 * ==========================================
 *
 *   GET   /units-of-measure/categories          uom.category.view        §3.1
 *   POST  /units-of-measure/categories          uom.category.create      §3.2
 *   PATCH /units-of-measure/categories/:id      uom.category.configure   §3.3
 *   GET   /units-of-measure/units               uom.unit.view            §4.1
 *   POST  /units-of-measure/units               uom.unit.create          §4.2
 *   PATCH /units-of-measure/units/:id           uom.unit.configure       §4.3
 *   PUT   …/items/:itemId/base-unit             uom.item-unit.configure  §5
 *   GET   …/items/:itemId/units                 uom.item-unit.view       §6
 *   POST  …/items/:itemId/units                 uom.item-unit.configure  §7–8
 *   GET   …/items/:itemId/default-units         uom.item-unit.configure  §10.1
 *   PUT   …/items/:itemId/default-units         uom.item-unit.configure  §10.2
 *   POST  …/units/:linkId/actions/revise-factor uom.item-unit.configure  §12
 *   GET   …/units/:linkId/history               uom.item-unit.configure  §13
 *   GET   …/items/:itemId/density               uom.item-unit.configure  §14.1
 *   PUT   …/items/:itemId/density               uom.item-unit.configure  §14.2
 *   PATCH …/units/:linkId/display-settings      uom.item-unit.configure  §16
 *   POST  /units-of-measure/convert             uom.convert.view         §11
 *
 * Not used: GET …/units/hierarchy (§9) — the
 * item's units list already carries each
 * parent link and cumulative factor, and
 * needs only the view permission.
 */
const BASE = "/units-of-measure";

/*
 * Every page of a list (100 at a time, at
 * most 10 pages): for pickers and names.
 */
async function allPages<T>(load: (page: number) => Promise<Page<T>>): Promise<T[]> {
  const rows: T[] = [];

  for (let page = 1; page <= 10; page += 1) {
    const data = await load(page);

    rows.push(...data.items);

    if (rows.length >= data.total || data.items.length === 0) {
      break;
    }
  }

  return rows;
}

/* ---------- categories ---------- */

export async function listCategories(params: CategoryListParams): Promise<{
  items: UomCategory[];
  total: number;
}> {
  const { data } = await getApiClient().get<Page<UomCategoryDto>>(`${BASE}/categories`, {
    params: {
      page: params.page,
      limit: params.limit,
      dimension: params.dimension,
    },
  });

  return { items: data.items.map(mapCategory), total: data.total };
}

export async function listAllCategories(): Promise<UomCategory[]> {
  const rows = await allPages((page) =>
    getApiClient()
      .get<Page<UomCategoryDto>>(`${BASE}/categories`, { params: { page, limit: 100 } })
      .then((response) => response.data),
  );

  return rows.map(mapCategory);
}

export async function createCategory(body: CreateCategoryRequestDto): Promise<UomCategory> {
  const { data } = await getApiClient().post<UomCategoryDto>(`${BASE}/categories`, body);

  return mapCategory(data);
}

export async function updateCategory(
  categoryId: string,
  body: UpdateCategoryRequestDto,
): Promise<UomCategory> {
  const { data } = await getApiClient().patch<UomCategoryDto>(
    `${BASE}/categories/${categoryId}`,
    body,
  );

  return mapCategory(data);
}

/* ---------- units ---------- */

export async function listUnits(params: UnitListParams): Promise<{
  items: Unit[];
  total: number;
}> {
  const { data } = await getApiClient().get<Page<UnitDto>>(`${BASE}/units`, {
    params: {
      page: params.page,
      limit: params.limit,
      category_id: params.categoryId,
      /*
       * Exactly "true" / "false" (§4.1).
       */
      is_active: params.isActive === undefined ? undefined : String(params.isActive),
    },
  });

  return { items: data.items.map(mapUnit), total: data.total };
}

/*
 * Active and inactive: names must resolve
 * for old movements too.
 */
export async function listAllUnits(): Promise<Unit[]> {
  const rows = await allPages((page) =>
    getApiClient()
      .get<Page<UnitDto>>(`${BASE}/units`, { params: { page, limit: 100 } })
      .then((response) => response.data),
  );

  return rows.map(mapUnit);
}

export async function createUnit(body: CreateUnitRequestDto): Promise<Unit> {
  const { data } = await getApiClient().post<UnitDto>(`${BASE}/units`, body);

  return mapUnit(data);
}

export async function updateUnit(unitId: string, body: UpdateUnitRequestDto): Promise<Unit> {
  const { data } = await getApiClient().patch<UnitDto>(`${BASE}/units/${unitId}`, body);

  return mapUnit(data);
}

/* ---------- item units ---------- */

export async function listItemUnits(itemId: string): Promise<ItemUnit[]> {
  const rows = await allPages((page) =>
    getApiClient()
      .get<Page<ItemUnitDto>>(`${BASE}/items/${itemId}/units`, {
        params: { page, limit: 100 },
      })
      .then((response) => response.data),
  );

  return rows.map(mapItemUnit);
}

export async function setBaseUnit(itemId: string, unitId: string): Promise<void> {
  await getApiClient().put(`${BASE}/items/${itemId}/base-unit`, { unit_id: unitId });
}

export async function addItemUnit(itemId: string, body: AddItemUnitRequestDto): Promise<void> {
  await getApiClient().post(`${BASE}/items/${itemId}/units`, body);
}

export async function getDefaultUnits(itemId: string): Promise<DefaultUnits> {
  const { data } = await getApiClient().get<DefaultUnitsDto>(
    `${BASE}/items/${itemId}/default-units`,
  );

  return mapDefaultUnits(data);
}

export async function setDefaultUnits(
  itemId: string,
  body: SetDefaultUnitsRequestDto,
): Promise<void> {
  await getApiClient().put(`${BASE}/items/${itemId}/default-units`, body);
}

export async function reviseFactor(
  itemId: string,
  linkId: string,
  body: { new_factor: number; reason: string },
): Promise<{ createdNewVersion: boolean; warning: string | null }> {
  const { data } = await getApiClient().post<ReviseFactorResponseDto>(
    `${BASE}/items/${itemId}/units/${linkId}/actions/revise-factor`,
    body,
  );

  return { createdNewVersion: data.created_new_version, warning: data.warning ?? null };
}

export async function getFactorHistory(itemId: string, linkId: string): Promise<FactorVersion[]> {
  const rows = await allPages((page) =>
    getApiClient()
      .get<Page<FactorHistoryDto>>(`${BASE}/items/${itemId}/units/${linkId}/history`, {
        params: { page, limit: 100 },
      })
      .then((response) => response.data),
  );

  return rows.map(mapFactorVersion);
}

/*
 * No density yet is not an error for the
 * screen: 404 DENSITY_NOT_DEFINED → null.
 */
export async function getDensity(itemId: string): Promise<Density | null> {
  try {
    const { data } = await getApiClient().get<DensityDto>(`${BASE}/items/${itemId}/density`);

    return mapDensity(data);
  } catch (error) {
    const apiError = toApiError(error);

    if (apiError.code === "DENSITY_NOT_DEFINED" || apiError.status === 404) {
      return null;
    }

    throw error;
  }
}

export async function setDensity(itemId: string, body: SetDensityRequestDto): Promise<void> {
  await getApiClient().put(`${BASE}/items/${itemId}/density`, body);
}

export async function setDisplaySettings(
  itemId: string,
  linkId: string,
  body: DisplaySettingsRequestDto,
): Promise<void> {
  await getApiClient().patch(`${BASE}/items/${itemId}/units/${linkId}/display-settings`, body);
}

/* ---------- conversion ---------- */

export async function convertQty(body: ConvertRequestDto): Promise<ConvertResultDto> {
  const { data } = await getApiClient().post<ConvertResultDto>(`${BASE}/convert`, body);

  return data;
}
