import {
  useCallback,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  qrPath,
} from "@onsetway/menu-renderer";

import {
  getOrderInvoice,
  getRatingLink,
  reprintInvoice,
} from "./pos-api";

import {
  showError,
} from "./pos-errors";

import type {
  Invoice,
  OrderDetail,
  PaymentsReply,
} from "./pos-types";

import {
  invoiceHtml,
  printHtml,
  provisionalReceiptHtml,
  type ReceiptEinvoice,
  type ReceiptRating,
  type ReceiptTracker,
} from "./print";

import {
  trackerUrl,
} from "./tracker-link";

import {
  fetchInvoiceQr,
} from "./einvoice/einvoice-api";

import {
  invoiceEinvoice,
  pendingText,
  pickEinvoice,
  shouldRefresh,
} from "./einvoice/einvoice-logic";

/*
 * ==========================================
 * PRINT / REPRINT THE INVOICE
 * ==========================================
 *
 * Print = GET /pos/orders/:id/invoice and
 * print its snapshot. Reprint = POST
 * /pos/invoices/:id/reprints (the server
 * counts copies) and print with its stamp.
 */
export function usePrintInvoice() {
  const { t } = useTranslation("pos/pos");

  const labels = useCallback(
    () => ({
      title: t("invoice.title"),
      invoiceNo: t("invoice.number"),
      order: t("invoice.order"),
      date: t("invoice.date"),
      subtotal: t("summary.subtotal"),
      discount: t("summary.discounts"),
      service: t("summary.service"),
      specialTax: t("summary.specialTax"),
      tax: t("summary.tax"),
      tip: t("summary.tip"),
      total: t("summary.total"),
      payments: t("invoice.payments"),
      method: (method: string) => t(`method.${method}`),
      thanks: t("invoice.thanks"),
      taxNumber: t("invoice.taxNumber"),
      commercialRegister: t("invoice.commercialRegister"),
    }),
    [t],
  );

  /*
   * N4 RTG: the rating QR when the order has a
   * link (quietly left out when it hasn't or
   * the cashier can't see it).
   */
  const ratingFor = useCallback(
    async (orderId: string): Promise<ReceiptRating | undefined> => {
      try {
        const link = await getRatingLink(orderId);
        const url = link.qr_payload_url || link.url;

        return url && !link.expired && !link.used ? { url, label: t("rating.receipt"), qr: qrPath(url) } : undefined;
      } catch {
        return undefined;
      }
    },
    [t],
  );

  /*
   * EIN §6–§7: the invoice's e-invoice QR (a
   * pending one is asked for again first);
   * none when the invoice has no e-invoice.
   */
  const einvoiceFor = useCallback(
    async (invoice: Invoice): Promise<ReceiptEinvoice | undefined> => {
      const own = invoiceEinvoice(invoice);
      const qr = shouldRefresh(own) ? pickEinvoice(own, await fetchInvoiceQr(invoice.id)) : own;

      if (!qr) return undefined;

      return { label: t("einvoice.label"), pending: qr.placeholder ? pendingText(t("einvoice.pending")) : null, qr: qrPath(qr.payload) };
    },
    [t],
  );

  /*
   * The pager: "track your order" QR when the
   * order has a tracker token.
   */
  const trackerFor = useCallback(
    (token: string | null | undefined): ReceiptTracker | undefined => {
      const url = trackerUrl(token);

      return url ? { url, label: t("invoice.trackOrder"), qr: qrPath(url) } : undefined;
    },
    [t],
  );

  const render = useCallback(
    (invoice: Invoice, stamp?: string, rating?: ReceiptRating, einvoice?: ReceiptEinvoice, tracker?: ReceiptTracker) => {
      const language = i18n.language;

      printHtml(
        invoiceHtml(
          invoice,
          labels(),
          language,
          i18n.dir(language) === "rtl" ? "rtl" : "ltr",
          stamp ? t("invoice.copy", { stamp }) : undefined,
          rating,
          einvoice,
          tracker,
        ),
      );
    },
    [t, labels],
  );

  const printProvisional = useCallback(
    (order: OrderDetail, payments: PaymentsReply | null) => {
      const language = i18n.language;
      const label = order.offline_label ? t("offline.orderLabel", { no: order.offline_label }) : t("panel.orderNo", { no: order.daily_no });

      printHtml(provisionalReceiptHtml(order, payments, { ...labels(), provisional: t("offline.receiptStamp"), orderLabel: label }, language, i18n.dir(language) === "rtl" ? "rtl" : "ltr"));
    },
    [t, labels],
  );

  const print = useCallback(
    async (orderId: string, trackerToken?: string | null) => {
      try {
        const [invoice, rating] = await Promise.all([getOrderInvoice(orderId), ratingFor(orderId)]);

        render(invoice, undefined, rating, await einvoiceFor(invoice), trackerFor(trackerToken));
      } catch (error) {
        showError(error);
      }
    },
    [render, ratingFor, einvoiceFor, trackerFor],
  );

  const reprint = useCallback(
    async (orderId: string, terminalId: string, trackerToken?: string | null) => {
      try {
        const invoice = await getOrderInvoice(orderId);
        const [copy, rating] = await Promise.all([reprintInvoice(invoice.id, terminalId), ratingFor(orderId)]);

        render(copy.invoice, String(copy.copy_no), rating, await einvoiceFor(copy.invoice), trackerFor(trackerToken));
      } catch (error) {
        showError(error);
      }
    },
    [render, ratingFor, einvoiceFor, trackerFor],
  );

  return { print, reprint, printProvisional };
}
