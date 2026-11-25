import {
  describe,
  expect,
  it,
} from "vitest";

import {
  addScannedLine,
  asList,
  barcodeBody,
  barcodeProblem,
  barcodeShapeValid,
  checksumValid,
  lineFromLookup,
  type BarcodeLookup,
  type BarcodeValues,
  guessBarcodeType,
  scanSupplierFor,
} from "./pur-barcodes";

describe("purchasing barcodes (X4 §2)", () => {
  it("accepts 3–60 letters, digits, dash and dot", () => {
    expect(barcodeShapeValid("AB-1.2")).toBe(true);
    expect(barcodeShapeValid("12")).toBe(false);
    expect(barcodeShapeValid("12 34")).toBe(false);
    expect(barcodeShapeValid("x".repeat(61))).toBe(false);
  });

  it("checks GS1 check digits for EAN-13, EAN-8 and UPC only", () => {
    expect(checksumValid("4006381333931", "ean13")).toBe(true);
    expect(checksumValid("4006381333932", "ean13")).toBe(false);
    expect(checksumValid("96385074", "ean8")).toBe(true);
    expect(checksumValid("036000291452", "upc")).toBe(true);
    expect(checksumValid("03600029145", "upc")).toBe(false);
    expect(checksumValid("anything", "code128")).toBe(true);
  });

  const values: BarcodeValues = { barcode: " 4006381333931 ", barcode_type: "ean13", uom_id: "u1", is_primary: true, validate_checksum: true };

  it("an item barcode needs a unit; a supplier item one doesn't send it", () => {
    expect(barcodeBody(values, true)).toEqual({ barcode: "4006381333931", uom_id: "u1", barcode_type: "ean13", is_primary: true, validate_checksum: true });
    expect(barcodeBody({ ...values, uom_id: "" }, false)).toEqual({ barcode: "4006381333931", barcode_type: "ean13", is_primary: true, validate_checksum: true });
    expect(barcodeProblem({ ...values, uom_id: "" }, true)).toBe("unit");
  });

  it("a wrong check digit is caught only when asked to check it", () => {
    expect(barcodeProblem({ ...values, barcode: "4006381333932" }, true)).toBe("checksum");
    expect(barcodeBody({ ...values, barcode: "4006381333932", validate_checksum: false }, true)).toEqual({ barcode: "4006381333932", uom_id: "u1", barcode_type: "ean13", is_primary: true });
    expect(barcodeBody({ ...values, barcode_type: "qr", barcode: "QR-1" }, true)).toEqual({ barcode: "QR-1", uom_id: "u1", barcode_type: "qr", is_primary: true });
  });

  const scan: BarcodeLookup = {
    barcode: "4006381333931",
    item: { id: "i1", sku: "IT-1", name: "Oil", base_uom_code: "L", moving_avg_cost: "1.2", requires_batch_tracking: false },
    unit: { uom_id: "box", uom_code: "BOX", factor_to_base: "12", is_base_unit: false },
    suppliers: [{ supplier_id: "s1", supplier_name: "One", supplier_item_id: "si", agreed_price: "14.0000", min_order_qty: null, lead_time_days: 2, tax_group_code: "GS16", is_preferred: true, price_expired: false, barcode_registered: true }],
    selected_supplier_id: "s1",
    tax_group_code: "STD",
    last_purchase: { grn_number: "GRN-1", receipt_date: "2026-11-01", supplier_id: "s1", unit_cost: "13.5000", uom_code: "BOX", tax_group_code: "GS16" },
    stock: null,
    open_order_lines: [],
  };

  it("a scanned line takes the live agreed price and its tax group", () => {
    expect(lineFromLookup(scan)).toEqual({ item_id: "i1", item_name: "Oil", uom_id: "box", unit_price: "14", tax_group_code: "GS16" });
  });

  it("an expired agreement falls back to the last purchase in the same unit", () => {
    const expired = { ...scan, suppliers: [{ ...scan.suppliers[0]!, price_expired: true }] };

    expect(lineFromLookup(expired).unit_price).toBe("13.5");
    expect(lineFromLookup({ ...expired, last_purchase: { ...scan.last_purchase!, uom_code: "L" } }).unit_price).toBe("");
  });

  it("no supplier match → the scan's tax group", () => {
    expect(lineFromLookup({ ...scan, selected_supplier_id: null, suppliers: [] }, "s9")).toMatchObject({ unit_price: "13.5", tax_group_code: "STD" });
  });

  it("a scan adds one to the same item and unit, fills an empty line, or appends", () => {
    type L = { item_id: string; uom_id: string; qty: string; price: string };
    const scanned = lineFromLookup(scan);
    const shape = {
      qty: (line: L) => line.qty,
      withQty: (line: L, qty: string) => ({ ...line, qty }),
      fill: (line: L) => ({ ...line, item_id: scanned.item_id, uom_id: scanned.uom_id, price: scanned.unit_price }),
      make: (): L => ({ item_id: "", uom_id: "", qty: "", price: "" }),
    };

    expect(addScannedLine([{ item_id: "", uom_id: "", qty: "", price: "" }], scanned, shape)).toEqual([{ item_id: "i1", uom_id: "box", qty: "1", price: "14" }]);
    expect(addScannedLine([{ item_id: "i1", uom_id: "box", qty: "2,5", price: "14" }], scanned, shape)).toEqual([{ item_id: "i1", uom_id: "box", qty: "3.5", price: "14" }]);
    expect(addScannedLine([{ item_id: "i1", uom_id: "L", qty: "1", price: "" }], scanned, shape)).toHaveLength(2);
  });

  it("lists come as an array or a page", () => {
    expect(asList([1, 2])).toEqual([1, 2]);
    expect(asList({ items: [3] })).toEqual([3]);
    expect(asList(null)).toEqual([]);
  });
});

describe("barcode type from the code (new item)", () => {
  it("valid GTINs by length and check digit, otherwise Code 128", () => {
    expect(guessBarcodeType("4006381333931")).toBe("ean13");
    expect(guessBarcodeType("4006381333932")).toBe("code128");
    expect(guessBarcodeType("036000291452")).toBe("upc");
    expect(guessBarcodeType("96385074")).toBe("ean8");
    expect(guessBarcodeType("OIL-1L")).toBe("code128");
  });
});

describe("supplier from a scan (order with no supplier yet)", () => {
  const base = { barcode: "1", item: { id: "i", sku: null, name: "Oil", base_uom_code: "L", moving_avg_cost: null, requires_batch_tracking: false }, unit: { uom_id: "u", uom_code: "L", factor_to_base: "1", is_base_unit: true }, selected_supplier_id: null, tax_group_code: null, last_purchase: null, stock: null, open_order_lines: [] };
  const supplier = (id: string, preferred: boolean) => ({ supplier_id: id, supplier_name: id, supplier_item_id: id, agreed_price: null, min_order_qty: null, lead_time_days: null, tax_group_code: null, is_preferred: preferred, price_expired: false, barcode_registered: true });

  it("the server's choice, then the preferred, then the only one", () => {
    expect(scanSupplierFor({ ...base, selected_supplier_id: "s9", suppliers: [supplier("s1", true)] } as never)).toBe("s9");
    expect(scanSupplierFor({ ...base, suppliers: [supplier("s1", false), supplier("s2", true)] } as never)).toBe("s2");
    expect(scanSupplierFor({ ...base, suppliers: [supplier("s1", false)] } as never)).toBe("s1");
    expect(scanSupplierFor({ ...base, suppliers: [supplier("s1", false), supplier("s2", false)] } as never)).toBeNull();
  });
});
