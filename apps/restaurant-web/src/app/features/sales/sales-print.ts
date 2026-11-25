import {
  qrPath,
} from "@onsetway/menu-renderer";

import {
  fromUnits,
} from "../../lib/money";

import {
  qrSvg,
} from "../tax/einvoicing/sale-einvoice";

import {
  printHtml,
} from "../pos/pos-print";

import type {
  Invoice,
  SalCustomer,
  Statement,
} from "./sales-common";

import {
  escapeHtml,
  freeQtyOf,
  hasFreeQty,
  nonZeroAmount,
  numberOf,
  runningBalances,
  sellerLine,
} from "./sales-logic";

/*
 * ==========================================
 * SAL — PRINTING (client side)
 * ==========================================
 *
 * The server has no PDF (§14): invoices and
 * statements are printed from the page. Every
 * text goes through escapeHtml.
 */
export interface PrintContext {
  t: (key: string, values?: Record<string, unknown>) => string;
  money: (value: string | number | null | undefined) => string;
  day: (value: string | null | undefined) => string;
  dir: "ltr" | "rtl";
  lang: string;
  branchName: string;
  customerName: string;
  /*
   * The branch's zone for the issue time in
   * the report footer (missing = this
   * device's).
   */
  timeZone?: string;
}

const STYLE = `
  *{box-sizing:border-box}body{font-family:system-ui,"Segoe UI",Tahoma,sans-serif;margin:24px;color:#111;font-size:13px}
  h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:16px 0 6px}
  .muted{color:#555}.head{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:12px}
  table{width:100%;border-collapse:collapse;margin-top:8px}th,td{border-bottom:1px solid #ddd;padding:6px;text-align:start}
  th{background:#f3f3f3}.num{text-align:end;direction:ltr;unicode-bidi:embed;font-variant-numeric:tabular-nums}
  .totals{margin-inline-start:auto;width:280px;margin-top:12px}.totals td{border:0;padding:3px 6px}.totals .strong td{border-top:1px solid #111;font-weight:700}
  .einv{display:flex;align-items:center;gap:12px;margin-top:16px;page-break-inside:avoid}.einv .pending{font-weight:700;border:2px solid #111;padding:4px 6px}
  @media print{body{margin:10mm}}
`;

function page(ctx: PrintContext, title: string, body: string): string {
  return `<!doctype html><html lang="${escapeHtml(ctx.lang)}" dir="${ctx.dir}"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${STYLE}</style></head><body>${body}</body></html>`;
}

const cell = (value: unknown, num = false) => `<td${num ? ' class="num"' : ""}>${escapeHtml(value)}</td>`;

/*
 * EIN §6–§7: the e-invoice QR when e-invoicing
 * is on for the sale; while it's a placeholder
 * a clear line says it isn't a valid tax QR.
 */
function einvoiceBlock(ctx: PrintContext, qr: { payload: string; placeholder: boolean } | null | undefined): string {
  if (!qr) return "";

  return `<div class="einv">${qrSvg(qrPath(qr.payload), 30)}<div><div>${escapeHtml(ctx.t("print.einvoiceQr"))}</div>${qr.placeholder ? `<div class="pending">${escapeHtml(ctx.t("print.einvoicePending"))}</div>` : ""}</div></div>`;
}

export function printInvoice(invoice: Invoice, customer: SalCustomer | null | undefined, ctx: PrintContext, einvoice?: { payload: string; placeholder: boolean } | null): void {
  const { t, money, day } = ctx;
  const no = numberOf(invoice);
  // O1 §4: the legal seller's name and tax number head the invoice.
  const seller = sellerLine(invoice.seller);
  // Free qty gets its own column only when some line has it.
  const withFree = hasFreeQty(invoice.lines);
  const lines = (invoice.lines ?? [])
    .map((line) => `<tr>${cell(line.item_name || line.description || "—")}${cell(line.qty, true)}${withFree ? cell(freeQtyOf(line) ?? "—", true) : ""}${cell(money(line.unit_price), true)}${cell(money(line.discount_amount ?? "0"), true)}${cell(money(line.line_total ?? null), true)}</tr>`)
    .join("");
  const total = (label: string, value: string | null | undefined, strong = false) => (value == null ? "" : `<tr${strong ? ' class="strong"' : ""}>${cell(label)}${cell(money(value), true)}</tr>`);

  const body = `
    <div class="head">
      <div><h1>${escapeHtml(t("print.invoiceTitle"))}</h1><div class="muted" dir="ltr">${escapeHtml(no)}</div></div>
      <div class="muted">${seller ? `<div><strong>${escapeHtml(seller.name)}</strong></div>${seller.taxNumber ? `<div>${escapeHtml(t("fields.sellerTaxNo", { number: seller.taxNumber }))}</div>` : ""}` : ""}<div>${escapeHtml(ctx.branchName)}</div></div>
    </div>
    <table><tbody>
      <tr>${cell(t("fields.customer"))}${cell(ctx.customerName)}${cell(t("fields.taxNo"))}${cell(customer?.tax_registration_no ?? "—")}</tr>
      <tr>${cell(t("fields.invoiceDate"))}${cell(day(invoice.invoice_date))}${cell(t("fields.dueDate"))}${cell(day(invoice.due_date))}</tr>
      <tr>${cell(t("fields.poReference"))}${cell(invoice.po_reference ?? "—")}${cell(t("fields.currency"))}${cell(invoice.currency_code ?? "—")}</tr>
    </tbody></table>
    <h2>${escapeHtml(t("lines.title"))}</h2>
    <table><thead><tr><th>${escapeHtml(t("fields.item"))}</th><th class="num">${escapeHtml(t("fields.qty"))}</th>${withFree ? `<th class="num">${escapeHtml(t("lines.freeQty"))}</th>` : ""}<th class="num">${escapeHtml(t("fields.unitPrice"))}</th><th class="num">${escapeHtml(t("fields.discount"))}</th><th class="num">${escapeHtml(t("fields.lineTotal"))}</th></tr></thead><tbody>${lines}</tbody></table>
    <table class="totals"><tbody>
      ${total(t("fields.subtotal"), invoice.subtotal)}
      ${total(t("fields.discount"), invoice.discount_total)}
      ${total(t("fields.serviceCharge"), invoice.service_charge)}
      ${total(t("fields.tax"), invoice.tax_total)}
      ${total(t("fields.specialTaxIncluded"), nonZeroAmount(invoice.special_tax_amount))}
      ${total(t("fields.total"), invoice.total, true)}
      ${total(t("fields.paid"), invoice.paid_amount)}
      ${total(t("fields.credited"), invoice.credited_amount)}
    </tbody></table>
    ${invoice.notes ? `<h2>${escapeHtml(t("fields.notes"))}</h2><p>${escapeHtml(invoice.notes)}</p>` : ""}
    ${einvoiceBlock(ctx, einvoice)}
  `;

  printHtml(page(ctx, no, body), { lang: ctx.lang, timeZone: ctx.timeZone });
}

export function printStatement(statement: Statement, range: { from: string; to: string }, ctx: PrintContext): void {
  const { t, money, day } = ctx;
  const balances = runningBalances(statement.opening_balance, statement.rows);
  const rows = statement.rows
    .map((row, index) => `<tr>${cell(day(row.date ?? row.doc_date))}${cell(row.doc_no ?? row.reference ?? "—")}${cell(row.description ?? (row.doc_type || row.type ? t(`statementType.${row.doc_type ?? row.type}`, { defaultValue: t("statementType.other") }) : "—"))}${cell(money(row.debit ?? null), true)}${cell(money(row.credit ?? null), true)}${cell(money(fromUnits(balances[index] ?? 0n)), true)}</tr>`)
    .join("");

  const body = `
    <div class="head">
      <div><h1>${escapeHtml(t("print.statementTitle"))}</h1><div class="muted">${escapeHtml(ctx.customerName)}</div></div>
      <div class="muted">${escapeHtml(t("statement.period", { from: day(range.from), to: day(range.to) }))}</div>
    </div>
    <table class="totals" style="margin-inline-start:0"><tbody>
      <tr>${cell(t("statement.opening"))}${cell(money(statement.opening_balance ?? "0"), true)}</tr>
    </tbody></table>
    <table><thead><tr><th>${escapeHtml(t("fields.date"))}</th><th>${escapeHtml(t("fields.document"))}</th><th>${escapeHtml(t("fields.description"))}</th><th class="num">${escapeHtml(t("statement.debit"))}</th><th class="num">${escapeHtml(t("statement.credit"))}</th><th class="num">${escapeHtml(t("statement.balance"))}</th></tr></thead><tbody>${rows}</tbody></table>
    <table class="totals"><tbody>
      <tr class="strong">${cell(t("statement.closing"))}${cell(money(statement.closing_balance ?? null), true)}</tr>
    </tbody></table>
  `;

  printHtml(page(ctx, t("print.statementTitle"), body), { lang: ctx.lang, timeZone: ctx.timeZone });
}
