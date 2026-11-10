import {
  parseQty,
  readQtyInput,
} from "../inventory-format";

import {
  RESERVATION_SOURCES,
  type AtpRow,
  type AtpRowDto,
  type CreateReservationDto,
  type Reservation,
  type ReservationDto,
  type ReservationForm,
  type ReservationSource,
  type ReservationStatus,
} from "./reservations.types";

/*
 * ==========================================
 * RESERVATIONS — PURE LOGIC (W4 §7)
 * ==========================================
 */
const qtyText = (value: number): string => String(Math.round(value * 10_000) / 10_000);

export function mapReservation(dto: ReservationDto): Reservation {
  const consumed = dto.consumed_qty ?? "0";
  const released = dto.released_qty ?? "0";
  const remaining =
    dto.remaining_qty ??
    (dto.status === "active" ? qtyText(Math.max(0, parseQty(dto.qty) - parseQty(consumed) - parseQty(released))) : "0");

  return {
    id: dto.id,
    itemId: dto.item_id,
    itemName: dto.item_name ?? null,
    warehouseId: dto.warehouse_id,
    warehouseName: dto.warehouse_name ?? null,
    qty: dto.qty,
    consumedQty: consumed,
    releasedQty: released,
    remainingQty: remaining,
    status: dto.status,
    sourceType: dto.source_type,
    sourceRefId: dto.source_ref_id ?? null,
    notes: dto.notes ?? null,
    expiresAt: dto.expires_at ?? null,
    createdAt: dto.created_at ?? null,
  };
}

/*
 * Known purpose → its label key; anything
 * else → "other".
 */
export function sourceLabelKey(sourceType: string): string {
  return RESERVATION_SOURCES.includes(sourceType as ReservationSource)
    ? `reservations.sources.${sourceType}`
    : "reservations.sources.other";
}

export function canActOn(reservation: Reservation): boolean {
  return reservation.status === "active" && parseQty(reservation.remainingQty) > 0;
}

export function newReservationForm(defaults: Partial<ReservationForm> = {}): ReservationForm {
  return {
    itemId: "",
    warehouseId: "",
    qty: "",
    uomId: "",
    sourceType: "manual",
    notes: "",
    expiresAt: "",
    ...defaults,
  };
}

export type ReservationFormErrors = Partial<Record<keyof ReservationForm, string>>;

/*
 * Item, warehouse, a quantity above zero; an
 * expiry, if given, in the future
 * (EXPIRY_IN_THE_PAST).
 */
export function validateReservationForm(form: ReservationForm, now: Date): ReservationFormErrors {
  const errors: ReservationFormErrors = {};

  if (!form.itemId) {
    errors.itemId = "reservations.errors.itemRequired";
  }

  if (!form.warehouseId) {
    errors.warehouseId = "reservations.errors.warehouseRequired";
  }

  const qty = readQtyInput(form.qty);

  if (qty === null || qty <= 0) {
    errors.qty = "reservations.errors.qtyInvalid";
  }

  if (form.expiresAt) {
    const at = new Date(form.expiresAt);

    if (Number.isNaN(at.getTime())) {
      errors.expiresAt = "reservations.errors.expiryInvalid";
    } else if (at.getTime() <= now.getTime()) {
      errors.expiresAt = "reservations.errors.expiryPast";
    }
  }

  return errors;
}

export function toCreateReservation(form: ReservationForm): CreateReservationDto {
  const notes = form.notes.trim();

  return {
    item_id: form.itemId,
    warehouse_id: form.warehouseId,
    qty: readQtyInput(form.qty) ?? 0,
    ...(form.uomId ? { uom_id: form.uomId } : {}),
    source_type: form.sourceType,
    ...(notes ? { notes } : {}),
    ...(form.expiresAt ? { expires_at: new Date(form.expiresAt).toISOString() } : {}),
  };
}

/*
 * Release / consume: empty = all that's left;
 * otherwise above zero and not more than the
 * remainder (QTY_EXCEEDS_RESERVED).
 */
export function validateActionQty(text: string, remaining: string): string | null {
  if (!text.trim()) {
    return null;
  }

  const qty = readQtyInput(text);

  if (qty === null || qty <= 0) {
    return "reservations.errors.qtyInvalid";
  }

  if (qty > parseQty(remaining)) {
    return "reservations.errors.qtyExceeds";
  }

  return null;
}

export function actionBody(text: string): { qty?: number } {
  const qty = text.trim() ? readQtyInput(text) : null;

  return qty !== null ? { qty } : {};
}

export const STATUS_TONE: Record<ReservationStatus, "active" | "success" | "inactive" | "warning"> = {
  active: "active",
  consumed: "success",
  released: "inactive",
  expired: "warning",
};

export function mapAtpRow(dto: AtpRowDto): AtpRow {
  return {
    warehouseId: dto.warehouse_id,
    warehouseName: dto.warehouse_name ?? null,
    onHandQty: dto.on_hand_qty,
    reservedQty: dto.reserved_qty,
    transferReservedQty: dto.transfer_reserved_qty,
    availableQty: dto.available_qty,
  };
}

/*
 * Totals across warehouses (base unit).
 */
export function atpTotals(rows: readonly AtpRow[]) {
  const sum = (pick: (row: AtpRow) => string) => qtyText(rows.reduce((total, row) => total + parseQty(pick(row)), 0));

  return {
    onHand: sum((row) => row.onHandQty),
    reserved: sum((row) => row.reservedQty),
    transferReserved: sum((row) => row.transferReservedQty),
    available: sum((row) => row.availableQty),
  };
}
