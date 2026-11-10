import { describe, expect, it } from "vitest";

import {
  actionBody,
  atpTotals,
  canActOn,
  mapAtpRow,
  mapReservation,
  newReservationForm,
  sourceLabelKey,
  toCreateReservation,
  validateActionQty,
  validateReservationForm,
} from "./reservations/reservation-logic";

import type { ReservationDto } from "./reservations/reservations.types";

const dto = (over: Partial<ReservationDto> = {}): ReservationDto => ({
  id: "r1",
  item_id: "oil",
  warehouse_id: "w1",
  qty: "10.0000",
  status: "active",
  source_type: "manual",
  ...over,
});

describe("reservations (W4 §7)", () => {
  it("remaining = qty − consumed − released when not sent", () => {
    expect(mapReservation(dto({ consumed_qty: "3.0000", released_qty: "2.5000" })).remainingQty).toBe("4.5");
    expect(mapReservation(dto({ remaining_qty: "7.0000" })).remainingQty).toBe("7.0000");
    expect(mapReservation(dto({ status: "consumed" })).remainingQty).toBe("0");
  });

  it("only an active one with something left can be released / consumed", () => {
    expect(canActOn(mapReservation(dto()))).toBe(true);
    expect(canActOn(mapReservation(dto({ remaining_qty: "0" })))).toBe(false);
    expect(canActOn(mapReservation(dto({ status: "expired" })))).toBe(false);
  });

  it("unknown purposes show as other", () => {
    expect(sourceLabelKey("production")).toBe("reservations.sources.production");
    expect(sourceLabelKey("pos_order")).toBe("reservations.sources.other");
  });

  it("checks item, warehouse, quantity and a future expiry", () => {
    const now = new Date("2026-11-09T10:00:00");
    const form = newReservationForm({ itemId: "oil", warehouseId: "w1", qty: "5" });

    expect(validateReservationForm(form, now)).toEqual({});
    expect(validateReservationForm(newReservationForm(), now)).toEqual({
      itemId: "reservations.errors.itemRequired",
      warehouseId: "reservations.errors.warehouseRequired",
      qty: "reservations.errors.qtyInvalid",
    });
    expect(validateReservationForm({ ...form, qty: "0" }, now).qty).toBe("reservations.errors.qtyInvalid");
    expect(validateReservationForm({ ...form, expiresAt: "2026-11-09T09:00" }, now).expiresAt).toBe("reservations.errors.expiryPast");
    expect(validateReservationForm({ ...form, expiresAt: "2026-11-10T09:00" }, now)).toEqual({});
  });

  it("POST body leaves out empty optional fields", () => {
    expect(toCreateReservation(newReservationForm({ itemId: "oil", warehouseId: "w1", qty: "2,5", notes: "  " }))).toEqual({
      item_id: "oil",
      warehouse_id: "w1",
      qty: 2.5,
      source_type: "manual",
    });

    const body = toCreateReservation(newReservationForm({ itemId: "oil", warehouseId: "w1", qty: "1", notes: "Wedding", expiresAt: "2026-11-10T09:00" }));

    expect(body.notes).toBe("Wedding");
    expect(body.expires_at).toBe(new Date("2026-11-10T09:00").toISOString());
  });

  it("release / consume: empty = all; never more than held", () => {
    expect(validateActionQty("", "4")).toBeNull();
    expect(validateActionQty("4", "4")).toBeNull();
    expect(validateActionQty("4.5", "4")).toBe("reservations.errors.qtyExceeds");
    expect(validateActionQty("-1", "4")).toBe("reservations.errors.qtyInvalid");
    expect(actionBody("")).toEqual({});
    expect(actionBody("1.5")).toEqual({ qty: 1.5 });
  });

  it("available to promise totals across warehouses", () => {
    const rows = [
      mapAtpRow({ warehouse_id: "w1", warehouse_name: "Central", on_hand_qty: "10.0000", reserved_qty: "2.0000", transfer_reserved_qty: "1.0000", available_qty: "7.0000" }),
      mapAtpRow({ warehouse_id: "w2", warehouse_name: "Abdoun", on_hand_qty: "0.5000", reserved_qty: "0.0000", transfer_reserved_qty: "0.0000", available_qty: "0.5000" }),
    ];

    expect(atpTotals(rows)).toEqual({ onHand: "10.5", reserved: "2", transferReserved: "1", available: "7.5" });
  });
});
