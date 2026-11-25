import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapCount,
} from "./count-logic";

import type {
  AddCountLineRequestDto,
  Count,
  CountDto,
  CountListParams,
  CountPageDto,
  CreateCountRequestDto,
} from "./counts.types";

/*
 * ==========================================
 * STOCK COUNTS API (Inventory Completion v1.5 §2.4)
 * ==========================================
 *
 *   POST  /inventory/stock-counts                       inv.count.create
 *   GET   /inventory/stock-counts                       inv.count.update
 *   GET   /inventory/stock-counts/:id                   inv.count.update
 *   PATCH /inventory/stock-counts/:id/lines             inv.count.update (many)
 *   POST  /inventory/stock-counts/:id/lines             inv.count.update (found stock)
 *   POST  /inventory/stock-counts/:id/actions/approve   inv.count.approve
 *   POST  /inventory/stock-counts/:id/actions/cancel    inv.count.create
 *   POST  /inventory/stock-counts/:id/actions/reverse   inv.count.approve { reason }
 *
 * Every answer but the list is the whole
 * count with its lines: the screen updates
 * from it. (PATCH …/lines/:lineId — one line
 * — is not used: the sheet saves in bulk.)
 */
export async function listCounts(params: CountListParams): Promise<{
  items: Count[];
  total: number;
}> {
  const { data } = await getApiClient().get<CountPageDto>("/inventory/stock-counts", {
    params: {
      page: params.page,
      limit: params.limit,
      warehouse_id: params.warehouseId,
      status: params.status,
      count_type: params.type,
    },
  });

  return { items: data.items.map(mapCount), total: data.total };
}

export async function getCount(countId: string): Promise<Count> {
  const { data } = await getApiClient().get<CountDto>(`/inventory/stock-counts/${countId}`);

  return mapCount(data);
}

export async function createCount(body: CreateCountRequestDto): Promise<Count> {
  const { data } = await getApiClient().post<CountDto>("/inventory/stock-counts", body);

  return mapCount(data);
}

export async function saveCountLines(
  countId: string,
  lines: { line_id: string; counted_qty: number }[],
): Promise<Count> {
  const { data } = await getApiClient().patch<CountDto>(
    `/inventory/stock-counts/${countId}/lines`,
    { lines },
  );

  return mapCount(data);
}

export async function addCountLine(countId: string, body: AddCountLineRequestDto): Promise<Count> {
  const { data } = await getApiClient().post<CountDto>(
    `/inventory/stock-counts/${countId}/lines`,
    body,
  );

  return mapCount(data);
}

export async function approveCount(countId: string): Promise<Count> {
  const { data } = await getApiClient().post<CountDto>(
    `/inventory/stock-counts/${countId}/actions/approve`,
  );

  return mapCount(data);
}

export async function cancelCount(countId: string, reason: string): Promise<Count> {
  const { data } = await getApiClient().post<CountDto>(
    `/inventory/stock-counts/${countId}/actions/cancel`,
    { reason },
  );

  return mapCount(data);
}

/*
 * Undo a posted count: every adjustment and
 * its entry is reversed (INSUFFICIENT_STOCK if
 * the stock was used since).
 */
export async function reverseCount(countId: string, reason: string): Promise<Count> {
  const { data } = await getApiClient().post<CountDto>(
    `/inventory/stock-counts/${countId}/actions/reverse`,
    { reason },
  );

  return mapCount(data);
}
