import {
  describe,
  expect,
  it,
} from "vitest";

import {
  reasonValid,
} from "./docs/doc-common";

import {
  inspectBody,
  inspectValues,
  receiptActions,
  receiptBody,
  receiptLineProblem,
  receiptProblem,
  type ReceiptLine,
  type ReceiptLineValues,
  type ReceiptValues,
} from "./docs/receipts";

const line = (patch: Partial<ReceiptLineValues> = {}): ReceiptLineValues => ({
  key: "k",
  order_line_id: "ol1",
  item_id: "i1",
  item_name: "Tomato",
  uom_id: "u1",
  qty_received: "10",
  qty_rejected: "",
  unit_cost: "",
  batch_no: "",
  expiry_date: "",
  location_id: "",
  reject_reason_code: "",
  reject_reason: "",
  ...patch,
});

describe("receipt lines (§7.3)", () => {
  it("rejected stock needs a reason code", () => {
    expect(receiptLineProblem(line({ qty_rejected: "2" }), true)).toBe("receipts.errors.reason");
    expect(receiptLineProblem(line({ qty_rejected: "2", reject_reason_code: "quality" }), true)).toBeNull();
  });

  it("a line needs some quantity, and valid numbers", () => {
    expect(receiptLineProblem(line({ qty_received: "0" }), true)).toBe("receipts.errors.qtyEmpty");
    expect(receiptLineProblem(line({ qty_received: "0", qty_rejected: "1", reject_reason_code: "other" }), true)).toBeNull();
    expect(receiptLineProblem(line({ qty_received: "abc" }), true)).toBe("receipts.errors.qty");
  });

  it("without an order, the item, unit and cost are needed", () => {
    expect(receiptLineProblem(line({ item_id: "" }), false)).toBe("docs.errors.item");
    expect(receiptLineProblem(line({ unit_cost: "" }), false)).toBe("receipts.errors.cost");
    expect(receiptLineProblem(line({ unit_cost: "3.5" }), false)).toBeNull();
    expect(receiptLineProblem(line({ unit_cost: "" }), true)).toBeNull();
  });
});

const values: ReceiptValues = { supplier_id: "s1", warehouse_id: "w1", receipt_date: "2026-11-01", delivery_note_no: "", notes: "", lines: [line({ unit_cost: "3" })] };

describe("receipt body", () => {
  it("checks the header", () => {
    expect(receiptProblem({ ...values, supplier_id: "" }, false)).toBe("docs.errors.supplier");
    expect(receiptProblem({ ...values, supplier_id: "" }, true)).toBeNull();
    expect(receiptProblem({ ...values, warehouse_id: "" }, true)).toBe("docs.errors.warehouse");
    expect(receiptProblem({ ...values, receipt_date: "" }, true)).toBe("docs.errors.date");
  });

  it("an order's line sends only its link and quantities", () => {
    expect(receiptBody(values, true, true).lines).toEqual([{ order_line_id: "ol1", qty_received: 10 }]);
  });

  it("a free line sends the item, unit and cost as numbers", () => {
    expect(receiptBody(values, false, false).lines).toEqual([{ item_id: "i1", uom_id: "u1", unit_cost: 3, qty_received: 10 }]);
  });

  it("an edit never changes the supplier", () => {
    expect(receiptBody(values, true, false)).not.toHaveProperty("supplier_id");
    expect(receiptBody(values, false, false)).toHaveProperty("supplier_id", "s1");
  });
});

describe("quality check (§7.10)", () => {
  const start = inspectValues({ lines: [{ id: "l1", qty_received: "18.0000", qty_rejected: "2.0000", reject_reason_code: "quality", reject_reason: null } as ReceiptLine] });

  it("keeps each line's total: the rejected follows the accepted", () => {
    const [first] = start;

    expect(first?.total).toBe(20);
    expect(inspectBody([{ ...first!, qty_received: "15" }], " ok ")).toEqual({
      lines: [{ line_id: "l1", qty_received: 15, qty_rejected: 5, reject_reason_code: "quality" }],
      notes: "ok",
    });
  });

  it("refuses more than arrived, and a rejection without a reason", () => {
    expect(inspectBody([{ ...start[0]!, qty_received: "21" }], "")).toBeNull();
    expect(inspectBody([{ ...start[0]!, qty_received: "15", reject_reason_code: "" }], "")).toBeNull();
  });

  it("all accepted sends no reason", () => {
    expect(inspectBody([{ ...start[0]!, qty_received: "20" }], "")).toEqual({ lines: [{ line_id: "l1", qty_received: 20, qty_rejected: 0 }] });
  });
});

describe("what each status allows", () => {
  const can = { create: true, post: true, reverse: true, qc: true };

  it("follows the status and the permissions", () => {
    expect(receiptActions("draft", can)).toEqual(["edit", "inspect", "post", "cancel"]);
    expect(receiptActions("posted", can)).toEqual(["reverse"]);
    expect(receiptActions("reversed", can)).toEqual([]);
    expect(receiptActions("draft", { ...can, qc: false, post: false })).toEqual(["edit", "cancel"]);
  });

  it("an over-receipt approval wants a longer reason (§7.11)", () => {
    expect(reasonValid("abcd", 5)).toBe(false);
    expect(reasonValid("abcde", 5)).toBe(true);
  });
});
