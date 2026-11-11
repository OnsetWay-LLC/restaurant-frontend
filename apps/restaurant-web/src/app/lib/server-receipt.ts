import {
  getApiClient,
} from "@onsetway/api-client";

import {
  downloadFile,
} from "./file-download";

/*
 * ==========================================
 * SERVER-MADE RECEIPTS (X5 §1)
 * ==========================================
 *
 *   GET /receipts/<doc>/:id?paper=72mm|a4&format=html|pdf&lang=ar|en
 *
 * The server builds the page (numbers equal to
 * what is stored, the footer of every page —
 * X3 — included), so nothing is added here.
 * Each document needs its own view permission
 * (sal.invoice.view, pur.order.view, …).
 */
export const RECEIPT_DOCS = [
  "sales/invoices",
  "sales/credit-notes",
  "sales/receipt-vouchers",
  "purchasing/requests",
  "purchasing/orders",
  "purchasing/goods-receipts",
  "purchasing/invoices",
  "purchasing/returns",
] as const;

export type ReceiptDoc = (typeof RECEIPT_DOCS)[number];

export type ReceiptPaper = "72mm" | "a4";

/*
 * The server prints Arabic or English only.
 */
export function receiptLang(language: string | null | undefined): "ar" | "en" {
  return (language ?? "").toLowerCase().startsWith("ar") ? "ar" : "en";
}

export function receiptPath(doc: ReceiptDoc, id: string): string {
  return `/receipts/${doc}/${encodeURIComponent(id)}`;
}

/*
 * No paper = the server's default (the receipt
 * settings' default_paper, else 72 mm).
 */
export function receiptQuery(options: { paper?: ReceiptPaper; lang: "ar" | "en"; format: "html" | "pdf" }): Record<string, string | boolean> {
  return {
    ...(options.paper ? { paper: options.paper } : {}),
    lang: options.lang,
    format: options.format,
    ...(options.format === "pdf" ? { download: true } : {}),
  };
}

/*
 * The HTML page through a hidden frame — its
 * own @page size is kept (no letterhead paper
 * is forced on a 72 mm receipt).
 */
export async function printServerReceipt(doc: ReceiptDoc, id: string, options: { paper?: ReceiptPaper; lang: "ar" | "en" }): Promise<void> {
  const { data } = await getApiClient().get<string>(receiptPath(doc, id), {
    params: receiptQuery({ ...options, format: "html" }),
    responseType: "text",
    timeout: 60_000,
  }).catch(withJsonError);

  printFrame(typeof data === "string" ? data : String(data ?? ""));
}

export async function downloadServerReceipt(doc: ReceiptDoc, id: string, options: { paper?: ReceiptPaper; lang: "ar" | "en"; fileName: string }): Promise<void> {
  await downloadFile(receiptPath(doc, id), receiptQuery({ paper: options.paper, lang: options.lang, format: "pdf" }), options.fileName);
}

/*
 * A text response's error body is JSON text —
 * parsed back so the error shows its message.
 */
async function withJsonError(error: unknown): Promise<never> {
  const response = (error as { response?: { data?: unknown } } | null)?.response;

  if (response && typeof response.data === "string") {
    try {
      response.data = JSON.parse(response.data) as unknown;
    } catch {
      response.data = {};
    }
  }

  throw error;
}

function printFrame(html: string): void {
  const frame = document.createElement("iframe");

  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:fixed;inset-inline-start:-10000px;top:0;width:1px;height:1px;border:0;opacity:0;";
  document.body.appendChild(frame);

  const win = frame.contentWindow;
  const page = frame.contentDocument;

  if (!win || !page) {
    frame.remove();
    return;
  }

  page.open();
  page.write(html);
  page.close();

  window.setTimeout(() => {
    win.focus();
    win.print();
    window.setTimeout(() => frame.remove(), 1000);
  }, 300);
}
