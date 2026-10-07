import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapBatchDetail,
  mapBatchPage,
  mapInventorySettings,
} from "./batch-logic";

import type {
  BatchDetail,
  BatchDetailDto,
  BatchListParams,
  BatchPage,
  BatchPageDto,
  InventorySettings,
  InventorySettingsDto,
  UpdateInventorySettingsDto,
} from "./batches.types";

/*
 * ==========================================
 * BATCHES API (Batches, Expiry & FEFO v1.2)
 * ==========================================
 *
 *   GET  /inventory/batches              inv.batch.view           §5
 *   GET  /inventory/batches/:id          inv.batch.view           §5
 *   POST /inventory/batches/:id/block    inv.batch.block          §5 { reason }
 *   POST /inventory/batches/:id/unblock  inv.batch.block          §5
 *   GET  /inventory/settings             inv.settings.configure   §6
 *   PUT  /inventory/settings             inv.settings.configure   §6 (only what changed)
 *
 * Batch lists are filtered by the user's
 * branches on the server.
 */
export async function listBatches(params: BatchListParams): Promise<BatchPage> {
  const { data } = await getApiClient().get<BatchPageDto>("/inventory/batches", {
    params: {
      page: params.page,
      limit: params.limit,
      item_id: params.itemId,
      warehouse_id: params.warehouseId,
      branch_id: params.branchId,
      status: params.status,
      expiring_within_days: params.expiringWithinDays,
      include_depleted: params.includeDepleted ? "true" : undefined,
    },
  });

  return mapBatchPage(data);
}

/*
 * Every batch the user can see, used up ones
 * too (100 per page, at most 10 pages):
 * batch numbers for the ledger — movements
 * only carry batch_id.
 */
export async function listAllBatchNumbers(): Promise<Map<string, string>> {
  const numbers = new Map<string, string>();
  let seen = 0;

  for (let page = 1; page <= 10; page += 1) {
    const { items, total } = await listBatches({ page, limit: 100, includeDepleted: true });

    for (const row of items) {
      numbers.set(row.batchId, row.batchNo);
    }

    seen += items.length;

    if (seen >= total || items.length === 0) {
      break;
    }
  }

  return numbers;
}

export async function getBatch(batchId: string): Promise<BatchDetail> {
  const { data } = await getApiClient().get<BatchDetailDto>(`/inventory/batches/${batchId}`);

  return mapBatchDetail(data);
}

export async function blockBatch(batchId: string, reason: string): Promise<BatchDetail> {
  const { data } = await getApiClient().post<BatchDetailDto>(
    `/inventory/batches/${batchId}/block`,
    { reason },
  );

  return mapBatchDetail(data);
}

export async function unblockBatch(batchId: string): Promise<BatchDetail> {
  const { data } = await getApiClient().post<BatchDetailDto>(
    `/inventory/batches/${batchId}/unblock`,
  );

  return mapBatchDetail(data);
}

export async function getInventorySettings(): Promise<InventorySettings> {
  const { data } = await getApiClient().get<InventorySettingsDto>("/inventory/settings");

  return mapInventorySettings(data);
}

export async function updateInventorySettings(
  body: UpdateInventorySettingsDto,
): Promise<InventorySettings> {
  const { data } = await getApiClient().put<InventorySettingsDto>("/inventory/settings", body);

  return mapInventorySettings(data);
}
