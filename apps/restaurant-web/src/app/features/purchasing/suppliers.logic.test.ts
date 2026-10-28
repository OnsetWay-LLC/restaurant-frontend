import { describe, expect, it } from "vitest";

import { entryActions } from "../accounting/accounting-logic";

import { mapMovementGroup, movementFormSchema, NEW_MOVEMENT, toCreateMovementRequest } from "../inventory/stock/stock-logic";

import {
  buildSupplierPatch,
  mapSupplier,
  statusPatch,
  supplierFormSchema,
  supplierStatusActions,
  toCreateSupplierRequest,
} from "./suppliers/supplier-logic";

import type { SupplierDto } from "./suppliers/suppliers.types";

const dto: SupplierDto = {
  id: "s1",
  code: "SUP-0001",
  name: "Veg Co",
  tax_registration_no: null,
  phone: "0790000000",
  email: null,
  payment_terms_days: 30,
  category: null,
  status: "active",
  blacklist_reason: null,
  payable_account_id: "acc-1",
  payable_account_code: "210101",
  payable_account_name: "Veg Co",
  created_at: "2026-10-05T09:39:57.841Z",
  created_by: "u1",
  updated_at: null,
  updated_by: null,
};

const supplier = mapSupplier(dto);

const form = {
  name: "Veg Co",
  taxNo: "",
  phone: "0790000000",
  email: "",
  paymentTermsDays: "30",
  category: "",
};

describe("suppliers (Postings & Suppliers v1.2 §1)", () => {
  it("maps the supplier with its payables account", () => {
    expect(supplier).toMatchObject({
      code: "SUP-0001",
      paymentTermsDays: 30,
      payableAccountCode: "210101",
      taxNo: null,
    });
  });

  it("form: name required; email, phone, terms 0–365 checked", () => {
    expect(supplierFormSchema.safeParse(form).success).toBe(true);
    expect(supplierFormSchema.safeParse({ ...form, name: " " }).success).toBe(false);
    expect(supplierFormSchema.safeParse({ ...form, email: "nope" }).success).toBe(false);
    expect(supplierFormSchema.safeParse({ ...form, email: "veg@example.com" }).success).toBe(true);
    expect(supplierFormSchema.safeParse({ ...form, paymentTermsDays: "366" }).success).toBe(false);
    expect(supplierFormSchema.safeParse({ ...form, paymentTermsDays: "2.5" }).success).toBe(false);
    // After-test §B: international format; an old saved number may stay untouched.
    expect(supplierFormSchema.safeParse({ ...form, phone: "+96279" }).success).toBe(false);
    expect(supplierFormSchema.safeParse({ ...form, phone: "+962791234567" }).success).toBe(true);
    expect(supplierFormSchema.safeParse({ ...form, phone: "0790000000" }).success).toBe(true);
  });

  it("create: empty optional fields are left out", () => {
    expect(toCreateSupplierRequest({ ...form, paymentTermsDays: "" })).toEqual({
      name: "Veg Co",
      phone: "0790000000",
    });
    expect(
      toCreateSupplierRequest({ ...form, taxNo: " 123 ", category: "Veg", email: "a@b.co" }),
    ).toMatchObject({ tax_registration_no: "123", category: "Veg", email: "a@b.co", payment_terms_days: 30 });
  });

  it("patch: only what changed; an emptied field → null", () => {
    expect(buildSupplierPatch(supplier, form)).toEqual({});
    expect(buildSupplierPatch(supplier, { ...form, phone: "" })).toEqual({ phone: null });
    expect(buildSupplierPatch(supplier, { ...form, name: "Veg Co 2", paymentTermsDays: "" })).toEqual({
      name: "Veg Co 2",
      payment_terms_days: 0,
    });
  });

  it("status actions per status; blacklist carries its reason", () => {
    expect(supplierStatusActions("active")).toEqual(["deactivate", "blacklist"]);
    expect(supplierStatusActions("inactive")).toEqual(["activate", "blacklist"]);
    expect(supplierStatusActions("blacklisted")).toEqual(["activate", "deactivate"]);
    expect(statusPatch("blacklist", " late deliveries ")).toEqual({
      status: "blacklisted",
      blacklist_reason: "late deliveries",
    });
    expect(statusPatch("activate")).toEqual({ status: "active" });
  });
});

describe("receipt from a supplier (§2.1)", () => {
  const receipt = {
    ...NEW_MOVEMENT,
    type: "receive" as const,
    itemId: "i1",
    warehouseId: "w1",
    qty: "2",
    uomId: "kg",
    batchNo: "B-1",
    expiryDate: "2099-01-01",
    unitCost: "3",
    locationId: "a",
  };

  it("supplier required when 'from a supplier' is picked", () => {
    expect(movementFormSchema.safeParse({ ...receipt, source: "supplier", supplierId: "" }).success).toBe(false);
    expect(movementFormSchema.safeParse({ ...receipt, source: "supplier", supplierId: "s1" }).success).toBe(true);
    expect(movementFormSchema.safeParse({ ...receipt, source: "opening", supplierId: "" }).success).toBe(true);
  });

  it("supplier_id only on a receipt from a supplier (opening stock: none)", () => {
    expect(toCreateMovementRequest({ ...receipt, source: "supplier", supplierId: "s1" })).toMatchObject({
      supplier_id: "s1",
    });
    expect(toCreateMovementRequest({ ...receipt, source: "opening", supplierId: "s1" })).not.toHaveProperty(
      "supplier_id",
    );
    expect(
      toCreateMovementRequest({ ...receipt, type: "issue", source: "supplier", supplierId: "s1", batchMode: "auto" }),
    ).not.toHaveProperty("supplier_id");
  });

  it("the posted journal entry comes back on the movement (§2.2)", () => {
    const base = {
      movement_group_id: "g",
      movement_type: "receive" as const,
      item_id: "i1",
      warehouse_id: "w1",
      branch_id: null,
      qty_signed_total: "2",
      allocations: [],
      movements: [],
    };

    expect(mapMovementGroup({ ...base, journal_entry: { id: "je", entry_number: "JE-000006" } }).journalEntry).toEqual({
      id: "je",
      entryNumber: "JE-000006",
    });
    expect(mapMovementGroup({ ...base, journal_entry: null }).journalEntry).toBeNull();
  });
});

describe("automatic entries (§3)", () => {
  const everyone = {
    canCreate: true,
    canApprove: true,
    canVoid: true,
    isMine: false,
    allowSelfApproval: false,
  };

  it("an inventory entry is never reversed from the entries screen", () => {
    expect(entryActions({ status: "posted", type: "inventory" }, everyone).reverse).toBe(false);
    expect(entryActions({ status: "posted", type: "manual" }, everyone).reverse).toBe(true);
  });
});
