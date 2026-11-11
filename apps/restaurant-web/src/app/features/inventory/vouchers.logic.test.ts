import { describe, expect, it } from "vitest";

import {
  canEditBaseEffect,
  cleanPrefix,
  effectiveLineBatchMode,
  mapVoucher,
  newLine,
  newVoucher,
  sortVoucherTypes,
  systemTypeKey,
  toCreateVoucherRequest,
  toUpdateVoucherRequest,
  voucherActions,
  availableShortfall,
  voucherErrorLine,
  voucherFormSchema,
  voucherLineRules,
  voucherToForm,
  voucherNumberExample,
  voucherTypeFormSchema,
  type VoucherFormValues,
} from "./vouchers/voucher-logic";

import type { VoucherDto } from "./vouchers/vouchers.types";

const line = (over: Partial<VoucherFormValues["lines"][number]> = {}) => ({
  ...newLine(),
  itemId: "tomato",
  qty: "10",
  uomId: "kg",
  ...over,
});

const voucher = (over: Partial<VoucherFormValues> = {}): VoucherFormValues => ({
  ...newVoucher("in"),
  voucherTypeId: "t-purchase",
  baseEffect: "purchase",
  warehouseId: "w1",
  supplierId: "s1",
  lines: [line({ batchNo: "B-200", expiryDate: "2026-12-31", unitCost: "5", locationId: "a" })],
  ...over,
});

const errorsOf = (values: VoucherFormValues) => {
  const result = voucherFormSchema.safeParse(values);

  return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join(".")}:${issue.message}`);
};

describe("line rules per effect (v1.5 §5.4)", () => {
  it("out (issue / waste / adjustment): optional existing batch, never a price", () => {
    for (const effect of ["issue", "waste", "adjustment"] as const) {
      expect(voucherLineRules("out", effect)).toEqual({
        batch: "existingOptional",
        cost: "forbidden",
        shelfRequired: false,
        supplierRequired: false,
      });
    }
  });

  it("in purchase / opening: a new batch and a price; supplier only on purchase", () => {
    expect(voucherLineRules("in", "purchase")).toMatchObject({ batch: "newRequired", cost: "required", supplierRequired: true });
    expect(voucherLineRules("in", "opening")).toMatchObject({ batch: "newRequired", cost: "required", supplierRequired: false });
  });

  it("in adjustment: existing or new batch, optional price", () => {
    expect(voucherLineRules("in", "adjustment")).toMatchObject({ batch: "existingOrNew", cost: "optional" });
  });

  it("batch choice falls back to what the effect allows", () => {
    expect(effectiveLineBatchMode("newRequired", "existing")).toBe("new");
    expect(effectiveLineBatchMode("existingOptional", "new")).toBe("auto");
    expect(effectiveLineBatchMode("existingOptional", "existing")).toBe("existing");
    expect(effectiveLineBatchMode("existingOrNew", "auto")).toBe("new");
  });
});

describe("voucher form", () => {
  it("a full purchase is valid", () => {
    expect(errorsOf(voucher())).toEqual([]);
  });

  it("purchase needs a supplier; every line a batch, expiry and price", () => {
    expect(errorsOf(voucher({ supplierId: "" }))).toContain("supplierId:vouchers.form.errors.supplierRequired");
    expect(errorsOf(voucher({ lines: [line()] }))).toEqual(
      expect.arrayContaining([
        "lines.0.batchNo:vouchers.form.errors.batchNoRequired",
        "lines.0.expiryDate:vouchers.form.errors.expiryRequired",
        "lines.0.unitCost:vouchers.form.errors.costRequired",
      ]),
    );
  });

  it("quantity above zero, unit and item required, 1–200 lines", () => {
    const out = voucher({ direction: "out", baseEffect: "issue", supplierId: "" });

    expect(errorsOf({ ...out, lines: [line({ qty: "0" })] })).toContain("lines.0.qty:vouchers.form.errors.qtyPositive");
    expect(errorsOf({ ...out, lines: [line({ uomId: "", itemId: "" })] })).toEqual(
      expect.arrayContaining(["lines.0.uomId:vouchers.form.errors.unitRequired", "lines.0.itemId:vouchers.form.errors.itemRequired"]),
    );
    expect(errorsOf({ ...out, lines: [] })).toContain("lines:vouchers.form.errors.linesRequired");
    expect(errorsOf({ ...out, lines: Array.from({ length: 201 }, () => line()) })).toContain(
      "lines:vouchers.form.errors.tooManyLines",
    );
  });

  it("in adjustment with an existing batch needs that batch", () => {
    const adj = voucher({ baseEffect: "adjustment", supplierId: "" });

    expect(errorsOf({ ...adj, lines: [line({ batchMode: "existing" })] })).toContain(
      "lines.0.batchId:vouchers.form.errors.batchRequired",
    );
    expect(errorsOf({ ...adj, lines: [line({ batchMode: "existing", batchId: "b1" })] })).toEqual([]);
  });
});

describe("request bodies", () => {
  it("purchase: supplier, new batch, price; empty optional fields left out", () => {
    expect(toCreateVoucherRequest(voucher())).toEqual({
      voucher_type_id: "t-purchase",
      warehouse_id: "w1",
      supplier_id: "s1",
      lines: [
        {
          item_id: "tomato",
          qty: 10,
          uom_id: "kg",
          location_id: "a",
          batch_no: "B-200",
          expiry_date: "2026-12-31",
          unit_cost: 5,
        },
      ],
    });
  });

  it("out: never a price or new batch (LINE_FIELD_NOT_ALLOWED); batch only when picked", () => {
    const out = voucher({
      direction: "out",
      baseEffect: "issue",
      supplierId: "s1",
      referenceNo: " K-12 ",
      lines: [line({ unitCost: "5", batchNo: "X", expiryDate: "2027-01-01" }), line({ batchMode: "existing", batchId: "b9" })],
    });

    const body = toCreateVoucherRequest(out);

    expect(body).not.toHaveProperty("supplier_id");
    expect(body.reference_no).toBe("K-12");
    expect(body.lines[0]).toEqual({ item_id: "tomato", qty: 10, uom_id: "kg" });
    expect(body.lines[1]).toEqual({ item_id: "tomato", qty: 10, uom_id: "kg", batch_id: "b9" });
  });

  it("in adjustment: existing batch → batch_id; new → number + expiry", () => {
    const adj = voucher({
      baseEffect: "adjustment",
      supplierId: "",
      lines: [
        line({ batchMode: "existing", batchId: "b1" }),
        line({ batchMode: "new", batchNo: "N-1", expiryDate: "2027-02-01", unitCost: "2.5" }),
      ],
    });

    const [first, second] = toCreateVoucherRequest(adj).lines;

    expect(first).toEqual({ item_id: "tomato", qty: 10, uom_id: "kg", batch_id: "b1" });
    expect(second).toMatchObject({ batch_no: "N-1", expiry_date: "2027-02-01", unit_cost: 2.5 });
  });

  it("PATCH sends everything; empty texts and a non-purchase supplier → null", () => {
    expect(toUpdateVoucherRequest(voucher({ baseEffect: "opening", referenceNo: "", notes: "" }))).toMatchObject({
      supplier_id: null,
      reference_no: null,
      notes: null,
    });
  });
});

describe("buttons per status (§5.8)", () => {
  const all = { canCreate: true, canPost: true, canReverse: true };

  it("draft: edit, post, cancel · posted: reverse · cancelled / reversed: none", () => {
    const none = { submit: false, approve: false, reject: false };

    expect(voucherActions("draft", all)).toEqual({ edit: true, post: true, cancel: true, reverse: false, ...none });
    expect(voucherActions("posted", all)).toEqual({ edit: false, post: false, cancel: false, reverse: true, ...none });
    expect(Object.values(voucherActions("cancelled", all)).some(Boolean)).toBe(false);
    expect(Object.values(voucherActions("reversed", all)).some(Boolean)).toBe(false);
  });

  it("approval levels (APR §4): send instead of post; sign only on my turn", () => {
    const levels = { mode: "policy" as const, myTurn: false };

    expect(voucherActions("draft", all, levels)).toMatchObject({ post: false, submit: true, edit: true });
    expect(voucherActions("draft", all, { mode: "none", myTurn: false })).toMatchObject({ post: true, submit: false });
    expect(voucherActions("pending_approval", all, levels)).toMatchObject({ approve: false, reject: false, cancel: true, edit: false });
    expect(voucherActions("pending_approval", all, { ...levels, myTurn: true })).toMatchObject({ approve: true, reject: true });
  });

  it("each button needs its code", () => {
    expect(voucherActions("draft", { ...all, canPost: false }).post).toBe(false);
    expect(voucherActions("posted", { ...all, canReverse: false }).reverse).toBe(false);
  });
});

describe("types", () => {
  it("ready-made names translated unless the owner renamed them", () => {
    expect(systemTypeKey({ code: "KITCHEN_ISSUE", name: "صرف للمطبخ", isSystem: true })).toBe("KITCHEN_ISSUE");
    expect(systemTypeKey({ code: "KITCHEN_ISSUE", name: "صرف المطبخ الرئيسي", isSystem: true })).toBeNull();
    expect(systemTypeKey({ code: "CUSTOM_1", name: "وجبات موظفين", isSystem: false })).toBeNull();
  });

  it("effect editable only on the owner's unused types", () => {
    expect(canEditBaseEffect(null)).toBe(true);
    expect(canEditBaseEffect({ isSystem: true })).toBe(false);
    expect(canEditBaseEffect({ isSystem: false }, true)).toBe(false);
    expect(canEditBaseEffect({ isSystem: false })).toBe(true);
  });

  it("type form: effect must match the direction; order is a whole number", () => {
    expect(voucherTypeFormSchema.safeParse({ name: "Staff meals", direction: "out", baseEffect: "issue", sortOrder: "100", numberPrefix: "" }).success).toBe(true);
    expect(voucherTypeFormSchema.safeParse({ name: "X", direction: "out", baseEffect: "purchase", sortOrder: "" }).success).toBe(false);
    expect(voucherTypeFormSchema.safeParse({ name: "X", direction: "in", baseEffect: "purchase", sortOrder: "-1" }).success).toBe(false);
  });

  it("sorted by order then name", () => {
    expect(
      sortVoucherTypes([
        { sortOrder: 20, name: "B" },
        { sortOrder: 10, name: "Z" },
        { sortOrder: 20, name: "A" },
      ]).map((type) => type.name),
    ).toEqual(["Z", "A", "B"]);
  });
});

describe("server answers", () => {
  it("the failing line from line_no", () => {
    expect(voucherErrorLine({ isAxiosError: true, response: { status: 409, data: { code: "INSUFFICIENT_STOCK", line_no: 2 } } })).toBe(2);
    expect(voucherErrorLine({ isAxiosError: true, response: { status: 409, data: { code: "X" } } })).toBeNull();
  });

  it("P2: a reserved-stock shortfall gives the line and the four quantities", () => {
    expect(availableShortfall({ isAxiosError: true, response: { status: 409, data: { code: "INSUFFICIENT_AVAILABLE_STOCK", line_no: 3, available_qty: "2.0000", requested_qty: "5.0000", reserved_qty: "8.0000", on_hand_qty: "10.0000" } } })).toEqual({ lineNo: 3, available: "2", requested: "5", reserved: "8", onHand: "10" });
    expect(availableShortfall({ isAxiosError: true, response: { status: 409, data: { code: "INSUFFICIENT_AVAILABLE_STOCK" } } })).toEqual({ lineNo: null, available: "—", requested: "—", reserved: "—", onHand: "—" });
    expect(availableShortfall({ isAxiosError: true, response: { status: 409, data: { code: "INSUFFICIENT_STOCK", line_no: 2 } } })).toBeNull();
  });

  it("maps a voucher and back into the form", () => {
    const dto: VoucherDto = {
      id: "v1",
      voucher_number: "IN-HQ-000001",
      direction: "in",
      voucher_type_id: "t1",
      voucher_type_code: "SURPLUS",
      voucher_type_name: "تسوية بالزيادة",
      base_effect: "adjustment",
      warehouse_id: "w1",
      warehouse_code: "MAIN",
      warehouse_name: "Main",
      branch_id: null,
      supplier_id: null,
      supplier_name: null,
      reference_no: null,
      notes: null,
      status: "draft",
      lines_count: 1,
      total_cost: null,
      created_at: "2026-10-07T00:00:00Z",
      created_by: "u1",
      updated_at: null,
      updated_by: null,
      posted_at: null,
      posted_by: null,
      cancelled_at: null,
      cancelled_by: null,
      cancel_reason: null,
      reversed_at: null,
      reversed_by: null,
      reverse_reason: null,
      lines: [
        {
          id: "l1",
          voucher_id: "v1",
          line_no: 1,
          item_id: "tomato",
          item_sku: "TOM",
          item_name: "Tomato",
          qty: "10.0000",
          uom_id: "kg",
          location_id: "a",
          location_code: "A-01",
          batch_id: "b1",
          existing_batch_no: "B-100",
          batch_no: null,
          expiry_date: null,
          unit_cost: null,
          notes: null,
          movement_group_id: null,
          total_cost: null,
          journal_entry: null,
        },
      ],
    };

    const mapped = mapVoucher(dto);

    expect(mapped).toMatchObject({ number: "IN-HQ-000001", baseEffect: "adjustment", linesCount: 1 });
    expect(voucherToForm(mapped).lines[0]).toMatchObject({ qty: "10", batchMode: "existing", batchId: "b1", locationId: "a" });
  });
});

describe("voucher number prefix (weekly edits v2 §2)", () => {
  const parse = (numberPrefix: string) =>
    voucherTypeFormSchema.safeParse({ name: "Kitchen", direction: "out", baseEffect: "issue", sortOrder: "", numberPrefix }).success;

  it("takes 2–10 letters or digits, upper-cased; empty is allowed", () => {
    expect(cleanPrefix(" kit ")).toBe("KIT");
    expect(parse("")).toBe(true);
    expect(parse("kit")).toBe(true);
    expect(parse("K")).toBe(false);
    expect(parse("KIT-1")).toBe(false);
    expect(parse("ABCDEFGHIJK")).toBe(false);
  });

  it("shows how the first number will look", () => {
    expect(voucherNumberExample("kit", "out", "BR01")).toBe("KIT-BR01-000001");
    expect(voucherNumberExample("", "in", "BR01")).toBe("IN-000001");
    expect(voucherNumberExample("", "out", "BR01")).toBe("OUT-000001");
  });
});
