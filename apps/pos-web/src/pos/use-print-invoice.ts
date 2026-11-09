import {
  useCallback,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  getOrderInvoice,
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
} from "./print";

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
      tax: t("summary.tax"),
      tip: t("summary.tip"),
      total: t("summary.total"),
      payments: t("invoice.payments"),
      method: (method: string) => t(`method.${method}`),
      thanks: t("invoice.thanks"),
    }),
    [t],
  );

  const render = useCallback(
    (invoice: Invoice, stamp?: string) => {
      const language = i18n.language;

      printHtml(
        invoiceHtml(
          invoice,
          labels(),
          language,
          i18n.dir(language) === "rtl" ? "rtl" : "ltr",
          stamp ? t("invoice.copy", { stamp }) : undefined,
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
    async (orderId: string) => {
      try {
        render(await getOrderInvoice(orderId));
      } catch (error) {
        showError(error);
      }
    },
    [render],
  );

  const reprint = useCallback(
    async (orderId: string, terminalId: string) => {
      try {
        const invoice = await getOrderInvoice(orderId);
        const copy = await reprintInvoice(invoice.id, terminalId);

        render(copy.invoice, String(copy.copy_no));
      } catch (error) {
        showError(error);
      }
    },
    [render],
  );

  return { print, reprint, printProvisional };
}
