import {
  useMutation,
} from "@tanstack/react-query";

import {
  apiGet,
  apiSend,
  usePurMutation,
  usePurQuery,
} from "../pur-api";

/*
 * ==========================================
 * PURCHASING BARCODES (X4 §2–§3)
 * ==========================================
 *
 *   GET  /purchasing/lookup?barcode=&supplier_id?&branch_id?      pur.barcode.scan
 *   GET/POST /purchasing/items/:itemId/barcodes                   scan / manage
 *   GET/POST /purchasing/suppliers/:sid/items/:id/barcodes        scan / manage
 *   DELETE /purchasing/barcodes/:barcodeId                        pur.barcode.manage
 *
 * A purchasing barcode is separate from the
 * menu one: it always means one item in one
 * unit (a supplier link only narrows who sells
 * it).
 */
export const BARCODE_TYPES = ["ean13", "ean8", "upc", "code128", "gs1_128", "qr", "other"] as const;

export type BarcodeType = (typeof BARCODE_TYPES)[number];

export interface PurBarcode {
  id: string;
  barcode: string;
  barcode_type: BarcodeType;
  item_id?: string | null;
  uom_id?: string | null;
  uom_code?: string | null;
  supplier_id?: string | null;
  supplier_name?: string | null;
  supplier_item_id?: string | null;
  is_primary: boolean;
}

/*
 * 3–60 letters, digits, "-" or "." (the
 * server's own rule).
 */
export function barcodeShapeValid(value: string): boolean {
  return /^[A-Za-z0-9.-]{3,60}$/.test(value.trim());
}

const GTIN_LENGTH: Partial<Record<BarcodeType, number>> = { ean13: 13, ean8: 8, upc: 12 };

/*
 * The GS1 check digit (EAN-13 / EAN-8 / UPC-A):
 * weights 3,1,3… from the right, before the
 * check digit. Other types have nothing to
 * check → true.
 */
export function checksumValid(value: string, type: BarcodeType): boolean {
  const length = GTIN_LENGTH[type];
  const code = value.trim();

  if (!length) return true;
  if (!new RegExp(`^\\d{${length}}$`).test(code)) return false;

  const digits = code.split("").map(Number);
  const check = digits.pop() as number;
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);

  return (10 - (sum % 10)) % 10 === check;
}

/*
 * Whether the type can have its check digit
 * verified (the switch is only offered then).
 */
export function hasChecksum(type: BarcodeType): boolean {
  return Boolean(GTIN_LENGTH[type]);
}

export interface BarcodeValues {
  barcode: string;
  barcode_type: BarcodeType;
  uom_id: string;
  is_primary: boolean;
  validate_checksum: boolean;
}

export type BarcodeProblem = "shape" | "checksum" | "unit";

export function barcodeProblem(values: BarcodeValues, needsUnit: boolean): BarcodeProblem | null {
  if (!barcodeShapeValid(values.barcode)) return "shape";
  if (needsUnit && !values.uom_id) return "unit";
  if (values.validate_checksum && hasChecksum(values.barcode_type) && !checksumValid(values.barcode, values.barcode_type)) return "checksum";

  return null;
}

/*
 * POST body. The item scope sends the unit; a
 * supplier item already has one.
 */
export function barcodeBody(values: BarcodeValues, needsUnit: boolean): Record<string, unknown> | null {
  if (barcodeProblem(values, needsUnit)) return null;

  return {
    barcode: values.barcode.trim(),
    ...(needsUnit ? { uom_id: values.uom_id } : {}),
    barcode_type: values.barcode_type,
    is_primary: values.is_primary,
    ...(values.validate_checksum && hasChecksum(values.barcode_type) ? { validate_checksum: true } : {}),
  };
}

/*
 * The type a typed / scanned code most likely
 * is: valid EAN-13 / EAN-8 / UPC by length and
 * check digit, otherwise Code 128 (any short
 * text code). Used when a barcode is added
 * with a new item, where no type is asked.
 */
export function guessBarcodeType(value: string): BarcodeType {
  const code = value.trim();

  if (/^\d{13}$/.test(code) && checksumValid(code, "ean13")) return "ean13";
  if (/^\d{12}$/.test(code) && checksumValid(code, "upc")) return "upc";
  if (/^\d{8}$/.test(code) && checksumValid(code, "ean8")) return "ean8";

  return "code128";
}

/*
 * Add a barcode to an item that was just made
 * (its id is only known after saving).
 */
export const addItemBarcode = (itemId: string, body: Record<string, unknown>) => apiSend<PurBarcode>("post", `/purchasing/items/${itemId}/barcodes`, body);

// ---------- scan result ----------
export interface LookupSupplier {
  supplier_id: string;
  supplier_name: string;
  supplier_item_id: string | null;
  agreed_price: string | null;
  min_order_qty: string | null;
  lead_time_days: number | null;
  tax_group_code: string | null;
  tax_rate_percent?: string | null;
  is_preferred: boolean;
  price_expired: boolean;
  barcode_registered: boolean;
}

export interface LookupOpenLine {
  order_id: string;
  po_number: string;
  status: string;
  line_id: string;
  qty_ordered: string;
  qty_received: string;
  qty_remaining: string;
  unit_price: string | null;
  expected_date: string | null;
}

export interface BarcodeLookup {
  barcode: string;
  item: { id: string; sku: string | null; name: string; base_uom_code: string | null; moving_avg_cost: string | null; requires_batch_tracking: boolean };
  unit: { uom_id: string; uom_code: string; factor_to_base: string; is_base_unit: boolean };
  suppliers: LookupSupplier[];
  selected_supplier_id: string | null;
  tax_group_code: string | null;
  tax_rate_percent?: string | null;
  tax_treatment?: "standard" | "zero_rated" | "exempt" | null;
  last_purchase: { grn_number: string; receipt_date: string; supplier_id: string | null; unit_cost: string; uom_code: string | null; tax_group_code: string | null } | null;
  stock: { base_uom_code: string | null; branch_id: string | null; total_qty: string; warehouses: { warehouse_id: string; warehouse_name: string; branch_id: string | null; qty: string }[] } | null;
  open_order_lines: LookupOpenLine[];
}

export interface ScannedLine {
  item_id: string;
  item_name: string;
  uom_id: string;
  unit_price: string;
  tax_group_code: string;
}

const plain = (value: string | null | undefined): string => (value === null || value === undefined || value === "" ? "" : String(Number(value)));

/*
 * The supplier a scan is priced for: the one
 * the server chose, else the document's own.
 */
export function scanSupplier(result: BarcodeLookup, supplierId?: string): LookupSupplier | null {
  const wanted = result.selected_supplier_id ?? supplierId ?? null;

  return result.suppliers.find((supplier) => supplier.supplier_id === wanted) ?? null;
}

/*
 * For a document with no supplier yet: the
 * server's choice, else the preferred one,
 * else the only one; none → null.
 */
export function scanSupplierFor(result: BarcodeLookup): string | null {
  if (result.selected_supplier_id) return result.selected_supplier_id;

  const preferred = result.suppliers.find((supplier) => supplier.is_preferred);

  if (preferred) return preferred.supplier_id;

  return result.suppliers.length === 1 ? result.suppliers[0].supplier_id : null;
}

/*
 * A line from a scan: item + unit from the
 * barcode, price from a live agreement (an
 * expired one isn't filled — the server asks
 * to confirm it on save), else the last
 * purchase in the same unit; tax group from the
 * agreement, else the scan.
 */
export function lineFromLookup(result: BarcodeLookup, supplierId?: string): ScannedLine {
  const supplier = scanSupplier(result, supplierId);
  const agreed = supplier && !supplier.price_expired ? plain(supplier.agreed_price) : "";
  const last = result.last_purchase && result.last_purchase.uom_code === result.unit.uom_code ? plain(result.last_purchase.unit_cost) : "";

  return {
    item_id: result.item.id,
    item_name: result.item.name,
    uom_id: result.unit.uom_id,
    unit_price: agreed || last,
    tax_group_code: supplier?.tax_group_code ?? result.tax_group_code ?? "",
  };
}

/*
 * Puts a scanned line into a document: the
 * same item + unit again adds one to its
 * quantity; otherwise the first empty line is
 * filled, else a new one is added (quantity 1).
 */
export function addScannedLine<T extends { item_id: string; uom_id: string }>(
  lines: T[],
  scanned: ScannedLine,
  shape: { qty: (line: T) => string; withQty: (line: T, qty: string) => T; fill: (line: T) => T; make: () => T },
): T[] {
  const same = lines.findIndex((line) => line.item_id === scanned.item_id && line.uom_id === scanned.uom_id);

  if (same >= 0) {
    return lines.map((line, at) => {
      if (at !== same) return line;

      const current = Number(shape.qty(line).trim().replace(",", "."));

      return shape.withQty(line, String((Number.isFinite(current) ? current : 0) + 1));
    });
  }

  const empty = lines.findIndex((line) => !line.item_id);
  const filled = (line: T) => shape.withQty(shape.fill(line), "1");

  if (empty >= 0) return lines.map((line, at) => (at === empty ? filled(line) : line));

  return [...lines, filled(shape.make())];
}

/*
 * Lists come back as an array or a page —
 * either way, an array.
 */
export function asList<T>(data: T[] | { items: T[] } | null | undefined): T[] {
  if (!data) return [];

  return Array.isArray(data) ? data : data.items ?? [];
}

// ---------- API ----------
export function useItemBarcodes(itemId: string, enabled = true) {
  return usePurQuery(["barcodes", "item", itemId], () => apiGet<PurBarcode[] | { items: PurBarcode[] }>(`/purchasing/items/${itemId}/barcodes`).then(asList), enabled && Boolean(itemId));
}

export function useSupplierItemBarcodes(supplierId: string, supplierItemId: string, enabled = true) {
  return usePurQuery(["barcodes", "supplier-item", supplierItemId], () => apiGet<PurBarcode[] | { items: PurBarcode[] }>(`/purchasing/suppliers/${supplierId}/items/${supplierItemId}/barcodes`).then(asList), enabled && Boolean(supplierItemId));
}

export function useAddBarcode(path: string) {
  return usePurMutation((body: Record<string, unknown>) => apiSend<PurBarcode>("post", path, body));
}

export function useDeleteBarcode() {
  return usePurMutation((id: string) => apiSend<unknown>("delete", `/purchasing/barcodes/${id}`));
}

/*
 * A scan is a read: it changes nothing, so it
 * refreshes nothing.
 */
export function useBarcodeLookup() {
  return useMutation({
    mutationFn: (params: { barcode: string; supplier_id?: string; branch_id?: string }) => apiGet<BarcodeLookup>("/purchasing/lookup", params),
  });
}
