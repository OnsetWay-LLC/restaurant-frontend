/*
 * ==========================================
 * SHELVES (LOCATIONS)
 * ==========================================
 *
 * Inventory Completion v1.5 §1.2–§1.6
 *
 * Every warehouse has shelves; every stock
 * movement lands on one. Quantities are in
 * the item's BASE unit, as strings
 * ("80.0000").
 */
export interface LocationDto {
  id: string;
  warehouse_id: string;
  code: string;
  name: string;
  is_active: boolean;

  /*
   * Sum of every item on the shelf (the list
   * only).
   */
  qty_on_hand?: string | null;
  created_at: string;
  created_by?: string | null;
  updated_at: string | null;
  updated_by?: string | null;
}

export interface Location {
  id: string;
  warehouseId: string;

  /*
   * The shelf label people read on the
   * shelf itself (A-01); saved upper-case.
   */
  code: string;
  name: string;
  isActive: boolean;
  qtyOnHand: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateLocationRequestDto {
  code: string;
  name: string;
}

export interface UpdateLocationRequestDto {
  code?: string;
  name?: string;
  is_active?: boolean;
}

/*
 * GET /inventory/location-balances — one row
 * per item + shelf + batch.
 */
export interface LocationBalanceDto {
  warehouse_id: string;

  /*
   * null = stock from before shelves (not on
   * any shelf yet).
   */
  location_id: string | null;
  location_code: string | null;
  location_name: string | null;
  item_id: string;
  item_sku: string | null;
  item_name: string;

  /*
   * null = stock without a batch.
   */
  batch_id: string | null;
  batch_no: string | null;
  expiry_date: string | null;
  qty_on_hand: string;
}

export interface LocationBalance {
  warehouseId: string;
  locationId: string | null;
  locationCode: string | null;
  locationName: string | null;
  itemId: string;
  itemSku: string | null;
  itemName: string;
  batchId: string | null;
  batchNo: string | null;
  expiryDate: string | null;
  qtyOnHand: string;
}

export interface LocationBalanceParams {
  warehouseId: string;
  locationId?: string;

  /*
   * true = only stock that isn't on a shelf.
   */
  unassigned?: boolean;
  itemId?: string;
  includeZero?: boolean;
}

/*
 * GET /inventory/items/:id/default-locations
 */
export interface DefaultLocationDto {
  item_id: string;
  warehouse_id: string;
  warehouse_code: string;
  warehouse_name: string;
  branch_id: string | null;
  location_id: string;
  location_code: string;
  location_name: string;
}

export interface DefaultLocation {
  itemId: string;
  warehouseId: string;
  warehouseName: string;
  branchId: string | null;
  locationId: string;
  locationCode: string;
  locationName: string;
}

/*
 * POST /inventory/relocations (§1.6): from one
 * shelf to another in the same warehouse.
 */
export interface RelocationRequestDto {
  item_id: string;
  warehouse_id: string;

  /*
   * null = from the stock that isn't on a
   * shelf.
   */
  from_location_id: string | null;
  to_location_id: string;
  batch_id?: string;
  qty: number;
  uom_id: string;
  reason?: string;
}
