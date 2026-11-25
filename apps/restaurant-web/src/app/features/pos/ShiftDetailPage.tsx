import {
  useRef,
} from "react";

import {
  formatDay,
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  Banknote,
  Percent,
  Printer,
  ReceiptText,
  ShoppingBag,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Skeleton,
  StatTile,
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
  POS,
  useShift,
  useShiftReport,
  useStaff,
  useZPrint,
} from "./pos-common";

import {
  VARIANCE_TONE,
} from "./pos-logic";

import type {
  ShiftReport,
} from "./pos-types";

import {
  Fact,
} from "./pos-ui";

import {
  useReportPaper,
  withReportPaper,
} from "../../lib/report-paper";

import {
  withReportFooter,
} from "../../lib/report-footer";

import {
  useReportTimeZone,
} from "../../lib/use-report-time-zone";

const SESSION_TONE = { open: "success", closed: "neutral", variance_flagged: "danger", reconciled: "info" } as const;

function ReportView({
  report,
}: {
  report: ShiftReport;
}) {
  const { t } = useTranslation("restaurant/pos");
  const { format } = useMoney();
  const staff = useStaff();
  const sales = report.payload?.sales ?? report.sales;
  const sessions = report.payload?.cash_sessions ?? report.cash_sessions ?? [];

  return (
    <div className="space-y-4">
      {report.report_type === "z" && report.sequence_no !== undefined && <p className="type-body-sm font-semibold text-fg">{t("shifts.zNo", { no: report.sequence_no })}</p>}
      {report.report_type === "x" && <p className="type-caption text-fg-secondary">{t("shifts.xHint")}</p>}
      {sales && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile icon={<ReceiptText aria-hidden="true" className="size-5" />} label={t("shifts.grandTotal")} value={format(sales.grand_total)} tone="success" />
            <StatTile icon={<ShoppingBag aria-hidden="true" className="size-5" />} label={t("shifts.orders")} value={sales.orders_count ?? 0} />
            <StatTile icon={<Percent aria-hidden="true" className="size-5" />} label={t("shifts.discounts")} value={format(sales.discounts_total)} />
            <StatTile icon={<Banknote aria-hidden="true" className="size-5" />} label={t("shifts.tax")} value={format(sales.tax_total)} />
          </div>
          <Card title={t("shifts.breakdown")}>
            <dl className="grid gap-4 sm:grid-cols-3">
              <Fact label={t("shifts.voids")} value={format(sales.voids_total)} />
              {sales.orders_opened_this_shift !== undefined && <Fact label={t("shifts.openedThisShift")} value={sales.orders_opened_this_shift} />}
              {sales.collected_this_shift !== undefined && <Fact label={t("shifts.collectedThisShift")} value={format(sales.collected_this_shift)} />}
              {sales.carried_over_orders && <Fact label={t("shifts.carriedOver")} value={t("shifts.carriedOverValue", { count: sales.carried_over_orders.count, amount: format(sales.carried_over_orders.total) })} />}
              {sales.collected_from_previous_shifts !== undefined && <Fact label={t("shifts.fromPrevious")} value={format(sales.collected_from_previous_shifts)} />}
            </dl>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={t("shifts.byMethod")}>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("invoices.method")}</TableHead>
                      <TableHead>{t("cheques.count")}</TableHead>
                      <TableHead>{t("invoices.amount")}</TableHead>
                      <TableHead>{t("invoices.tips")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(sales.by_payment_method ?? []).map((row) => (
                      <TableRow key={row.method}>
                        <TableCell>{t(`methods.${row.method}`)}</TableCell>
                        <TableCell className="tabular-nums">{row.count}</TableCell>
                        <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
                        <TableCell className="tabular-nums">{format(row.tips)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
            <Card title={t("shifts.refundsByMethod")}>
              {(sales.refunds_by_method ?? []).length === 0 ? (
                <p className="type-body-sm text-fg-secondary">{t("shifts.noRefunds")}</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("invoices.method")}</TableHead>
                        <TableHead>{t("cheques.count")}</TableHead>
                        <TableHead>{t("invoices.amount")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(sales.refunds_by_method ?? []).map((row) => (
                        <TableRow key={row.method}>
                          <TableCell>{t(`methods.${row.method}`)}</TableCell>
                          <TableCell className="tabular-nums">{row.count}</TableCell>
                          <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
      <Card title={t("shifts.drawers")}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("sessions.cashier")}</TableHead>
                <TableHead>{t("sessions.float")}</TableHead>
                <TableHead>{t("sessions.cashIn")}</TableHead>
                <TableHead>{t("sessions.cashOut")}</TableHead>
                <TableHead>{t("sessions.expected")}</TableHead>
                <TableHead>{t("sessions.counted")}</TableHead>
                <TableHead>{t("sessions.variance")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((row) => (
                <TableRow key={row.cash_session_id}>
                  <TableCell><bdi>{staff.nameOf(row.cashier_user_id)}</bdi></TableCell>
                  <TableCell className="tabular-nums">{format(row.opening_float)}</TableCell>
                  <TableCell className="tabular-nums">{format(row.cash_in_total)}</TableCell>
                  <TableCell className="tabular-nums">{format(row.cash_out_total)}</TableCell>
                  <TableCell className="tabular-nums">{format(row.expected_amount)}</TableCell>
                  <TableCell className="tabular-nums">{format(row.counted_amount)}</TableCell>
                  <TableCell>
                    {row.variance_status ? <Badge variant={VARIANCE_TONE[row.variance_status]}>{format(row.variance_amount, { signed: true })}</Badge> : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}

function ReportTab({
  shiftId,
  kind,
}: {
  shiftId: string;
  kind: "x" | "z";
}) {
  const query = useShiftReport(shiftId, kind);

  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;

  return query.data ? <ReportView report={query.data} /> : null;
}

/*
 * The server's own Z print page (HTML, RTL),
 * fetched with the token and shown in a frame.
 */
function ZPrintTab({
  shiftId,
}: {
  shiftId: string;
}) {
  const { t } = useTranslation("restaurant/pos");
  const frame = useRef<HTMLIFrameElement>(null);
  const query = useZPrint(shiftId, true);
  const paper = useReportPaper();
  // The server's page normally ends with the report footer already; added only when it doesn't.
  const zone = useReportTimeZone();

  if (query.isPending) return <Skeleton className="h-96 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button
          onClick={() => {
            frame.current?.contentWindow?.focus();
            frame.current?.contentWindow?.print();
          }}
        >
          <Printer aria-hidden="true" className="size-4" />
          {t("shifts.printZ")}
        </Button>
      </div>
      <iframe ref={frame} title={t("shifts.zPrint")} sandbox="allow-same-origin allow-modals" srcDoc={withReportPaper(withReportFooter(query.data ?? "", { lang: i18n.resolvedLanguage ?? "en", timeZone: zone }), paper)} className="h-[70vh] w-full rounded-card border border-border bg-white" />
    </div>
  );
}

/*
 * ==========================================
 * SHIFT — /pos/shifts/:id (POS §2.3, §2.5)
 * ==========================================
 */
export function ShiftDetailPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const staff = useStaff();
  const canReport = useCan(POS.reportView);
  const canSessions = useCan(POS.sessionView);
  const query = useShift(id);
  const shift = query.data;
  const closed = shift?.status === "closed";

  return (
    <DetailPageTemplate
      status={query.isPending ? "loading" : query.isError ? ((query.error as { response?: { status?: number } })?.response?.status === 404 ? "notFound" : "error") : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      back={{ to: "/pos/shifts", label: t("shifts.back") }}
      tabsLabel={t("shifts.tabs")}
      header={{
        title: shift ? <bdi>{shift.terminal_name || t("shifts.untitled")}</bdi> : "",
        subtitle: shift ? formatDay(shift.business_date, language) : undefined,
        status: shift ? <Badge variant={closed ? "neutral" : "success"}>{t(`shifts.statuses.${shift.status}`)}</Badge> : undefined,
      }}
      notices={
        shift && (
          <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-4">
            <Fact label={t("shifts.openedBy")} value={<bdi>{staff.nameOf(shift.opened_by)}</bdi>} />
            <Fact label={t("shifts.openedAt")} value={formatDateTime(shift.opened_at, language)} />
            <Fact label={t("shifts.closedBy")} value={<bdi>{staff.nameOf(shift.closed_by)}</bdi>} />
            <Fact label={t("shifts.closedAt")} value={shift.closed_at ? formatDateTime(shift.closed_at, language) : "—"} />
          </dl>
        )
      }
      tabs={[
        {
          value: "drawers",
          label: t("shifts.drawers"),
          count: shift?.cash_sessions.length,
          content: shift && (
            <div className="overflow-x-auto rounded-card border border-border bg-surface">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("sessions.cashier")}</TableHead>
                    <TableHead>{t("sessions.float")}</TableHead>
                    <TableHead>{t("sessions.openedAt")}</TableHead>
                    <TableHead>{t("common.status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shift.cash_sessions.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        {canSessions ? (
                          <Link to={`/pos/cash-sessions/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline">
                            <bdi>{staff.nameOf(row.cashier_user_id)}</bdi>
                          </Link>
                        ) : (
                          <bdi>{staff.nameOf(row.cashier_user_id)}</bdi>
                        )}
                      </TableCell>
                      <TableCell className="tabular-nums">{format(row.opening_float)}</TableCell>
                      <TableCell>{formatDateTime(row.opened_at, language)}</TableCell>
                      <TableCell><Badge variant={SESSION_TONE[row.status] ?? "neutral"}>{t(`sessions.statuses.${row.status}`)}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ),
        },
        {
          value: "report",
          label: closed ? t("shifts.zReport") : t("shifts.xReport"),
          hidden: !canReport,
          content: shift && <ReportTab shiftId={shift.id} kind={closed ? "z" : "x"} />,
        },
        {
          value: "print",
          label: t("shifts.zPrint"),
          hidden: !canReport || !closed,
          content: shift && <ZPrintTab shiftId={shift.id} />,
        },
      ]}
    />
  );
}
