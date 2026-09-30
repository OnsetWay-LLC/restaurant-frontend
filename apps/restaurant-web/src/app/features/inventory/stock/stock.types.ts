/*
 * ==========================================
 * STOCK MOVEMENTS & BALANCES
 * ==========================================
 *
 * Stock Movements & Balances Contract v1.1
 *
 * Quantities arrive as strings ("139.0000");
 * parse only to display (inventory-format.ts).
 */
export const MOVEMENT_TYPES = [
  "receive",
  "issue",
  "waste",
  "adjustment",
  "transfer",
  "count",
] as const;

export type MovementType = (typeof MOVEMENT_TYPES)[number];

/*
 * What the POST accepts today (§3): transfer
 * and count only show up in the history.
 */
export const CREATABLE_MOVEMENT_TYPES = [
  "receive",
  "issue",
  "waste",
  "adjustment",
] as const satisfies readonly MovementType[];

export type CreatableMovementType = (typeof CREATABLE_MOVEMENT_TYPES)[number];

export interface MovementDto {
  id: string;
  branch_id: string | null;
  warehouse_id: string;
  item_id: string;
  movement_type: MovementType;
  qty_entered: string;
  uom_entered_id: string;
  qty_signed: string;
  reversed_movement_id: string | null;
  source_type: string;
  server_received_at: string;
  created_at: string;
  created_by: string | null;
}

export interface Movement {
  id: string;
  branchId: string | null;
  warehouseId: string;
  itemId: string;
  type: MovementType;
  qtyEntered: string;
  uomEnteredId: string;

  /*
   * In the item's base unit, with the sign:
   * this is what changes the balance.
   */
  qtySigned: string;

  /*
   * Set on a correction: the movement it
   * reverses.
   */
  reversedMovementId: string | null;
  sourceType: string;
  receivedAt: string;
  createdBy: string | null;
}

export interface MovementPageDto {
  items: MovementDto[];
  total: number;
  page: number;
  limit: number;
}

export interface MovementListParams {
  page: number;
  limit: number;
  itemId?: string;
  warehouseId?: string;
  branchId?: string;
  type?: MovementType;
  from?: string;
  to?: string;
}

export type CreateMovementRequestDto =
  | {
      item_id: string;
      warehouse_id: string;
      movement_type: CreatableMovementType;
      qty: number;
      uom_id: string;
    }
  | { reversed_movement_id: string };

export interface BalanceRowDto {
  item_id: string;
  sku: string | null;
  item_name: string;
  base_uom_id: string;
  warehouse_id: string;
  branch_id: string | null;
  qty_on_hand: string;
}

export interface BalanceRow {
  itemId: string;
  sku: string | null;
  itemName: string;
  baseUomId: string;
  warehouseId: string;
  branchId: string | null;
  qtyOnHand: string;
}

export interface BalancePageDto {
  items: BalanceRowDto[];
  total: number;
  page: number;
  limit: number;
}

export interface BalanceListParams {
  page: number;
  limit: number;
  itemId?: string;
  warehouseId?: string;
  branchId?: string;
}

export interface ItemBalanceDto {
  item_id: string;
  base_uom_id: string;
  qty_on_hand: string;
  warehouses: {
    warehouse_id: string;
    branch_id: string | null;
    qty_on_hand: string;
  }[];
}

export interface ItemBalance {
  itemId: string;
  baseUomId: string;
  qtyOnHand: string;
  warehouses: {
    warehouseId: string;
    branchId: string | null;
    qtyOnHand: string;
  }[];
}

/*
 * An item we know about: from the items API
 * (inv.item.configure) or, without it, from
 * the balances list (every item that moved
 * is there with its name).
 */
export interface KnownItem {
  id: string;
  name: string;
  sku: string | null;
  baseUomId: string;

  /*
   * Only known from the items API.
   */
  status?: "active" | "archived";
}
