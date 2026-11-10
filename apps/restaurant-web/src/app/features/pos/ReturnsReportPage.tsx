import {
  useState,
} from "react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  AlertTriangle,
  Banknote,
  PackageCheck,
  Trash2,
  Undo2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  PageHeader,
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
  Section as Card,
} from "../menu/menu-ui";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  BranchSelect,
  DayInput,
} from "./pos-ui";

import {
  useReturnsReport,
} from "./returns-common";

/*
 * ==========================================
 * RETURNS REPORT — /pos/returns (N4 RET §1.5)
 * ==========================================
 *
 * How much went back, by which method and for
 * which reason; what returned to stock or was
 * thrown away; drawers that ran short; the
 * most returned items.
 */
export function ReturnsReportPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const [branchId, setBranchId] = usePageBranch();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const query = useReturnsReport({ branch_id: branchId, from: from || undefined, to: to || undefined });
  const report = query.data;

  const groupTable = (title: string, rows: { key: string; count: number; amount: string }[], label: (key: string) => string) =>
    rows.length > 0 && (
      <Card title={title}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{title}</TableHead>
                <TableHead>{t("returns.report.count")}</TableHead>
                <TableHead>{t("returns.report.amount")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.key}>
                  <TableCell>{label(row.key)}</TableCell>
                  <TableCell className="tabular-nums">{row.count.toLocaleString(language)}</TableCell>
                  <TableCell className="tabular-nums font-semibold">{format(row.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    );

  return (
    <section className="space-y-5">
      <PageHeader title={t("returns.report.title")} description={t("returns.report.description")} />
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <BranchSelect value={branchId} onChange={setBranchId} />
        <DayInput id="ret-from" label={t("common.from")} value={from} onChange={setFrom} />
        <DayInput id="ret-to" label={t("common.to")} value={to} onChange={setTo} />
      </div>

      {query.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !report || report.totals.refunds === 0 ? (
        <div className="rounded-card border border-border bg-surface py-8">
          <EmptyState icon={<Undo2 aria-hidden="true" className="size-6" />} title={t("returns.report.empty")} description={t("returns.report.emptyHint")} />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <StatTile icon={<Undo2 aria-hidden="true" className="size-5" />} label={t("returns.report.refunds")} value={`${report.totals.refunds.toLocaleString(language)} · ${format(report.totals.amount)}`} />
            <StatTile icon={<Banknote aria-hidden="true" className="size-5" />} label={t("returns.report.cashOut")} value={format(report.totals.cashOut)} />
            <StatTile icon={<PackageCheck aria-hidden="true" className="size-5" />} label={t("returns.report.restocked")} value={format(report.totals.restockedCost)} tone="success" />
            <StatTile icon={<Trash2 aria-hidden="true" className="size-5" />} label={t("returns.report.waste")} value={format(report.totals.wasteCost)} tone={Number(report.totals.wasteCost) > 0 ? "warning" : "neutral"} />
            <StatTile icon={<AlertTriangle aria-hidden="true" className="size-5" />} label={t("returns.report.shortfalls")} value={report.totals.shortfalls.toLocaleString(language)} tone={report.totals.shortfalls > 0 ? "danger" : "neutral"} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {groupTable(t("returns.report.byMethod"), report.byMethod, (key) => t(`returns.methods.${key}`, { defaultValue: t(`methods.${key}`, { defaultValue: t("returns.methods.other") }) }))}
            {groupTable(t("returns.report.byReason"), report.byReason, (key) => t(`returns.reasons.${key}`, { defaultValue: t("returns.reasons.other") }))}
            {groupTable(t("returns.report.byDisposition"), report.byDisposition, (key) => t(`returns.dispositions.${key}`, { defaultValue: key }))}
            {report.stockStatus.length > 0 && (
              <Card title={t("returns.report.stockStatus")}>
                <ul className="space-y-2">
                  {report.stockStatus.map((row) => (
                    <li key={row.key} className="flex items-center justify-between type-body-sm">
                      <span>{t(`returns.stockStatus.${row.key}`, { defaultValue: row.key })}</span>
                      <span className="tabular-nums font-semibold">{row.count.toLocaleString(language)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>

          {report.topItems.length > 0 && (
            <Card title={t("returns.report.topItems")}>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("invoices.item")}</TableHead>
                      <TableHead>{t("invoices.qty")}</TableHead>
                      <TableHead>{t("returns.report.amount")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.topItems.map((row) => (
                      <TableRow key={row.key}>
                        <TableCell><bdi className="font-semibold text-fg">{row.name || "—"}</bdi></TableCell>
                        <TableCell className="tabular-nums">{Number(row.quantity).toLocaleString(language)}</TableCell>
                        <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}
        </>
      )}
    </section>
  );
}
