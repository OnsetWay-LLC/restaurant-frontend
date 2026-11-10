import {
  useState,
} from "react";

import {
  Download,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDay,
  todayDay,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  InfoBanner,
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
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  useStaff,
} from "../pos/pos-common";

import {
  BNK,
  exportReport,
  useBankAccountNames,
  useReport,
  useReportAction,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  REPORT_TONE,
  isZero,
  reportActions,
  reportFileName,
  reportGroups,
  reportItems,
} from "./banking.logic";

import {
  Fact,
  ReasonSheet,
  ToneBadge,
} from "./banking-ui";

/*
 * ==========================================
 * RECONCILIATION REPORT — /banking/reconciliation/:id
 * (W1 §7 / FR-ACC-020)
 * ==========================================
 *
 * Balances on both sides, what explains the
 * gap, CSV export. Approve locks the range;
 * reopen (latest first) unlocks it.
 */
export function ReconciliationReportDetailPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const showError = useBankingErrorToast();
  const staff = useStaff();
  const banks = useBankAccountNames();
  const canExport = useCan(BNK.reportExport);
  const canApprove = useCan(BNK.reportApprove);
  const canReopen = useCan(BNK.reportReopen);
  const run = useReportAction();
  const query = useReport(id);
  const [approving, setApproving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [exporting, setExporting] = useState(false);
  const report = query.data;
  const { items, warnings } = reportItems(report);
  const groups = reportGroups(items);
  const actions = report ? reportActions(report, todayDay(), { approve: canApprove, reopen: canReopen }) : [];
  const approve = actions.find((row) => row.action === "approve");
  const notFound = query.isError && toApiError(query.error).status === 404;

  const download = async () => {
    if (!report) return;

    setExporting(true);

    try {
      await exportReport(report.id, reportFileName(banks.nameOf(report.bank_account_id), report.period_start, report.period_end));
    } catch (failure) {
      showError(failure);
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/banking/reconciliation", label: t("reports.back") }}
        tabsLabel={t("reports.title")}
        header={{
          title: report ? t("common.range", { from: formatDay(report.period_start, language), to: formatDay(report.period_end, language) }) : "",
          subtitle: report ? <bdi>{banks.nameOf(report.bank_account_id)}</bdi> : undefined,
          status: report ? <ToneBadge tone={REPORT_TONE[report.status]}>{t(`reports.statuses.${report.status}`, { defaultValue: "—" })}</ToneBadge> : undefined,
          actions: report ? (
            <div className="flex flex-wrap gap-2">
              {canExport && (
                <Button variant="outline" disabled={exporting} onClick={() => void download()}>
                  <Download aria-hidden="true" className="size-4" />
                  {t("reports.export")}
                </Button>
              )}
              {approve && <Button disabled={Boolean(approve.blocked)} onClick={() => setApproving(true)}>{t("reports.approve")}</Button>}
              {actions.some((row) => row.action === "reopen") && <Button variant="destructive-outline" onClick={() => setReopening(true)}>{t("reports.reopen")}</Button>}
            </div>
          ) : undefined,
        }}
        notices={
          <>
            {report?.status === "approved" && <InfoBanner tone="success" title={t("reports.lockedTitle", { day: formatDay(report.period_end, language) })} description={t("reports.lockedHint")} />}
            {approve?.blocked && <InfoBanner tone="warning" title={t(approve.blocked)} description={t(`${approve.blocked}Hint`)} />}
            {report && report.status !== "approved" && canExport && <InfoBanner tone="neutral" title={t("reports.draftExportTitle")} description={t("reports.draftExportHint")} />}
            {warnings.length > 0 && (
              <InfoBanner
                tone="warning"
                title={t("reports.warnings", { count: warnings.length })}
                description={
                  <ul className="mt-1 list-inside list-disc space-y-0.5">
                    {warnings.slice(0, 10).map((warning, index) => <li key={`${warning}-${index}`}><bdi>{warning}</bdi></li>)}
                  </ul>
                }
              />
            )}
          </>
        }
        tabs={[
          {
            value: "summary",
            label: t("reports.summary"),
            content: report && (
              <div className="space-y-4">
                <Card title={t("reports.summary")}>
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Fact label={t("reports.statementBalance")} value={<span className="tabular-nums">{format(report.statement_ending_balance)}</span>} />
                    <Fact label={t("reports.bookBalance")} value={<span className="tabular-nums">{format(report.book_ending_balance)}</span>} />
                    <Fact label={t("reports.adjustedBank")} value={<span className="font-bold tabular-nums">{format(report.adjusted_bank_balance)}</span>} />
                    <Fact label={t("reports.adjustedBook")} value={<span className="font-bold tabular-nums">{format(report.adjusted_book_balance)}</span>} />
                    <Fact label={t("reports.variance")} value={<span className={`font-bold tabular-nums ${isZero(report.variance_amount) ? "text-success" : "text-danger"}`}>{format(report.variance_amount ?? "0", { signed: true })}</span>} />
                    {report.approved_at && <Fact label={t("common.approvedBy")} value={<>{report.approved_by ? <bdi>{staff.nameOf(report.approved_by)}</bdi> : null} <span className="text-fg-secondary">{formatDateTime(report.approved_at, language)}</span></>} />}
                  </dl>
                </Card>
                {groups.length === 0 ? (
                  <Card title={t("reports.itemsTitle")}>
                    <p className="type-body-sm text-fg-secondary">{t("reports.noItems")}</p>
                  </Card>
                ) : (
                  groups.map((group) => (
                    <Card key={group.type} title={t(`reports.itemTypes.${group.type}`)} description={t(`reports.itemHints.${group.type}`)} aside={<span className="type-body-sm font-semibold tabular-nums text-fg">{format(group.total, { signed: true })}</span>}>
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("common.date")}</TableHead>
                              <TableHead>{t("common.description")}</TableHead>
                              <TableHead>{t("common.amount")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {group.rows.map((row, index) => (
                              <TableRow key={`${group.type}-${index}`}>
                                <TableCell>{formatDay(row.date ?? null, language)}</TableCell>
                                <TableCell>
                                  <bdi>{row.description || "—"}</bdi>
                                  {row.reference && <p className="type-caption text-fg-secondary"><bdi dir="ltr">{row.reference}</bdi></p>}
                                </TableCell>
                                <TableCell className="tabular-nums">{format(row.amount, { signed: true })}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            ),
          },
        ]}
      />
      {approving && report && (
        <ConfirmDialog
          open
          onOpenChange={() => setApproving(false)}
          title={t("reports.approve")}
          description={t("reports.approveHint", { day: formatDay(report.period_end, language) })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("reports.approve")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await run.mutateAsync({ id: report.id, action: "approve" });
            toast.success(t("reports.approved"));
          }}
          onConfirmError={showError}
        />
      )}
      {reopening && report && (
        <ReasonSheet
          title={t("reports.reopen")}
          description={t("reports.reopenHint")}
          label={t("common.reason")}
          submitLabel={t("reports.reopen")}
          destructive
          onSubmit={async (reason) => {
            await run.mutateAsync({ id: report.id, action: "reopen", reason });
            toast.success(t("reports.reopened"));
          }}
          onClose={() => setReopening(false)}
        />
      )}
    </>
  );
}
