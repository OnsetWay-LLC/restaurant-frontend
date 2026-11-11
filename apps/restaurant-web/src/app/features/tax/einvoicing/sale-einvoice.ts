import type {
  EinSourceType,
} from "./ein-documents";

/*
 * ==========================================
 * E-INVOICE ON A SALE — PURE LOGIC (EIN §6–§7)
 * ==========================================
 *
 * The `einvoice` field on POS and sales
 * invoices, the live GET /einvoicing/qr reply,
 * what gets printed and when "submit for
 * e-invoicing" (§4.5 submit-for) is offered.
 */
export interface SaleEinvoice {
  enabled: boolean;
  status: string | null;
  is_placeholder: boolean;
  qr_payload: string | null;
  authority_reference: string | null;
}

/*
 * GET /einvoicing/qr?source_type=&source_id=
 * (§7): the same plus the document (if any).
 */
export interface SaleQr extends SaleEinvoice {
  document_id: string | null;
  country_code: string | null;
}

const str = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);

export function saleEinvoiceOf(value: unknown): SaleEinvoice | null {
  if (!value || typeof value !== "object") return null;

  const box = value as Record<string, unknown>;

  return {
    enabled: box.enabled === true,
    status: str(box.status),
    is_placeholder: box.is_placeholder === true,
    qr_payload: typeof box.qr_payload === "string" ? box.qr_payload : null,
    authority_reference: str(box.authority_reference),
  };
}

export function saleQrOf(value: unknown): SaleQr | null {
  const base = saleEinvoiceOf(value);

  if (!base) return null;

  const box = value as Record<string, unknown>;

  return { ...base, document_id: str(box.document_id), country_code: str(box.country_code) };
}

/*
 * The live reply wins over the field that came
 * with the invoice (it may be newer).
 */
export function effectiveEinvoice(field: SaleEinvoice | null | undefined, live: SaleQr | null | undefined): SaleEinvoice | null {
  return live ?? field ?? null;
}

/*
 * §6–§7: nothing when e-invoicing is off for
 * the sale; when on, the QR text as it is
 * (placeholder or final). An accepted document
 * without a QR (empty text) prints nothing.
 */
export function printableQr(einvoice: SaleEinvoice | null | undefined): { payload: string; placeholder: boolean } | null {
  if (!einvoice?.enabled || !einvoice.qr_payload) return null;

  return { payload: einvoice.qr_payload, placeholder: einvoice.is_placeholder };
}

/*
 * §4.5 submit-for: a sale the queue missed —
 * e-invoicing on, no document yet. Never for
 * an accepted one.
 */
export function canSubmitFor(live: SaleQr | null | undefined, can: boolean): boolean {
  if (!can || !live?.enabled) return false;

  return !live.document_id && live.status !== "accepted";
}

/*
 * Keep asking while the QR is still a
 * placeholder for a document on its way.
 */
export function qrStillMoving(live: SaleQr | null | undefined): boolean {
  if (!live?.enabled || !live.is_placeholder) return false;

  return live.status === null || live.status === "pending" || live.status === "submitted" || live.status === "draft";
}

export const EIN_SALE_STATUSES = ["draft", "pending", "submitted", "accepted", "rejected", "failed", "cancelled", "queued"] as const;

export function saleStatusKey(status: string | null): string {
  return status && (EIN_SALE_STATUSES as readonly string[]).includes(status) ? status : "none";
}

export function saleStatusTone(status: string | null): "success" | "warning" | "error" | "info" | "pending" | "inactive" {
  if (status === "accepted") return "success";
  if (status === "rejected" || status === "failed") return "error";
  if (status === "submitted") return "info";
  if (status === "pending" || status === "queued" || status === "draft") return "pending";

  return "inactive";
}

export function sourceRef(sourceType: EinSourceType, sourceId: string): { source_type: EinSourceType; source_id: string } {
  return { source_type: sourceType, source_id: sourceId };
}

/*
 * The QR as inline SVG markup for a printed
 * page (one path, black on white, quiet zone).
 */
export function qrSvg(qr: { size: number; path: string }, sizeMm: number): string {
  const quiet = 2;
  const box = qr.size + quiet * 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-quiet} ${-quiet} ${box} ${box}" width="${sizeMm}mm" height="${sizeMm}mm" shape-rendering="crispEdges"><rect x="${-quiet}" y="${-quiet}" width="${box}" height="${box}" fill="#fff"/><path d="${qr.path.replace(/[^MhvzZ0-9 .-]/g, "")}" fill="#000"/></svg>`;
}
