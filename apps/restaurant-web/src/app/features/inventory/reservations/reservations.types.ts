/*
 * ==========================================
 * STOCK RESERVATIONS & AVAILABLE TO PROMISE
 * ==========================================
 *
 * W4 TRF/WHS §7 (FR-INV-010). A reservation
 * HOLDS stock for a purpose — it never moves
 * it. Quantities are in the item's base unit.
 *
 * Statuses: active → consumed | released |
 * expired.
 *
 * The contract gives the request and the
 * statuses but not the row: the fields below
 * are read defensively (remaining = qty −
 * consumed − released when not sent).
 */
export const RESERVATION_STATUSES = [
  "active",
  "consumed",
  "released",
  "expired",
] as const;

export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

/*
 * What the hold is for. The contract leaves
 * source_type open: these are the ones the
 * screen offers; anything else shows as
 * "other".
 */
export const RESERVATION_SOURCES = [
  "manual",
  "production",
  "event",
] as const;

export type ReservationSource = (typeof RESERVATION_SOURCES)[number];

export interface ReservationDto {
  id: string;
  item_id: string;
  item_name?: string | null;
  warehouse_id: string;
  warehouse_name?: string | null;
  qty: string;
  consumed_qty?: string | null;
  released_qty?: string | null;
  remaining_qty?: string | null;
  uom_id?: string | null;
  status: ReservationStatus;
  source_type: string;
  source_ref_id?: string | null;
  notes?: string | null;
  expires_at?: string | null;
  created_at?: string | null;
}

export interface Reservation {
  id: string;
  itemId: string;
  itemName: string | null;
  warehouseId: string;
  warehouseName: string | null;
  qty: string;
  consumedQty: string;
  releasedQty: string;
  remainingQty: string;
  status: ReservationStatus;
  sourceType: string;
  sourceRefId: string | null;
  notes: string | null;
  expiresAt: string | null;
  createdAt: string | null;
}

export interface ReservationListParams {
  itemId?: string;
  warehouseId?: string;
  status?: ReservationStatus;
  sourceType?: string;
}

export interface ReservationForm {
  itemId: string;
  warehouseId: string;
  qty: string;
  uomId: string;
  sourceType: ReservationSource;
  notes: string;

  /*
   * <input type="datetime-local"> value, or "".
   */
  expiresAt: string;
}

export interface CreateReservationDto {
  item_id: string;
  warehouse_id: string;
  qty: number;
  uom_id?: string;
  source_type: string;
  notes?: string;
  expires_at?: string;
}

export type ReservationAction = "release" | "consume";

export interface AtpRowDto {
  warehouse_id: string;
  warehouse_name: string | null;
  on_hand_qty: string;
  reserved_qty: string;
  transfer_reserved_qty: string;
  available_qty: string;
}

export interface AtpRow {
  warehouseId: string;
  warehouseName: string | null;
  onHandQty: string;
  reservedQty: string;
  transferReservedQty: string;
  availableQty: string;
}
