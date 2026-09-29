/*
 * ==========================================
 * INVENTORY PERMISSION CODES
 * ==========================================
 *
 * One place for every inventory code, so a
 * rename on the Backend is a one-line change.
 *
 * Source:
 * - Stock Movements & Balances Contract §2
 *   (movement / balance)
 * - Warehouse-contract.md §9–11 (supply links)
 * - Warehouse CRUD + freeze: the contract has
 *   none; read from the live permission
 *   catalog (GET /security/permissions,
 *   module INV) on 2026-09-29. There is no
 *   separate "unfreeze" code: freeze covers
 *   both (see docs/planning/backend-questions-warehouses.md).
 */
export const INV = {
  warehouseView: "inv.warehouse.view",
  warehouseCreate: "inv.warehouse.create",
  warehouseUpdate: "inv.warehouse.update",
  warehouseFreeze: "inv.warehouse.freeze",
  supplyLinkView: "inv.warehouse_supply_link.view",
  supplyLinkCreate: "inv.warehouse_supply_link.create",
  movementView: "inv.movement.view",
  movementCreate: "inv.movement.create",
  balanceView: "inv.balance.view",
} as const;
