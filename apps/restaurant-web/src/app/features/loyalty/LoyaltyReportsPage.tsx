import {
  useState,
} from "react";

import {
  BarChart3,
  Download,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  Input,
  PageHeader,
  Select,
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
  useBranchContext,
} from "../../branch/branch-context";

import {
  EmptyLine,
  TableScroll,
} from "../crm/crm-ui";

import {
  downloadReport,
  useLoyaltyReport,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  REPORTS,
  reportParams,
  reportTable,
  reportUsesDates,
  reportUsesWindow,
  type ReportKey,
} from "./loyalty-logic";

const LIMIT = 500;

function monthStart(): string {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

function today(): string {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/*
 * One cell: numbers grouped, ISO dates as
 * dates, flags as yes/no.
 */
function useCellText() {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";

  return (value: unknown) => {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value === "boolean") return t(value ? "common.yes" : "common.no");
    if (typeof value === "number") return value.toLocaleString(language);
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}(T|$)/.test(value)) return formatDate(value, language);
    if (typeof value === "string" && /^-?\d+\.\d+$/.test(value)) return Number(value).toLocaleString(language, { maximumFractionDigits: 3 });

    return String(value);
  };
}

/*
 * ==========================================
 * LOYALTY REPORTS — /loyalty/reports (§4)
 * ==========================================
 *
 * Eight reports on screen (JSON) or as CSV. The
 * expiring list is a list only — no reminders
 * are sent from here.
 */
export function LoyaltyReportsPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const cell = useCellText();
  const { branches } = useBranchContext();
  const [report, setReport] = useState<ReportKey>("movement");
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [branch, setBranch] = useState("");
  const [within, setWithin] = useState("30");
  const [downloading, setDownloading] = useState(false);
  const params = reportParams({ report, from, to, branch_id: branch, within_days: within, limit: LIMIT });
  const query = useLoyaltyReport(report, params);
  const table = query.data && !query.isPlaceholderData ? reportTable(query.data) : null;
  const label = (key: string) => t(`reports.cols.${key}`);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("reports.title")}
        description={t("reports.description")}
        actions={
          <Button
            variant="outline"
            disabled={downloading}
            onClick={() => {
              setDownloading(true);
              void downloadReport(report, params)
                .catch(showError)
                .finally(() => setDownloading(false));
            }}
          >
            <Download aria-hidden="true" className="size-4" />
            {downloading ? t("reports.downloading") : t("reports.csv")}
          </Button>
        }
      />

      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <FormField id="loy-report" label={t("reports.report")}>
          <Select aria-label={t("reports.report")} dir={i18n.dir()} value={report} onValueChange={(value) => setReport(value as ReportKey)} options={REPORTS.map((value) => ({ value, label: t(`reports.names.${value}`) }))} />
        </FormField>
        <FormField id="loy-report-branch" label={t("common.branch")}>
          <Select
            aria-label={t("common.branch")}
            dir={i18n.dir()}
            value={branch || "all"}
            onValueChange={(value) => setBranch(value === "all" ? "" : value)}
            options={[{ value: "all", label: t("common.allBranches") }, ...branches.map((row) => ({ value: row.id, label: row.name }))]}
          />
        </FormField>
        {reportUsesDates(report) && (
          <>
            <FormField id="loy-report-from" label={t("reports.from")}>
              <Input id="loy-report-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </FormField>
            <FormField id="loy-report-to" label={t("reports.to")}>
              <Input id="loy-report-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </FormField>
          </>
        )}
        {reportUsesWindow(report) && (
          <FormField id="loy-report-within" label={t("reports.withinDays")}>
            <Input id="loy-report-within" inputMode="numeric" dir="ltr" value={within} onChange={(event) => setWithin(event.target.value)} />
          </FormField>
        )}
      </div>

      <p className="type-caption text-fg-secondary">{t(`reports.hints.${report}`)}</p>

      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !table ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="space-y-4">
          {table.totals.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {table.totals.slice(0, 8).map(([key, value]) => (
                <StatTile key={key} icon={<BarChart3 aria-hidden="true" className="size-5" />} label={label(key)} value={cell(value)} />
              ))}
            </div>
          )}
          {table.rows.length === 0 ? (
            <EmptyLine>{t("reports.empty")}</EmptyLine>
          ) : (
            <TableScroll>
              <Table>
                <TableHeader>
                  <TableRow>
                    {table.columns.map((key) => (
                      <TableHead key={key}>{label(key)}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.rows.map((row, index) => (
                    <TableRow key={index}>
                      {table.columns.map((key) => (
                        <TableCell key={key} className={typeof row[key] === "number" ? "text-end tabular-nums" : undefined}>
                          <bdi>{cell(row[key])}</bdi>
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableScroll>
          )}
          {table.rows.length >= LIMIT && <p className="type-caption text-fg-secondary">{t("reports.capped", { count: LIMIT })}</p>}
        </div>
      )}
    </section>
  );
}
