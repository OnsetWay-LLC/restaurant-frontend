import {
  applyPaper,
  printDocument,
} from "@onsetway/ui";

import {
  formatMoney,
  formatQuantity,
} from "./money";

import type {
  Invoice,
  InvoiceSeller,
  OrderDetail,
  PaymentsReply,
} from "./pos-types";

import {
  posPrinter,
} from "./printer-settings";

/*
 * ==========================================
 * PRINTING (contract §14: the UI prints)
 * ==========================================
 *
 * A hidden iframe gets the page and prints
 * it; the cashier's screen stays as it is.
 * Every page is fitted to this device's paper
 * (80 / 58 mm roll, A4, A5) and printed as many
 * times as the device asks.
 */
export function printHtml(html: string) {
  printDocument(withDevicePaper(html));
}

export const withDevicePaper = (html: string) => applyPaper(html, posPrinter());

const escape = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/*
 * A sold gift card's slip (number, PIN once,
 * balance) on this device's paper — never the
 * whole cashier screen.
 */
export function printGiftCardSlip(slip: { title: string; number: string; pin: string | null; balance: string; note: string; dir: "rtl" | "ltr" }) {
  printHtml(`<!doctype html><html dir="${slip.dir}"><head><meta charset="utf-8"><title>${escape(slip.title)}</title>
<style>body{font-family:system-ui,sans-serif;margin:0;padding:8px;text-align:center}h1{font-size:16px;margin:0 0 8px}
.n{font-family:monospace;font-size:18px;font-weight:700;direction:ltr;margin:6px 0}.p{font-family:monospace;font-size:22px;font-weight:700;letter-spacing:4px;direction:ltr}
p{margin:6px 0;font-size:12px}</style></head><body>
<h1>${escape(slip.title)}</h1><div class="n">${escape(slip.number)}</div>${slip.pin ? `<div class="p">${escape(slip.pin)}</div>` : ""}
<p>${escape(slip.balance)}</p><p>${escape(slip.note)}</p></body></html>`);
}

export interface InvoiceLabels {
  title: string;
  invoiceNo: string;
  order: string;
  date: string;
  subtotal: string;
  discount: string;
  service: string;
  specialTax: string;
  tax: string;
  tip: string;
  total: string;
  payments: string;
  method: (method: string) => string;
  thanks: string;
  taxNumber: string;
  commercialRegister: string;
}

/*
 * O1 §4: the seller (the franchise's legal
 * entity or the restaurant) under the title —
 * name, tax number, commercial register. Left
 * out when the server has nothing to print.
 */
export function sellerBlock(seller: InvoiceSeller | null | undefined, labels: Pick<InvoiceLabels, "taxNumber" | "commercialRegister">): string {
  if (!seller || seller.source === "missing") return "";

  const name = seller.legal_name?.trim() ?? "";
  const tax = seller.tax_number?.trim() ?? "";
  const register = seller.commercial_register?.trim() ?? "";

  if (!name && !tax && !register) return "";

  const parts = [
    name ? `<div class="seller-name"><bdi>${escape(name)}</bdi></div>` : "",
    tax ? `<div>${escape(labels.taxNumber)}: <bdi>${escape(tax)}</bdi></div>` : "",
    register ? `<div>${escape(labels.commercialRegister)}: <bdi>${escape(register)}</bdi></div>` : "",
  ];

  return `<div class="seller">${parts.join("")}</div>`;
}

/*
 * The receipt, from invoice.snapshot (§6.2)
 * and the invoice totals as the server sent
 * them. `stamp` = "COPY n" on a reprint.
 */
/*
 * N4 RTG: "rate your visit" QR under the
 * receipt (the link's qr_payload_url, also as
 * text for those who can't scan).
 */
export interface ReceiptRating {
  url: string;
  label: string;
  qr: { size: number; path: string };
}

function ratingBlock(rating: ReceiptRating | undefined): string {
  if (!rating) return "";

  const quiet = 2;
  const box = rating.qr.size + quiet * 2;

  return `<div class="rate"><div>${escape(rating.label)}</div><svg viewBox="${-quiet} ${-quiet} ${box} ${box}" width="120" height="120" shape-rendering="crispEdges"><rect x="${-quiet}" y="${-quiet}" width="${box}" height="${box}" fill="#fff"/><path d="${escape(rating.qr.path)}" fill="#000"/></svg><div class="url">${escape(rating.url)}</div></div>`;
}

/*
 * EIN §6–§7: the e-invoice QR (qr_payload as a
 * QR); while it's a placeholder, the visible
 * "not a valid tax QR" line under it.
 */
export interface ReceiptEinvoice {
  label: string;
  pending: string | null;
  qr: { size: number; path: string };
}

function einvoiceBlock(einvoice: ReceiptEinvoice | undefined): string {
  if (!einvoice) return "";

  const quiet = 2;
  const box = einvoice.qr.size + quiet * 2;

  return `<div class="einv"><div>${escape(einvoice.label)}</div><svg viewBox="${-quiet} ${-quiet} ${box} ${box}" width="140" height="140" shape-rendering="crispEdges"><rect x="${-quiet}" y="${-quiet}" width="${box}" height="${box}" fill="#fff"/><path d="${escape(einvoice.qr.path)}" fill="#000"/></svg>${einvoice.pending ? `<div class="pending">${escape(einvoice.pending)}</div>` : ""}</div>`;
}

/*
 * The pager: "track your order" QR under the
 * order number, to the guest's tracker page
 * (the phone buzzes when the order is ready).
 */
export interface ReceiptTracker {
  url: string;
  label: string;
  qr: { size: number; path: string };
}

export function trackerBlock(tracker: ReceiptTracker | undefined): string {
  if (!tracker) return "";

  const quiet = 2;
  const box = tracker.qr.size + quiet * 2;

  return `<div class="track"><div>${escape(tracker.label)}</div><svg viewBox="${-quiet} ${-quiet} ${box} ${box}" width="120" height="120" shape-rendering="crispEdges"><rect x="${-quiet}" y="${-quiet}" width="${box}" height="${box}" fill="#fff"/><path d="${escape(tracker.qr.path)}" fill="#000"/></svg></div>`;
}

export function invoiceHtml(invoice: Invoice, labels: InvoiceLabels, language: string, dir: "rtl" | "ltr", stamp?: string, rating?: ReceiptRating, einvoice?: ReceiptEinvoice, tracker?: ReceiptTracker): string {
  const money = (value: string | null | undefined) => escape(formatMoney(value ?? null, invoice.currency_code, language));
  const lines = invoice.snapshot.lines
    .filter((line) => line.status === "active")
    .map((line) => {
      const modifiers = (line.modifiers ?? []).map((modifier) => `<div class="mod">+ ${escape(modifier.name)}</div>`).join("");
      const total = line.tax?.line_total ?? null;

      return `<tr><td><bdi>${escape(formatQuantity(line.quantity))} × ${escape(line.name)}</bdi>${modifiers}</td><td class="num">${total === null ? "" : money(total)}</td></tr>`;
    })
    .join("");
  const payments = invoice.snapshot.payments.map((payment) => `<tr><td>${escape(labels.method(payment.method))}</td><td class="num">${money(payment.amount)}</td></tr>`).join("");
  const row = (label: string, value: string | null | undefined, strong = false) =>
    value && Number(value) !== 0 ? `<tr class="${strong ? "strong" : ""}"><td>${escape(label)}</td><td class="num">${money(value)}</td></tr>` : "";

  return `<!doctype html><html lang="${escape(language)}" dir="${dir}"><head><meta charset="utf-8"><title>${escape(invoice.invoice_no)}</title>
<style>
body{font-family:system-ui,sans-serif;font-size:12px;margin:0;padding:12px;color:#000;max-width:80mm}
h1{font-size:16px;text-align:center;margin:0 0 6px}
.stamp{text-align:center;font-weight:700;border:2px solid #000;padding:2px;margin:6px 0}
.seller{text-align:center;margin-bottom:6px}.seller-name{font-weight:700}
.meta{text-align:center;margin-bottom:8px}
table{width:100%;border-collapse:collapse}td{padding:2px 0;vertical-align:top}
.num{text-align:end;white-space:nowrap;direction:ltr;unicode-bidi:isolate}
.mod{color:#444;font-size:11px;padding-inline-start:8px}
hr{border:0;border-top:1px dashed #000;margin:6px 0}
.strong td{font-weight:700;font-size:14px}
.thanks{text-align:center;margin-top:10px}
.track{text-align:center;margin:0 0 8px;font-weight:700}
.rate{text-align:center;margin-top:10px}.rate .url{font-size:9px;word-break:break-all;direction:ltr}
.einv{text-align:center;margin-top:10px}.einv .pending{font-weight:700;border:1px solid #000;padding:2px;margin-top:4px}
@page{margin:4mm}
</style></head><body>
<h1>${escape(labels.title)}</h1>
${sellerBlock(invoice.seller, labels)}
${stamp ? `<div class="stamp">${escape(stamp)}</div>` : ""}
<div class="meta">${escape(labels.invoiceNo)}: <bdi>${escape(invoice.invoice_no)}</bdi><br>${escape(labels.order)}: #${escape(invoice.snapshot.order.daily_no)}<br>${escape(labels.date)}: <bdi>${escape(new Date(invoice.issued_at).toLocaleString(language))}</bdi></div>
${trackerBlock(tracker)}
<hr><table>${lines}</table><hr>
<table>${row(labels.subtotal, invoice.subtotal)}${row(labels.discount, invoice.discount_total)}${row(labels.service, invoice.service_charge)}${row(labels.specialTax, invoice.special_tax)}${row(labels.tax, invoice.sales_tax)}${row(labels.total, invoice.grand_total, true)}${row(labels.tip, invoice.tip_total)}</table>
${payments ? `<hr><div>${escape(labels.payments)}</div><table>${payments}</table>` : ""}
<div class="thanks">${escape(labels.thanks)}</div>
${einvoiceBlock(einvoice)}
${ratingBlock(rating)}
</body></html>`;
}

/*
 * Offline: a receipt from what this device
 * knows, clearly marked "not synced yet" —
 * not an invoice (the server numbers those).
 */
export function provisionalReceiptHtml(order: OrderDetail, payments: PaymentsReply | null, labels: InvoiceLabels & { provisional: string; orderLabel: string }, language: string, dir: "rtl" | "ltr"): string {
  const money = (value: string | null | undefined) => escape(formatMoney(value ?? null, order.currency_code, language));
  const lines = order.lines
    .filter((line) => line.status === "active")
    .map((line) => {
      const modifiers = line.modifiers.map((modifier) => `<div class="mod">+ ${escape(modifier.name)}</div>`).join("");
      const total = order.totals?.lines.find((row) => row.line_no === line.line_no)?.line_total ?? null;

      return `<tr><td><bdi>${escape(formatQuantity(line.quantity))} × ${escape(line.name)}</bdi>${modifiers}</td><td class="num">${total === null ? "" : money(total)}</td></tr>`;
    })
    .join("");
  const paid = (payments?.items ?? [])
    .filter((row) => row.status === "completed")
    .map((row) => `<tr><td>${escape(labels.method(row.method))}</td><td class="num">${money(row.amount)}</td></tr>`)
    .join("");

  return `<!doctype html><html lang="${escape(language)}" dir="${dir}"><head><meta charset="utf-8"><title>${escape(labels.orderLabel)}</title>
<style>
body{font-family:system-ui,sans-serif;font-size:12px;margin:0;padding:12px;color:#000;max-width:80mm}
h1{font-size:16px;text-align:center;margin:0 0 6px}
.stamp{text-align:center;font-weight:700;border:2px dashed #000;padding:4px;margin:6px 0}
table{width:100%;border-collapse:collapse}td{padding:2px 0;vertical-align:top}
.num{text-align:end;white-space:nowrap;direction:ltr;unicode-bidi:isolate}
.mod{color:#444;font-size:11px;padding-inline-start:8px}
hr{border:0;border-top:1px dashed #000;margin:6px 0}
.strong td{font-weight:700;font-size:14px}
@page{margin:4mm}
</style></head><body>
<h1>${escape(labels.title)}</h1>
<div class="stamp">${escape(labels.provisional)}</div>
<div style="text-align:center">${escape(labels.orderLabel)}<br><bdi>${escape(new Date().toLocaleString(language))}</bdi></div>
<hr><table>${lines}</table><hr>
<table><tr class="strong"><td>${escape(labels.total)}</td><td class="num">${money(order.payable_total ?? order.totals?.grand_total)}</td></tr></table>
${paid ? `<hr><div>${escape(labels.payments)}</div><table>${paid}</table>` : ""}
<div class="stamp">${escape(labels.provisional)}</div>
</body></html>`;
}
