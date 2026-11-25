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
 * store  = the branch's shelves inside the
 *   restaurant (2026-11-15): made by the
 *   server with the branch (one "Main shelf"),
 *   never created by hand, not counted in the
 *   warehouse limit.
 *
 * WAREHOUSE_TYPES = what people can create.
 */
export const WAREHOUSE_TYPES = [
  "parent",
  "child",
] as const;

export type WarehouseType = (typeof WAREHOUSE_TYPES)[number] | "store";

export const WAREHOUSE_STATUSES = [
  "active",
  "frozen",
] as const;

export type WarehouseStatus = (typeof WAREHOUSE_STATUSES)[number];

/*
 * Inventory Completion v1.5 §1.1
 *
 * People pick one of the first four; the
 * last two belong to the two system
 * warehouses the server makes by itself
 * (goods in transit, scrap).
 */
export const STORAGE_KINDS = [
  "general",
  "cold_storage",
  "freezer",
  "kitchen_prep",
] as const;

export type StorageKind = (typeof STORAGE_KINDS)[number];

export const SYSTEM_STORAGE_KINDS = [
  "in_transit",
  "scrap",
] as const;

export type SystemStorageKind = (typeof SYSTEM_STORAGE_KINDS)[number];

export type AnyStorageKind = StorageKind | SystemStorageKind;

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
  /*
   * v1.5 §1.1 — older servers don't send
   * them (read as general / not system).
   */
  storage_kind?: AnyStorageKind | null;
  is_system?: boolean;
  is_store?: boolean;

  /*
   * Archive contract (2026-10-21): set when
   * archived.
   */
  archived_at?: string | null;

  /*
   * Weekly edits v2 §1: where its stock goes
   * when it's archived (not set = archiving
   * a warehouse with stock is refused).
   */
  relocation_warehouse_id?: string | null;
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
  storageKind: AnyStorageKind;

  /*
   * In transit / scrap: made by the server,
   * never edited, frozen or moved by hand
   * (SYSTEM_WAREHOUSE_LOCKED).
   */
  isSystem: boolean;

  /*
   * The branch's store (shelves inside the
   * restaurant).
   */
  isStore: boolean;

  /*
   * Archived (hidden from the default list;
   * "Restore" brings it back).
   */
  archivedAt: string | null;

  /*
   * Archiving moves the stock here first
   * (at cost, earliest expiry first).
   */
  relocationWarehouseId: string | null;
}

/*
 * POST /inventory/warehouses — never send
 * restaurant_profile_id, status, frozen_*,
 * timestamps (§ Frontend Rules 5).
 */
export type CreateWarehouseRequestDto = (
  | { code: string; name: string; warehouse_type: "parent" }
  | { code: string; name: string; warehouse_type: "child"; branch_id: string }
) & {
  storage_kind?: StorageKind;
  relocation_warehouse_id?: string;
};

/*
 * PATCH: only what changed. The contract
 * shows name / code; we never send the hidden
 * code.
 */
export interface UpdateWarehouseRequestDto {
  name?: string;
  storage_kind?: StorageKind;

  /*
   * null = no relocation warehouse.
   */
  relocation_warehouse_id?: string | null;
}
