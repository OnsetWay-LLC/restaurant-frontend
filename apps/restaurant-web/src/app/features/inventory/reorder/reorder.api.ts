import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapReorderAlert,
  mapReorderPolicy,
} from "./reorder-logic";

import type {
  ReorderAlert,
  ReorderAlertPageDto,
  ReorderAlertParams,
  ReorderPolicy,
  ReorderPolicyDto,
  ReorderPolicyRequestDto,
} from "./reorder.types";

/*
 * ==========================================
 * REORDER API (Inventory Completion v1.5 §3.3)
 * ==========================================
 *
 *   GET /inventory/items/:id/reorder-policy   inv.reorder_alert.view
 *   PUT /inventory/items/:id/reorder-policy   inv.reorder_policy.configure (head office)
 *   GET /inventory/reorder-alerts             inv.reorder_alert.view
 */
export async function getReorderPolicy(itemId: string): Promise<ReorderPolicy> {
  const { data } = await getApiClient().get<ReorderPolicyDto>(
    `/inventory/items/${itemId}/reorder-policy`,
  );

  return mapReorderPolicy(data);
}

export async function setReorderPolicy(
  itemId: string,
  body: ReorderPolicyRequestDto,
): Promise<ReorderPolicy> {
  const { data } = await getApiClient().put<ReorderPolicyDto>(
    `/inventory/items/${itemId}/reorder-policy`,
    body,
  );

  return mapReorderPolicy(data);
}

export async function listReorderAlerts(params: ReorderAlertParams): Promise<{
  items: ReorderAlert[];
  total: number;
}> {
  const { data } = await getApiClient().get<ReorderAlertPageDto>("/inventory/reorder-alerts", {
    params: {
      page: params.page,
      limit: params.limit,
      status: params.status,
      branch_id: params.branchId,
      item_id: params.itemId,
    },
  });

  return { items: data.items.map(mapReorderAlert), total: data.total };
}
