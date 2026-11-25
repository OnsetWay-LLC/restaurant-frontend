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
  "production",
  /*
   * Posting a purchase return (2026-11): made
   * by the system only, never in the create
   * list. Old returns came as issue with
   * source_type "pur_return" (see
   * movementTypeOf).
   */
  "supplier_return",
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
  receive_kind?: ReceiveKind | null;
  supplier_id?: string | null;
  supplier_name?: string | null;
  server_received_at: string;
  created_at: string;
  created_by: string | null;
  /*
   * Batches v1.2 §1.3 — null = stock from
   * before batches.
   */
  batch_id?: string | null;
  movement_group_id?: string | null;
  reason?: string | null;
  /*
   * Costing v1.3 §2 — per BASE unit; null on
   * movements from before costing.
   */
  unit_cost?: string | null;
  total_cost?: string | null;
  /*
   * Inventory Completion v1.5 §1.5 — the shelf
   * (null = from before shelves).
   */
  location_id?: string | null;
  /*
   * 2026-11-19: an issue / waste / adjustment
   * / opening receipt makes a POSTED voucher
   * by itself (its number starts `reason`)
   * and this entry. null / missing = none.
   */
  journal_entry?: JournalEntryRefDto | null;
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
  receiveKind: ReceiveKind | null;
  supplierId: string | null;
  supplierName: string | null;
  receivedAt: string;
  createdBy: string | null;

  /*
   * null = old stock (no batch).
   */
  batchId: string | null;

  /*
   * One request (e.g. an issue split over
   * two batches) = one group.
   */
  groupId: string | null;

  /*
   * Note / why FEFO was skipped.
   */
  reason: string | null;

  /*
   * Cost per BASE unit at the time, and
   * unit cost × signed qty. null = before
   * costing.
   */
  unitCost: string | null;
  totalCost: string | null;

  /*
   * The shelf (null = from before shelves).
   */
  locationId: string | null;

  /*
   * The entry this movement posted (link by
   * its number), or null.
   */
  journalEntry: JournalEntryRef | null;
}

/*
 * ==========================================
 * POST RESPONSE (Batches v1.2 §1.2)
 * ==========================================
 *
 * One request → a group of movements: an
 * issue of 7 may take 5 from batch A and 2
 * from batch B. `allocations` is what people
 * should see.
 */
export interface AllocationDto {
  movement_id: string;
  batch_id: string | null;
  batch_no: string | null;
  expiry_date: string | null;
  qty_signed: string;
  location_id?: string | null;
}

export interface MovementGroupDto {
  movement_group_id: string;
  movement_type: MovementType;
  item_id: string;
  warehouse_id: string;
  branch_id: string | null;
  qty_signed_total: string;
  allocations: AllocationDto[];
  movements: MovementDto[];
  /*
   * v1.2 §2.2 — the entry this movement
   * posted; null before accounting is set up
   * or when the value is zero.
   */
  journal_entry?: JournalEntryRefDto | null;
}

export interface JournalEntryRefDto {
  id: string;
  entry_number: string;
}

export interface JournalEntryRef {
  id: string;
  entryNumber: string;
}

export interface Allocation {
  movementId: string;
  batchId: string | null;
  batchNo: string | null;
  expiryDate: string | null;
  qtySigned: string;
  locationId: string | null;
}

export interface MovementGroup {
  groupId: string;
  type: MovementType;
  itemId: string;
  warehouseId: string;
  qtySignedTotal: string;
  allocations: Allocation[];
  movements: Movement[];
  journalEntry: JournalEntryRef | null;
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
  batchId?: string;
}

/*
 * Batch fields (v1.2 §2) and unit cost (v1.3
 * §1) depend on the type — see
 * toCreateMovementRequest.
 */
export interface NewMovementRequestDto {
  item_id: string;
  warehouse_id: string;
  movement_type: CreatableMovementType;
  qty: number;
  uom_id: string;
  batch_no?: string;
  expiry_date?: string;
  supplier_batch_ref?: string;
  batch_id?: string;
  reason?: string;
  unit_cost?: number;
  /*
   * v1.5 §1.5: required on receive /
   * adjustment + unless the item has a
   * default shelf there; optional going out
   * (empty = FEFO over every shelf).
   */
  location_id?: string;
  /*
   * No supplier_id: a receive with a supplier
   * is refused (422 USE_GOODS_RECEIPT) — that
   * is a goods receipt in Purchasing.
   */
}

/*
 * Where incoming stock came from (2026-11-16,
 * read only): opening stock (no supplier),
 * a supplier, a transfer in, a surplus
 * adjustment; null for stock going out.
 */
export const RECEIVE_KINDS = ["opening", "supplier", "transfer", "adjustment"] as const;
export type ReceiveKind = (typeof RECEIVE_KINDS)[number];

/*
 * Kept here (not in stock-logic) so batch-logic
 * can use it without a circular import.
 */
export function receiveKindOf(value: unknown): ReceiveKind | null {
  return (RECEIVE_KINDS as readonly string[]).includes(String(value)) ? (value as ReceiveKind) : null;
}

export type CreateMovementRequestDto =
  | NewMovementRequestDto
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
