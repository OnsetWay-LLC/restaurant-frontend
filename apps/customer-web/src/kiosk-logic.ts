import type {
  CartLine,
} from "@onsetway/menu-renderer";

import {
  defaultLayout,
  isShown,
  layoutText,
  normalizeLayout,
  PRINT_DOCUMENT_DEFS,
  setElement,
  type PrintLayout,
} from "@onsetway/ui/print-layout";

import {
  formatMoney,
  kioskPayments,
  type KioskEinvoice,
  type KioskOrder,
  type KioskPayment,
  type ReceiptPrintStatus,
} from "./guest-logic";

/*
 * ==========================================
 * KIOSK — pure helpers (Q1 §4)
 * ==========================================
 *
 * What checkout offers, what the printed
 * ticket says, when it prints, and the
 * countdown back to the start screen.
 */

/*
 * The payments shown at checkout: the ones the
 * kiosk takes right now, and whether the card
 * is set up but its reader is down (then the
 * card tile shows, greyed out, with the reason).
 */
export function kioskPaymentOptions(payments: readonly string[] | undefined, cardAvailable: boolean): { offered: KioskPayment[]; cardOff: boolean } {
  const offered = kioskPayments(payments, cardAvailable);
  const wanted = kioskPayments(payments, true);

  return { offered, cardOff: !cardAvailable && wanted.includes("card") };
}

/*
 * The address the guest's phone opens: the dev
 * setup's LAN address (VITE_PUBLIC_ORIGIN, from
 * ONSETWAY_DEV_PUBLIC_ORIGIN) when set, else
 * this page's own — so a kiosk opened on
 * localhost still prints a link a phone can open.
 */
export function publicOrigin(configured: string | undefined = import.meta.env.VITE_PUBLIC_ORIGIN as string | undefined, fallback: string = globalThis.location?.origin ?? ""): string {
  const value = (configured ?? "").trim().replace(/\/+$/, "");

  return value || fallback;
}

/*
 * The public order page the guest opens with
 * the QR (/apps/customer/o/:token). The branch
 * code (?b=) lets the page dress in the
 * restaurant's menu look while the tracker reply
 * carries no branding of its own.
 */
export function trackerUrl(origin: string, token: string | null | undefined, branchCode?: string | null): string | null {
  if (!token) return null;

  const code = (branchCode ?? "").trim();

  return `${origin}/apps/customer/o/${encodeURIComponent(token)}${code ? `?b=${encodeURIComponent(code)}` : ""}`;
}

/*
 * ----------------------------------------
 * The kiosk's receipt printer (proposed
 * contract printer-setup-2026-11-23 §5)
 * ----------------------------------------
 *
 * - server: the server prints on the kiosk's
 *   network printer; the kiosk never opens the
 *   print dialog, it shows how the print went;
 * - device: the kiosk prints from the browser
 *   (as before), honouring the layout.
 * No `receipt` in the setup → device with the
 * kiosk's default look.
 */
export type KioskPaper = "80mm" | "58mm";

export interface KioskReceipt {
  mode: "server" | "device";
  printer_name: string | null;
  paper: KioskPaper;
  layout: PrintLayout;

  /*
   * Optional header lines (address_phone,
   * tax_number elements) when the server sends
   * them.
   */
  address: string | null;
  phone: string | null;
  tax_number: string | null;
}

const line = (value: unknown, max: number): string | null => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);

export function readKioskReceipt(raw: unknown): KioskReceipt | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  const box = raw as Record<string, unknown>;
  const layout = normalizeLayout("kiosk_receipt", box.layout);
  const paper: KioskPaper = box.paper === "58mm" || box.paper === "80mm" ? box.paper : layout.paper === "58mm" ? "58mm" : "80mm";

  return {
    mode: box.mode === "server" ? "server" : "device",
    printer_name: line(box.printer_name, 80),
    paper,
    layout: { ...layout, paper },
    address: line(box.address, 160),
    phone: line(box.phone, 40),
    tax_number: line(box.tax_number, 40),
  };
}

/*
 * The look with no layout from the server: the
 * kiosk ticket as it always printed (no branch
 * line).
 */
export const KIOSK_DEFAULT_LAYOUT: PrintLayout = setElement(defaultLayout("kiosk_receipt"), "branch_name", false);

/*
 * The receipt's language: "guest" = the language
 * the guest used on the kiosk.
 */
export function receiptLanguage(layout: PrintLayout | null | undefined, guestLanguage: string): string {
  const fixed = layout?.language;

  return fixed && fixed !== "guest" ? fixed : guestLanguage;
}

export interface KioskTicketLine {
  key: string;
  qty: number;
  name: string;
  detail: string;
  price?: string;
}

export interface KioskTicketCard {
  brand: string | null;
  last4: string | null;
  authCode: string | null;
  txnRef: string | null;
}

export interface KioskTicket {
  number: string;
  orderType: "dine_in" | "takeaway";
  name: string | null;
  time: string;
  lines: KioskTicketLine[];
  total: string;
  payment: KioskPayment;

  /*
   * Paid already (card approved, or the cashier
   * took it) → "Paid"; else "Pay at the counter".
   */
  paid: boolean;
  trackUrl: string | null;

  // what the layout asks for
  paper: KioskPaper;
  numberSize: "large" | "normal";
  language: string;
  show: Record<string, boolean>;
  thanks: string;
  note: string;
  branchName: string | null;
  address: string | null;
  phone: string | null;
  taxNumber: string | null;
  subtotal: string | null;
  tax: string | null;
  card: KioskTicketCard | null;

  /*
   * The e-invoice QR: only on a paid order (a
   * counter ticket gets it on the cashier's
   * receipt), and it can't be switched off.
   */
  einvoice: KioskEinvoice | null;
}

const MONEY_UNITS = 10_000;

/*
 * The ticket from the server's order (number,
 * real total, type, payment) and the guest's
 * cart (the reply has no lines), as the
 * printer's layout asks (no layout → the
 * kiosk's default look).
 */
export function kioskTicket(
  order: KioskOrder,
  lines: readonly (Pick<CartLine, "key" | "name" | "qty" | "options"> & { unitPrice?: bigint })[],
  options: { origin: string; language: string; currency: string; branchCode?: string | null; now?: Date; receipt?: KioskReceipt | null; branchName?: string | null },
): KioskTicket {
  const layout = options.receipt?.layout ?? KIOSK_DEFAULT_LAYOUT;
  const language = receiptLanguage(layout, options.language);
  const currency = order.currency_code || options.currency;
  const made = order.created_at ? new Date(order.created_at) : null;
  const when = made && !Number.isNaN(made.getTime()) ? made : (options.now ?? new Date());
  const money = (value: string | number | null | undefined) => (value === null || value === undefined || value === "" ? null : formatMoney(value, currency, language));
  let time: string;

  try {
    time = new Intl.DateTimeFormat(language, { dateStyle: "short", timeStyle: "short" }).format(when);
  } catch {
    time = when.toISOString().slice(0, 16).replace("T", " ");
  }

  const show = Object.fromEntries(PRINT_DOCUMENT_DEFS.kiosk_receipt.elements.map((item) => [item.key, isShown(layout, item.key)]));
  const card = order.card_last4 || order.auth_code || order.txn_ref ? { brand: order.card_brand ?? null, last4: order.card_last4 ?? null, authCode: order.auth_code ?? null, txnRef: order.txn_ref ?? null } : null;

  return {
    number: order.order_no,
    orderType: order.order_type === "takeaway" ? "takeaway" : "dine_in",
    name: order.name?.trim() || null,
    time,
    lines: lines
      .filter((entry) => entry.qty > 0)
      .map((entry) => ({
        key: entry.key,
        qty: entry.qty,
        name: entry.name,
        detail: show.modifiers ? entry.options.map((option) => option.name).filter(Boolean).join(" · ") : "",
        ...(show.unit_prices && typeof entry.unitPrice === "bigint" ? { price: formatMoney(Number(entry.unitPrice * BigInt(entry.qty)) / MONEY_UNITS, currency, language) } : {}),
      })),
    total: formatMoney(order.total, currency, language),
    payment: order.payment,
    paid: order.status === "confirmed",
    trackUrl: trackerUrl(options.origin, order.tracker_token, options.branchCode),
    paper: options.receipt?.paper ?? (layout.paper === "58mm" ? "58mm" : "80mm"),
    numberSize: layout.order_number_size,
    language,
    show,
    thanks: layoutText(layout, "thanks", language),
    note: layoutText(layout, "note", language),
    branchName: options.branchName?.trim() || null,
    address: options.receipt?.address ?? null,
    phone: options.receipt?.phone ?? null,
    taxNumber: options.receipt?.tax_number ?? null,
    subtotal: money(order.subtotal),
    tax: money(order.tax_total),
    card,
    einvoice: order.status === "confirmed" ? (order.einvoice ?? null) : null,
  };
}

/*
 * When the kiosk prints by itself, once each:
 * - a counter order as soon as it is made
 *   (the guest takes it to the cashier);
 * - a card order once the card is approved.
 * Anything else → null (no print).
 */
export function ticketPrintKey(order: Pick<KioskOrder, "id" | "status" | "payment"> | null | undefined): string | null {
  if (!order) return null;
  if (order.payment === "counter" && order.status === "awaiting_payment") return `${order.id}:counter`;
  if (order.payment === "card" && order.status === "confirmed") return `${order.id}:paid`;

  return null;
}

/*
 * ----------------------------------------
 * Server printing: the status line, polling
 * and the countdown
 * ----------------------------------------
 */

// how often the kiosk asks while the receipt is queued, and for how long
export const RECEIPT_POLL_MS = 1500;
export const RECEIPT_WAIT_MS = 30_000;

type ReceiptOrder = Pick<KioskOrder, "id" | "status" | "payment" | "receipt_print">;

/*
 * The paper this screen waits for (server mode),
 * one key per order + kind; null = none.
 */
export function receiptKey(order: ReceiptOrder | null | undefined, receipt: Pick<KioskReceipt, "mode"> | null | undefined): string | null {
  if (receipt?.mode !== "server" || !order) return null;

  return ticketPrintKey(order) ?? (order.receipt_print ? `${order.id}:${order.status}` : null);
}

/*
 * What the guest is told about the server's
 * print (null = nothing to say: device mode, or
 * no paper for this screen). Still queued after
 * the wait → failed (photograph the code).
 */
export function receiptStatus(order: ReceiptOrder | null | undefined, receipt: Pick<KioskReceipt, "mode"> | null | undefined, timedOut = false): ReceiptPrintStatus | null {
  if (!receiptKey(order, receipt)) return null;

  const status = order?.receipt_print?.status ?? "queued";

  return status === "queued" && timedOut ? "failed" : status;
}

export const RECEIPT_LINE_KEYS: Record<ReceiptPrintStatus, string> = {
  queued: "kiosk.receiptPrinting",
  printed: "kiosk.receiptTake",
  failed: "kiosk.receiptFailed",
};

/*
 * Keep asking the server while the receipt is
 * queued (the order itself may be settled).
 */
export function pollsForReceipt(order: ReceiptOrder | null | undefined, receipt: Pick<KioskReceipt, "mode"> | null | undefined, timedOut = false): boolean {
  return receiptStatus(order, receipt, timedOut) === "queued";
}

/*
 * The countdown back to the start may run:
 * - server mode: once the print is over
 *   (printed / failed / the wait is up);
 * - device mode: once the browser's print is
 *   over.
 */
export function countdownMayStart(order: ReceiptOrder | null | undefined, receipt: Pick<KioskReceipt, "mode"> | null | undefined, state: { printing: boolean; timedOut: boolean }): boolean {
  if (!returnsToStart(order)) return false;
  if (receipt?.mode === "server") return receiptStatus(order, receipt, state.timedOut) !== "queued";

  return !state.printing;
}

/*
 * Seconds left before the screen goes back to
 * the start (rounded up, never below zero).
 */
export const KIOSK_RETURN_SECONDS = 25;

export function secondsLeft(startedAt: number, now: number, seconds: number = KIOSK_RETURN_SECONDS): number {
  return Math.max(0, Math.ceil((startedAt + seconds * 1000 - now) / 1000));
}

/*
 * Which screens count down back to the start:
 * the counter ticket, the paid order and a
 * cancelled one (never while the card reader
 * waits or after a decline).
 */
export function returnsToStart(order: Pick<KioskOrder, "status" | "payment"> | null | undefined): boolean {
  if (!order) return false;

  return order.status === "confirmed" || order.status === "cancelled" || (order.status === "awaiting_payment" && order.payment === "counter");
}
