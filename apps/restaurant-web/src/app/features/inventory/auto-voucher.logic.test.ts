import { describe, expect, it } from "vitest";

import { buildSettingsPatch } from "../settings/inventory/inventory-settings-logic";

import { mapInventorySettings } from "./batches/batch-logic";

import type { InventorySettings, InventorySettingsDto } from "./batches/batches.types";

import { mapMovement, mapMovementGroup, splitMovementReason, voucherSearchPath } from "./stock/stock-logic";

import type { MovementDto } from "./stock/stock.types";

import { HIDDEN_BASE_EFFECTS, mapVoucher, offeredBaseEffects, offeredVoucherTypes } from "./vouchers/voucher-logic";

import type { VoucherDto } from "./vouchers/vouchers.types";

/*
 * 2026-11-19 contract: receipts from a supplier
 * go through goods receipts; direct movements
 * make a POSTED voucher by themselves.
 */
describe("the voucher a direct movement made", () => {
  it("splits the voucher number off the start of the note", () => {
    expect(splitMovementReason("OUT-HQ-000045 · kitchen")).toEqual({ voucherNumber: "OUT-HQ-000045", note: "kitchen" });
    expect(splitMovementReason("KIT-HQ-000001")).toEqual({ voucherNumber: "KIT-HQ-000001", note: null });
    expect(splitMovementReason("IN-000003: opening count")).toEqual({ voucherNumber: "IN-000003", note: "opening count" });
    expect(splitMovementReason("  OUT-BR2-000010 — هدر تالف ")).toEqual({ voucherNumber: "OUT-BR2-000010", note: "هدر تالف" });
    expect(splitMovementReason("[IN-HQ-000007] surplus")).toEqual({ voucherNumber: "IN-HQ-000007", note: "surplus" });
  });

  it("a plain note stays a note; nothing → nothing", () => {
    expect(splitMovementReason("customer request")).toEqual({ voucherNumber: null, note: "customer request" });
    expect(splitMovementReason("OUT-HQ-12 short")).toEqual({ voucherNumber: null, note: "OUT-HQ-12 short" });
    expect(splitMovementReason("Out-hq-000045")).toEqual({ voucherNumber: null, note: "Out-hq-000045" });
    expect(splitMovementReason("OUT-HQ-000045x")).toEqual({ voucherNumber: null, note: "OUT-HQ-000045x" });
    expect(splitMovementReason(null)).toEqual({ voucherNumber: null, note: null });
    expect(splitMovementReason("   ")).toEqual({ voucherNumber: null, note: null });
  });

  it("links to the vouchers list searched by that number, on the right direction", () => {
    expect(voucherSearchPath("OUT-HQ-000045", "out")).toBe("/inventory/vouchers?search=OUT-HQ-000045&direction=out");
    expect(voucherSearchPath("IN-HQ-000007", "in")).toBe("/inventory/vouchers?search=IN-HQ-000007&direction=in");
    expect(voucherSearchPath("X-000001", "neutral")).toContain("direction=out");
  });

  it("the movement carries its journal entry (number shown, id only for the link)", () => {
    const dto: MovementDto = { id: "m1", branch_id: null, warehouse_id: "w1", item_id: "rice", movement_type: "waste", qty_entered: "2", uom_entered_id: "kg", qty_signed: "-2.0000", reversed_movement_id: null, source_type: "manual", server_received_at: "2026-11-19T10:00:00Z", created_at: "2026-11-19T10:00:00Z", created_by: null, reason: "OUT-HQ-000045", journal_entry: { id: "je-1", entry_number: "JE-2026-000123" } };

    expect(mapMovement(dto).journalEntry).toEqual({ id: "je-1", entryNumber: "JE-2026-000123" });
    expect(mapMovement({ ...dto, journal_entry: undefined }).journalEntry).toBeNull();
    // An old single-movement answer keeps it on the group.
    expect(mapMovementGroup(dto).journalEntry).toEqual({ id: "je-1", entryNumber: "JE-2026-000123" });
  });
});

describe("vouchers: automatic ones, no purchase type", () => {
  const types = [
    { id: "t-open", baseEffect: "opening" as const },
    { id: "t-buy", baseEffect: "purchase" as const },
    { id: "t-adj", baseEffect: "adjustment" as const },
  ];

  it("the form never offers a purchase type (a draft that has one keeps it)", () => {
    expect(HIDDEN_BASE_EFFECTS).toContain("purchase");
    expect(offeredVoucherTypes(types).map((type) => type.id)).toEqual(["t-open", "t-adj"]);
    expect(offeredVoucherTypes(types, "t-buy").map((type) => type.id)).toEqual(["t-open", "t-buy", "t-adj"]);
  });

  it("a new type can't take the purchase effect; one already set to it keeps it", () => {
    expect(offeredBaseEffects("in")).toEqual(["opening", "adjustment"]);
    expect(offeredBaseEffects("in", "purchase")).toEqual(["purchase", "opening", "adjustment"]);
    expect(offeredBaseEffects("out")).toEqual(["issue", "waste", "adjustment"]);
  });

  it("is_automatic maps to isAutomatic (missing = false)", () => {
    const dto = {
      id: "v1",
      voucher_number: "OUT-HQ-000045",
      direction: "out",
      voucher_type_id: "t",
      voucher_type_code: "WASTE",
      voucher_type_name: "هدر",
      base_effect: "waste",
      warehouse_id: "w1",
      warehouse_code: "MAIN",
      warehouse_name: "Main",
      branch_id: null,
      supplier_id: null,
      supplier_name: null,
      reference_no: null,
      notes: null,
      status: "posted",
      lines_count: 1,
      total_cost: "2.0000",
      created_at: "2026-11-19T00:00:00Z",
      created_by: null,
      updated_at: null,
      updated_by: null,
      posted_at: "2026-11-19T00:00:00Z",
      posted_by: null,
      cancelled_at: null,
      cancelled_by: null,
      cancel_reason: null,
      reversed_at: null,
      reversed_by: null,
      reverse_reason: null,
    } satisfies VoucherDto;

    expect(mapVoucher({ ...dto, is_automatic: true }).isAutomatic).toBe(true);
    expect(mapVoucher(dto).isAutomatic).toBe(false);
    expect(mapVoucher({ ...dto, is_automatic: true }).referenceNo).toBeNull();
  });
});

describe("inventory settings: automatic voucher for direct movements", () => {
  const dto: InventorySettingsDto = { id: 1, allow_negative_stock: false, near_expiry_alert_days: 14, updated_at: null, updated_by: null };

  it("missing = on (the default); false stays false", () => {
    expect(mapInventorySettings(dto).autoVoucherForMovements).toBe(true);
    expect(mapInventorySettings({ ...dto, auto_voucher_for_movements: false }).autoVoucherForMovements).toBe(false);
  });

  it("PUT sends it only when it changed", () => {
    const current: InventorySettings = mapInventorySettings(dto);
    const form = { nearExpiryAlertDays: "14", allowNegativeStock: false, autoVoucherForMovements: true };

    expect(buildSettingsPatch(current, form)).toEqual({});
    expect(buildSettingsPatch(current, { ...form, autoVoucherForMovements: false })).toEqual({ auto_voucher_for_movements: false });
  });
});
