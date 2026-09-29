/*
 * ==========================================
 * WAREHOUSE
 * ==========================================
 *
 * Warehouse-contract.md §1, §8
 *
 * parent = the restaurant's own warehouse
 *   (no branch, e.g. a central store)
 * child  = a branch's warehouse
 */
export const WAREHOUSE_TYPES = [
  "parent",
  "child",
] as const;

export type WarehouseType = (typeof WAREHOUSE_TYPES)[number];

export const WAREHOUSE_STATUSES = [
  "active",
  "frozen",
] as const;

export type WarehouseStatus = (typeof WAREHOUSE_STATUSES)[number];

export interface WarehouseDto {
  id: string;
  restaurant_profile_id?: string;
  branch_id: string | null;
  code: string;
  name: string;
  warehouse_type: WarehouseType;
  costing_method: string;
  status: WarehouseStatus;
  is_active: boolean;
  frozen_at: string | null;
  frozen_reason: string | null;
  frozen_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Warehouse {
  id: string;
  branchId: string | null;

  /*
   * Technical ID: sent to the API, never
   * shown to people.
   */
  code: string;

  name: string;
  type: WarehouseType;
  costingMethod: string;
  status: WarehouseStatus;
  isActive: boolean;
  frozenAt: string | null;
  frozenReason: string | null;
  frozenBy: string | null;
  createdAt: string;
  updatedAt: string;
}

/*
 * POST /inventory/warehouses — never send
 * restaurant_profile_id, status, frozen_*,
 * timestamps (§ Frontend Rules 5).
 */
export type CreateWarehouseRequestDto =
  | { code: string; name: string; warehouse_type: "parent" }
  | { code: string; name: string; warehouse_type: "child"; branch_id: string };

/*
 * PATCH: only what changed. The contract
 * shows name / code; we never send the hidden
 * code.
 */
export interface UpdateWarehouseRequestDto {
  name?: string;
}

export interface SupplyLinkDto {
  id: string;
  source_warehouse_id: string;
  target_warehouse_id: string;
  priority: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SupplyLink {
  id: string;
  sourceWarehouseId: string;
  targetWarehouseId: string;
  priority: number;
  isActive: boolean;
  createdAt: string;
}

export interface CreateSupplyLinkRequestDto {
  source_warehouse_id: string;
  target_warehouse_id: string;
  priority?: number;
}
