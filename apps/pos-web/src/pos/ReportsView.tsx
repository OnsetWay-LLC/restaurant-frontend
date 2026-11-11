import {
  useRef,
  useState,
} from "react";

import {
  FileBarChart,
  Printer,
} from "lucide-react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  InfoBanner,
  SegmentedControl,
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
  formatMoney,
} from "./money";

import {
  useSync,
} from "./offline/sync-store";

import {
  getXReport,
  getZReport,
  getZReportHtml,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

import {
  errorMessage,
  showError,
} from "./pos-errors";

import type {
  ShiftReport,
} from "./pos-types";

import {
  withDevicePaper,
} from "./print";

import {
  lastClosedShift,
} from "./shift-memory";

import {
  SheetFrame,
} from "./SheetFrame";

/*
 * ==========================================
 * X / Z REPORTS (§2.5, addendum §8)
 * ==========================================
 *
 * X: the open shift, informal. Z: the closed
 * shift, official; its print page is HTML
 * fetched with the token and shown in a frame
 * to print.
 */
export function ReportsView() {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const sync = useSync();
  const closedId = lastClosedShift();
  const [kind, setKind] = useState<"x" | "z">(pos.shift ? "x" : "z");
  const shiftId = kind === "x" ? (pos.shift?.id ?? null) : closedId;
  const report = useQuery({
    queryKey: ["pos", "report", kind, shiftId],
    queryFn: () => (kind === "x" ? getXReport(shiftId!) : getZReport(shiftId!)),
    enabled: Boolean(shiftId) && sync.online,
  });
  const [html, setHtml] = useState<string | null>(null);
  const [loadingPrint, setLoadingPrint] = useState(false);

  const openPrint = async () => {
    if (!closedId) return;

    setLoadingPrint(true);

    try {
      setHtml(await getZReportHtml(closedId));
    } catch (error) {
      showError(error);
    } finally {
      setLoadingPrint(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="me-auto type-page-title text-fg">{t("reports.title")}</h1>
        <SegmentedControl aria-label={t("reports.title")}
          dir={i18n.dir()}
          value={kind}
          onValueChange={(value) => setKind(value as "x" | "z")}
          options={[
            { value: "x", label: t("reports.x"), disabled: !pos.shift },
            { value: "z", label: t("reports.z"), disabled: !closedId },
          ]}
        />
        {kind === "z" && closedId && (
          <Button variant="outline" className="rounded-xl" disabled={!sync.online} isLoading={loadingPrint} onClick={() => void openPrint()}>
            <Printer aria-hidden="true" className="size-4" />
            {t("reports.printZ")}
          </Button>
        )}
      </div>

      {!sync.online && <InfoBanner tone="warning" title={t("offline.reportsBlocked")} />}

      {!shiftId ? (
        <div className="rounded-2xl border border-border bg-surface py-10">
          <EmptyState icon={<FileBarChart aria-hidden="true" className="size-6" />} title={t("reports.none")} description={t("reports.noneHint")} />
        </div>
      ) : report.isLoading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : report.isError ? (
        <InfoBanner tone="danger" title={errorMessage(report.error)} />
      ) : report.data ? (
        <ReportBody report={report.data} />
      ) : null}

      {html && <ZPrint html={html} onClose={() => setHtml(null)} />}
    </div>
  );
}

function ReportBody({ report }: { report: ShiftReport }) {
  const { t } = useTranslation("pos/pos");
  const language = i18n.language;
  const sales = report.payload?.sales;
  const money = (value: string | null | undefined) => formatMoney(value ?? null, "JOD", language);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="type-section-title text-fg">{report.title}</h2>
        {report.sequence_no !== undefined && <span className="type-body-sm text-fg-secondary">{t("reports.sequence", { no: report.sequence_no })}</span>}
        <bdi className="ms-auto type-caption text-fg-secondary">{new Date(report.generated_at).toLocaleString(language)}</bdi>
      </div>

      {sales && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile icon={<FileBarChart className="size-5" />} label={t("reports.sales")} value={money(sales.grand_total)} valueDir="ltr" tone="success" />
            <StatTile icon={<FileBarChart className="size-5" />} label={t("reports.orders")} value={String(sales.orders_count)} />
            <StatTile icon={<FileBarChart className="size-5" />} label={t("reports.discounts")} value={money(sales.discounts_total)} valueDir="ltr" />
            <StatTile icon={<FileBarChart className="size-5" />} label={t("reports.tax")} value={money(sales.tax_total)} valueDir="ltr" />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("reports.method")}</TableHead>
                  <TableHead>{t("reports.count")}</TableHead>
                  <TableHead>{t("reports.amount")}</TableHead>
                  <TableHead>{t("reports.tips")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.by_payment_method.map((row) => (
                  <TableRow key={row.method}>
                    <TableCell>{t(`method.${row.method}`, { defaultValue: t("reports.otherMethod") })}</TableCell>
                    <TableCell>{row.count}</TableCell>
                    <TableCell dir="ltr">{money(row.amount)}</TableCell>
                    <TableCell dir="ltr">{money(row.tips)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {sales.refunds_by_method.length > 0 && (
            <div className="space-y-2">
              <h3 className="type-label text-fg">{t("reports.refunds")}</h3>
              <ul className="space-y-1">
                {sales.refunds_by_method.map((row) => (
                  <li key={row.method} className="flex justify-between type-body-sm text-fg">
                    <span>
                      {t(`method.${row.method}`, { defaultValue: t("reports.otherMethod") })} × {row.count}
                    </span>
                    <span dir="ltr">{money(row.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="type-body-sm text-fg-secondary">{t("reports.voids", { amount: money(sales.voids_total) })}</p>
        </>
      )}

      {(report.payload?.cash_sessions ?? []).map((session) => (
        <div key={session.cash_session_id} className="grid gap-2 rounded-2xl bg-surface-muted p-4 type-body-sm sm:grid-cols-3">
          <span>{t("reports.float", { amount: money(session.opening_float) })}</span>
          <span>{t("reports.cashIn", { amount: money(session.cash_in_total) })}</span>
          <span>{t("reports.cashOut", { amount: money(session.cash_out_total) })}</span>
          <span>{t("reports.expected", { amount: money(session.expected_amount) })}</span>
          <span>{t("reports.counted", { amount: money(session.counted_amount) })}</span>
          <span>{t("reports.variance", { amount: money(session.variance_amount) })}</span>
        </div>
      ))}
    </div>
  );
}

function ZPrint({ html, onClose }: { html: string; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const frame = useRef<HTMLIFrameElement>(null);

  return (
    <SheetFrame
      title={t("reports.printZ")}
      onClose={onClose}
      size="lg"
      footer={
        <Button onClick={() => frame.current?.contentWindow?.print()}>
          <Printer aria-hidden="true" className="size-4" />
          {t("reports.print")}
        </Button>
      }
    >
      <iframe ref={frame} title={t("reports.printZ")} srcDoc={withDevicePaper(html)} sandbox="allow-modals allow-same-origin" className="h-[70vh] w-full rounded-xl border border-border bg-white" />
    </SheetFrame>
  );
}
