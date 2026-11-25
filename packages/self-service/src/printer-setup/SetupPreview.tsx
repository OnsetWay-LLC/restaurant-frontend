import {
  useMemo,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  layoutText,
  PrintPreview,
  type PrintLayout,
  type PrintPreviewLabels,
  type PrintPreviewSample,
} from "@onsetway/ui";

import {
  usePaperIdentity,
} from "./setup.api";

/*
 * The wizard's live paper: sample data and
 * words in the app's language, the owner's own
 * thank-you / note text when filled.
 */
export function SetupPreview({ layout, einvoice, restaurantName, branchName }: { layout: PrintLayout; einvoice: boolean; restaurantName?: string; branchName?: string }) {
  const { t } = useTranslation("printer-setup");
  const language = layout.language === "guest" ? i18n.language : layout.language;
  const { identity } = usePaperIdentity(language);
  const name = identity?.name || restaurantName || t("preview.sample.restaurant");
  const addressPhone = identity && (identity.address || identity.phone) ? [identity.address, identity.phone].filter(Boolean).join(" · ") : t("preview.sample.addressPhone");

  const sample = useMemo<PrintPreviewSample>(
    () => ({
      logoText: name.trim().slice(0, 2).toUpperCase(),
      logoUrl: identity?.logoUrl ?? null,
      restaurantName: name,
      branchName: branchName || t("preview.sample.branch"),
      addressPhone,
      taxNumber: "300012345600003",
      orderNumber: "A-042",
      invoiceNumber: "INV-1287",
      orderType: t("preview.sample.orderType"),
      table: "T4",
      customerName: t("preview.sample.customer"),
      cashier: t("preview.sample.cashier"),
      server: t("preview.sample.server"),
      guests: "3",
      dateTime: "23/11/2026 13:45",
      stationName: t("preview.sample.station"),
      orderNote: t("preview.sample.orderNote"),
      items: [
        { qty: 1, name: t("preview.sample.item1"), price: "6.50", unitPrice: "6.50", modifiers: [t("preview.sample.modifier1"), t("preview.sample.modifier2")], note: t("preview.sample.itemNote"), course: t("preview.sample.course2"), seat: t("preview.sample.seat") },
        { qty: 2, name: t("preview.sample.item2"), price: "4.00", unitPrice: "2.00", course: t("preview.sample.course1") },
        { qty: 1, name: t("preview.sample.item3"), price: "2.25", unitPrice: "2.25", course: t("preview.sample.course2") },
      ],
      subtotal: "12.75",
      discount: "-1.00",
      serviceCharge: "1.18",
      tax: "1.94",
      total: "14.87",
      paymentMethod: t("preview.sample.payment"),
      cardDetails: "VISA •••• 4242",
      authCode: "083145",
      txnRef: "TX-55120",
      changeDue: "0.00",
      reportTitle: t("preview.sample.reportTitle"),
      reportRows: [
        { label: t("preview.sample.reportOrders"), value: "42" },
        { label: t("preview.sample.reportSales"), value: "1,284.50" },
        { label: t("preview.sample.reportCash"), value: "512.00" },
        { label: t("preview.sample.reportCard"), value: "772.50" },
      ],
      printedBy: t("preview.sample.cashier"),
      thanks: layoutText(layout, "thanks", language) || t("preview.sample.thanks"),
      note: layoutText(layout, "note", language) || t("preview.sample.note"),
    }),
    [t, layout, language, name, addressPhone, identity, branchName],
  );

  const labels: PrintPreviewLabels = {
    order: t("preview.labels.order"),
    invoice: t("preview.labels.invoice"),
    table: t("preview.labels.table"),
    customer: t("preview.labels.customer"),
    cashier: t("preview.labels.cashier"),
    server: t("preview.labels.server"),
    guests: t("preview.labels.guests"),
    subtotal: t("preview.labels.subtotal"),
    discount: t("preview.labels.discount"),
    serviceCharge: t("preview.labels.serviceCharge"),
    tax: t("preview.labels.tax"),
    total: t("preview.labels.total"),
    payment: t("preview.labels.payment"),
    authCode: t("preview.labels.authCode"),
    txnRef: t("preview.labels.txnRef"),
    changeDue: t("preview.labels.changeDue"),
    taxNumber: t("preview.labels.taxNumber"),
    trackingQr: t("preview.labels.trackingQr"),
    ratingQr: t("preview.labels.ratingQr"),
    einvoiceQr: t("preview.labels.einvoiceQr"),
    printedBy: t("preview.labels.printedBy"),
    printedAt: t("preview.labels.printedAt"),
    orderNote: t("preview.labels.orderNote"),
    page: t("preview.labels.page"),
    cut: t("preview.labels.cut"),
    copies: t("paper.copiesCount", { count: layout.copies }),
    ariaLabel: t("preview.aria"),
  };

  return (
    <div className="space-y-3">
      <div data-print-sample className="rounded-card bg-surface-muted px-3 py-5">
        <PrintPreview layout={layout} sample={sample} labels={labels} context={{ einvoice }} dir={i18n.dir()} />
      </div>
      <p className="text-center type-caption text-fg-muted">
        {t(`paper.sizes.${layout.paper}.title`)} · {t("preview.sampleNote")}
      </p>
      <p className="text-center type-caption text-fg-muted">{t(identity ? "preview.identity.fromMenu" : "preview.identity.defaults")}</p>
    </div>
  );
}
