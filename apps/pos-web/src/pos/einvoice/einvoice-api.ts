import { getApiClient } from "@onsetway/api-client";

/*
 * ==========================================
 * POS — e-invoice QR state (EIN §7, GET /qr)
 * ==========================================
 *
 * The cashier reads their sale's QR here
 * (pos.invoice.view is enough). Never throws:
 * no answer = undefined, and the receipt uses
 * what the invoice carried.
 */
const QR_TIMEOUT_MS = 4_000;

export async function fetchInvoiceQr(invoiceId: string): Promise<unknown> {
  try {
    const response = await getApiClient().get<unknown>("/einvoicing/qr", { params: { source_type: "pos_invoice", source_id: invoiceId }, timeout: QR_TIMEOUT_MS });

    return response.data;
  } catch {
    return undefined;
  }
}
