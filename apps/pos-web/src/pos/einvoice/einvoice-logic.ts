/*
 * ==========================================
 * POS — E-INVOICE QR ON THE RECEIPT (EIN §6, §7)
 * ==========================================
 *
 * The invoice carries `einvoice`:
 * - missing, or enabled:false → no QR at all;
 * - enabled:true → print qr_payload as a QR,
 *   placeholder or final;
 * - accepted with an empty payload → nothing
 *   (never a made-up QR on an accepted bill);
 * - while is_placeholder → a visible line
 *   "E-INVOICE PENDING - not a valid tax QR".
 * GET /einvoicing/qr gives the same shape and
 * the freshest state before printing.
 */
export interface EinvoiceQr {
  payload: string;
  placeholder: boolean;
}

export function readEinvoice(raw: unknown): EinvoiceQr | null {
  if (!raw || typeof raw !== "object") return null;

  const box = raw as Record<string, unknown>;

  if (box.enabled !== true) return null;

  const payload = typeof box.qr_payload === "string" ? box.qr_payload.trim() : "";

  if (!payload) return null;

  return { payload, placeholder: box.is_placeholder !== false };
}

/*
 * The invoice's own field (Invoice may not
 * declare it).
 */
export const invoiceEinvoice = (invoice: unknown): EinvoiceQr | null =>
  invoice && typeof invoice === "object" ? readEinvoice((invoice as Record<string, unknown>).einvoice) : null;

/*
 * Only a pending (placeholder) QR is worth
 * asking again for: a final one won't change,
 * and no e-invoice means no QR either way.
 */
export const shouldRefresh = (current: EinvoiceQr | null) => current?.placeholder === true;

/*
 * The fresher answer wins when it says
 * something; a failed or empty refresh keeps
 * what the invoice had. A refresh saying the
 * QR is gone (enabled:false or accepted with
 * no payload) is believed.
 */
export function pickEinvoice(fromInvoice: EinvoiceQr | null, fresh: unknown): EinvoiceQr | null {
  if (fresh === undefined || fresh === null || typeof fresh !== "object") return fromInvoice;

  return readEinvoice(fresh);
}

/*
 * §7: the line the contract asks for, printed
 * as is under a placeholder QR.
 */
export const PENDING_LINE = "E-INVOICE PENDING - not a valid tax QR";

/*
 * The fixed line, plus the cashier's language
 * when that says something else.
 */
export function pendingText(localized: string): string {
  const own = localized.trim();

  return own && own !== PENDING_LINE ? `${PENDING_LINE} — ${own}` : PENDING_LINE;
}
