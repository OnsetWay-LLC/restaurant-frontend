import {
  formatDay,
} from "@onsetway/app-kit";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  useInvoice,
  useRefund,
  useStaff,
} from "./pos-common";

import {
  lineName,
} from "./pos-logic";

import {
  Fact,
} from "./pos-ui";

import {
  RefundEffectsCard,
} from "./RefundEffectsCard";

/*
 * ==========================================
 * REFUND — /pos/refunds/:id (POS §7)
 * ==========================================
 *
 * Line names come from the invoice's snapshot
 * (a refund line only points at the order line).
 */
export function RefundDetailPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const staff = useStaff();
  const query = useRefund(id);
  const refund = query.data;
  const invoice = useInvoice(refund?.invoice_id);
  const nameOf = (lineId: string) => {
    const line = invoice.data?.snapshot?.lines?.find((row) => row.id === lineId);

    return line ? lineName(line, language) : "…";
  };

  return (
    <DetailPageTemplate
      status={query.isPending ? "loading" : query.isError ? ((query.error as { response?: { status?: number } })?.response?.status === 404 ? "notFound" : "error") : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      back={{ to: "/pos/refunds", label: t("refunds.back") }}
      tabsLabel={t("refunds.tabs")}
      header={{
        title: refund ? <bdi dir="ltr">{refund.refund_no}</bdi> : "",
        subtitle: refund ? formatDateTime(refund.created_at, language) : undefined,
        status: refund ? <Badge variant="success">{t("refunds.completed")}</Badge> : undefined,
      }}
      tabs={[
        {
          value: "summary",
          label: t("refunds.summary"),
          content: refund && (
            <div className="space-y-4">
              <Card title={t("refunds.summary")}>
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Fact label={t("invoices.amount")} value={<span className="font-bold">{format(refund.amount)}</span>} />
                  <Fact label={t("refunds.net")} value={format(refund.net_amount)} />
                  <Fact label={t("invoices.tax")} value={format(refund.tax_amount)} />
                  <Fact label={t("invoices.service")} value={format(refund.service_charge_amount)} />
                  <Fact label={t("invoices.method")} value={t(`methods.${refund.method}`)} />
                  <Fact label={t("common.businessDate")} value={formatDay(refund.business_date, language)} />
                  <Fact label={t("common.reason")} value={<bdi>{refund.reason || "—"}</bdi>} />
                  <Fact label={t("refunds.reference")} value={refund.reference ? <bdi dir="ltr">{refund.reference}</bdi> : "—"} />
                  <Fact label={t("refunds.by")} value={<bdi>{staff.nameOf(refund.created_by)}</bdi>} />
                  <Fact label={t("refunds.approvedBy")} value={<bdi>{staff.nameOf(refund.approved_by)}</bdi>} />
                  <Fact
                    label={t("refunds.invoice")}
                    value={
                      invoice.data ? (
                        <Link to={`/pos/invoices/${refund.invoice_id}`} className="underline-offset-4 hover:underline">
                          <bdi dir="ltr">{invoice.data.invoice_no}</bdi>
                        </Link>
                      ) : "—"
                    }
                  />
                </dl>
              </Card>
              {(refund.lines ?? []).length > 0 ? (
                <div className="overflow-x-auto rounded-card border border-border bg-surface">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("invoices.item")}</TableHead>
                        <TableHead>{t("invoices.qty")}</TableHead>
                        <TableHead>{t("refunds.net")}</TableHead>
                        <TableHead>{t("invoices.tax")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(refund.lines ?? []).map((line) => (
                        <TableRow key={line.order_line_id}>
                          <TableCell><bdi>{nameOf(line.order_line_id)}</bdi></TableCell>
                          <TableCell className="tabular-nums">{Number(line.quantity)}</TableCell>
                          <TableCell className="tabular-nums">{format(line.net_amount)}</TableCell>
                          <TableCell className="tabular-nums">{format(line.tax_amount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="type-body-sm text-fg-secondary">{t("refunds.byAmount")}</p>
              )}
              <RefundEffectsCard refundId={refund.id} />
            </div>
          ),
        },
      ]}
    />
  );
}
