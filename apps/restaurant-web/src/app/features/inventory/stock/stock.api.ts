import {
  getApiClient,
} from "@onsetway/api-client";

import {
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  mapBalanceRow,
  mapItemBalance,
  mapMovement,
} from "./stock-logic";

import type {
  BalanceListParams,
  BalancePageDto,
  BalanceRow,
  CreateMovementRequestDto,
  ItemBalance,
  ItemBalanceDto,
  Movement,
  MovementDto,
  MovementListParams,
  MovementPageDto,
} from "./stock.types";

/*
 * ==========================================
 * STOCK API (Stock Movements & Balances v1.1)
 * ==========================================
 *
 *   POST /inventory/movements           inv.movement.create  §4 (Idempotency-Key!)
 *   GET  /inventory/movements           inv.movement.view    §5
 *   GET  /inventory/items/:id/balance   inv.balance.view     §6
 *   GET  /inventory/balances            inv.balance.view     §7
 *
 * Lists are filtered by the user's branches
 * on the server (§0.1).
 */
export async function listMovements(params: MovementListParams): Promise<{
  items: Movement[];
  total: number;
}> {
  const { data } = await getApiClient().get<MovementPageDto>("/inventory/movements", {
    params: {
      page: params.page,
      limit: params.limit,
      item_id: params.itemId,
      warehouse_id: params.warehouseId,
      branch_id: params.branchId,
      movement_type: params.type,
      from: params.from,
      to: params.to,
    },
  });

  return { items: data.items.map(mapMovement), total: data.total };
}

export async function createMovement(
  body: CreateMovementRequestDto,
  idempotencyKey: string,
): Promise<Movement> {
  const { data } = await getApiClient().post<MovementDto>("/inventory/movements", body, {
    headers: { [IDEMPOTENCY_HEADER]: idempotencyKey },
  });

  return mapMovement(data);
}

export async function listBalances(params: BalanceListParams): Promise<{
  items: BalanceRow[];
  total: number;
}> {
  const { data } = await getApiClient().get<BalancePageDto>("/inventory/balances", {
    params: {
      page: params.page,
      limit: params.limit,
      item_id: params.itemId,
      warehouse_id: params.warehouseId,
      branch_id: params.branchId,
    },
  });

  return { items: data.items.map(mapBalanceRow), total: data.total };
}

/*
 * Every balance row the user can see (100 per
 * page, at most 10 pages): the source of item
 * names for the ledger and the movement form.
 */
export async function listAllBalances(): Promise<BalanceRow[]> {
  const rows: BalanceRow[] = [];

  for (let page = 1; page <= 10; page += 1) {
    const { items, total } = await listBalances({ page, limit: 100 });

    rows.push(...items);

    if (rows.length >= total || items.length === 0) {
      break;
    }
  }

  return rows;
}

export async function getItemBalance(itemId: string): Promise<ItemBalance> {
  const { data } = await getApiClient().get<ItemBalanceDto>(
    `/inventory/items/${itemId}/balance`,
  );

  return mapItemBalance(data);
}
