import {
  formatDay,
} from "@onsetway/app-kit";

import {
  Copy,
  Printer,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  qrPath,
} from "@onsetway/menu-renderer";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  useReportTimeZone,
} from "../../lib/use-report-time-zone";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  useRestaurantProfile,
} from "../organization/restaurant/restaurant.queries";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  POS,
  useInvoice,
  useOrderRefunds,
  useReprint,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  receiptHtml,
  receiptLines,
} from "./pos-logic";

import {
  printHtml,
} from "./pos-print";

import type {
  Invoice,
} from "./pos-types";

import {
  Fact,
} from "./pos-ui";

import {
  SaleEinvoiceCard,
} from "../tax/einvoicing/SaleEinvoiceCard";

import {
  useSaleQr,
} from "../tax/einvoicing/ein.api";

import {
  effectiveEinvoice,
  printableQr,
  qrSvg,
  saleEinvoiceOf,
} from "../tax/einvoicing/sale-einvoice";

/*
 * ==========================================
 * INVOICE — /pos/invoices/:id (POS §6.2)
 * ==========================================
 *
 * Printed from the invoice's snapshot; a reprint
 * is counted by the server and stamped "copy n".
 */
export function InvoiceDetailPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const showError = usePosErrorToast();
  const canReprint = useCan(POS.invoiceReprint);
  const query = useInvoice(id);
  const refunds = useOrderRefunds(query.data?.order_id);
  const reprint = useReprint();
  const restaurant = useRestaurantProfile();
  const invoice = query.data;
  const reportZone = useReportTimeZone(invoice?.branch_id);
  const lines = invoice ? receiptLines(invoice, language) : [];
  const payments = invoice?.snapshot?.payments ?? [];
  const saleQr = useSaleQr("pos_invoice", invoice?.id);

  /*
   * EIN §7: the QR printed under the receipt
   * (placeholder → a visible "not valid" line).
   */
  const receiptQr = (doc: Invoice) => {
    const qr = printableQr(effectiveEinvoice(saleEinvoiceOf(doc.einvoice), saleQr.data));

    return qr ? { svg: qrSvg(qrPath(qr.payload), 32), note: qr.placeholder ? t("invoices.einvoicePending") : null } : null;
  };

  const print = (doc: Invoice, stamp?: string) =>
    printHtml(
      receiptHtml({
        dir: i18n.dir(),
        lang: language,
        title: t("invoices.receiptTitle"),
        restaurant: restaurant.data?.name ?? "",
        number: doc.invoice_no,
        date: formatDateTime(doc.issued_at, language),
        stamp,
        lines: receiptLines(doc, language),
        rows: [
          [t("invoices.subtotal"), format(doc.subtotal)],
          ...(Number(doc.discount_total) ? [[t("invoices.discount"), format(doc.discount_total)] as [string, string]] : []),
          ...(Number(doc.service_charge) ? [[t("invoices.service"), format(doc.service_charge)] as [string, string]] : []),
          [t("invoices.tax"), format(doc.sales_tax)],
          [t("invoices.total"), format(doc.grand_total)],
          ...(Number(doc.tip_total) ? [[t("invoices.tips"), format(doc.tip_total)] as [string, string]] : []),
        ],
        payments: (doc.snapshot?.payments ?? []).map((row) => [t(`methods.${row.method}`), format(row.amount)] as [string, string]),
        money: (value) => format(value),
        qr: receiptQr(doc),
      }),
      { lang: language, timeZone: reportZone },
    );

  return (
    <DetailPageTemplate
      status={query.isPending ? "loading" : query.isError ? ((query.error as { response?: { status?: number } })?.response?.status === 404 ? "notFound" : "error") : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      back={{ to: "/pos/invoices", label: t("invoices.back") }}
      tabsLabel={t("invoices.tabs")}
      header={{
        title: invoice ? <bdi dir="ltr">{invoice.invoice_no}</bdi> : "",
        subtitle: invoice ? formatDateTime(invoice.issued_at, language) : undefined,
        status: invoice ? <Badge variant={invoice.status === "issued" ? "success" : "warning"}>{t(`invoices.statuses.${invoice.status}`)}</Badge> : undefined,
        actions: invoice ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => print(invoice)}>
              <Printer aria-hidden="true" className="size-4" />
              {t("invoices.print")}
            </Button>
            {canReprint && (
              <Button
                variant="outline"
                disabled={reprint.isPending}
                onClick={() => {
                  void reprint
                    .mutateAsync(invoice.id)
                    .then((result) => {
                      toast.success(t("invoices.reprinted", { n: result.copy_no }));
                      print(result.invoice ?? invoice, t("invoices.copyStamp", { n: result.copy_no }));
                    })
                    .catch(showError);
                }}
              >
                <Copy aria-hidden="true" className="size-4" />
                {t("invoices.reprint")}
              </Button>
            )}
          </div>
        ) : undefined,
      }}
      tabs={[
        {
          value: "lines",
          label: t("invoices.linesTab"),
          content: invoice && (
            <div className="space-y-4">
              <Card title={t("invoices.summary")}>
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Fact label={t("common.businessDate")} value={formatDay(invoice.business_date, language)} />
                  <Fact label={t("invoices.order")} value={invoice.snapshot?.order?.daily_no ? t("invoices.orderNo", { no: invoice.snapshot.order.daily_no }) : "—"} />
                  <Fact label={t("invoices.orderType")} value={invoice.snapshot?.order?.order_type ? t(`orderTypes.${invoice.snapshot.order.order_type}`) : "—"} />
                </dl>
              </Card>
              <div className="overflow-x-auto rounded-card border border-border bg-surface">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("invoices.item")}</TableHead>
                      <TableHead>{t("invoices.qty")}</TableHead>
                      <TableHead>{t("invoices.lineTotal")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map((line) => (
                      <TableRow key={line.id}>
                        <TableCell>
                          <bdi className="font-medium text-fg">{line.name}</bdi>
                          {line.extras.length > 0 && <p className="type-caption text-fg-secondary">{line.extras.join("، ")}</p>}
                        </TableCell>
                        <TableCell className="tabular-nums">{line.quantity}</TableCell>
                        <TableCell className="tabular-nums">{format(line.total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Card title={t("invoices.totals")}>
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Fact label={t("invoices.subtotal")} value={format(invoice.subtotal)} />
                  <Fact label={t("invoices.discount")} value={format(invoice.discount_total)} />
                  <Fact label={t("invoices.service")} value={format(invoice.service_charge)} />
                  <Fact label={t("invoices.tax")} value={format(invoice.sales_tax)} />
                  <Fact label={t("invoices.total")} value={<span className="font-bold">{format(invoice.grand_total)}</span>} />
                  <Fact label={t("invoices.tips")} value={format(invoice.tip_total)} />
                </dl>
              </Card>
              <SaleEinvoiceCard sourceType="pos_invoice" sourceId={invoice.id} field={saleEinvoiceOf(invoice.einvoice)} />
            </div>
          ),
        },
        {
          value: "payments",
          label: t("invoices.paymentsTab"),
          count: payments.length,
          content: (
            <div className="overflow-x-auto rounded-card border border-border bg-surface">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("invoices.method")}</TableHead>
                    <TableHead>{t("invoices.amount")}</TableHead>
                    <TableHead>{t("invoices.tips")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{t(`methods.${row.method}`)}</TableCell>
                      <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
                      <TableCell className="tabular-nums">{format(row.tip_amount ?? "0")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ),
        },
        {
          value: "refunds",
          label: t("invoices.refundsTab"),
          count: refunds.data?.items.length,
          content: (
            <div className="space-y-3">
              <p className="type-body-sm text-fg-secondary">{t("invoices.refundedTotal", { amount: format(refunds.data?.refunded_total ?? "0") })}</p>
              {(refunds.data?.items ?? []).length === 0 ? (
                <p className="type-body-sm text-fg-secondary">{t("invoices.noRefunds")}</p>
              ) : (
                <div className="overflow-x-auto rounded-card border border-border bg-surface">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("refunds.number")}</TableHead>
                        <TableHead>{t("refunds.when")}</TableHead>
                        <TableHead>{t("invoices.method")}</TableHead>
                        <TableHead>{t("invoices.amount")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(refunds.data?.items ?? []).map((row) => (
                        <TableRow key={row.id}>
                          <TableCell>
                            <Link to={`/pos/refunds/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline">
                              <bdi dir="ltr">{row.refund_no}</bdi>
                            </Link>
                          </TableCell>
                          <TableCell>{formatDateTime(row.created_at, language)}</TableCell>
                          <TableCell>{t(`methods.${row.method}`)}</TableCell>
                          <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          ),
        },
      ]}
    />
  );
}
