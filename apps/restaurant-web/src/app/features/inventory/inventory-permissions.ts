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
 * - Items: Inventory — Items.md §1 (one code
 *   for list, view, create, edit, archive)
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
  itemConfigure: "inv.item.configure",
} as const;

/*
 * ==========================================
 * UNITS OF MEASURE (UOM-contract.md §2)
 * ==========================================
 *
 * Checked against the live catalog (role
 * editor, 2026-09-30): Category (view, create,
 * configure), Convert (view), Item unit (view,
 * configure), Units (view, create, configure).
 *
 * The contract writes "uom.item-unit.*"; the
 * catalog shows the row as "Item unit", which
 * is either spelling — both are accepted
 * ("any of") until the Backend confirms.
 */
export const UOM = {
  categoryView: "uom.category.view",
  categoryCreate: "uom.category.create",
  categoryConfigure: "uom.category.configure",
  unitView: "uom.unit.view",
  unitCreate: "uom.unit.create",
  unitConfigure: "uom.unit.configure",
  itemUnitView: ["uom.item-unit.view", "uom.item_unit.view"],
  itemUnitConfigure: ["uom.item-unit.configure", "uom.item_unit.configure"],
  convertView: "uom.convert.view",
} as const;
