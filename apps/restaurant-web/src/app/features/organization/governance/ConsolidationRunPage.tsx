import {
  useMemo,
  useState,
} from "react";

import {
  Download,
  FileText,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  Badge,
  Button,
  EmptyState,
  InfoBanner,
  Skeleton,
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
} from "../../../lib/money";

import {
  exportRun,
  useConsolidationRun,
  useEliminations,
  useRunStatements,
} from "./governance-api";

import {
  useOrgErrorToast,
} from "./governance-errors";

import {
  RUN_TONE,
  statementSections,
  toneOf,
} from "./governance.logic";

import {
  EliminationTable,
} from "./ConsolidationPage";

import {
  Day,
  Fact,
  TabbedPage,
  ToneBadge,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
  useLanguage,
} from "./governance-hooks";

function StatementsTab({ runId }: { runId: string }) {
  const { t } = useGt();
  const language = useLanguage();
  const { format } = useMoney();
  const query = useRunStatements(runId);
  const sections = useMemo(() => statementSections(query.data, language), [query.data, language]);

  if (query.isPending) return <Skeleton className="h-48 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!sections.length) return <EmptyState icon={<FileText aria-hidden="true" className="size-6" />} title={t("consolidation.noStatements")} />;

  return (
    <div className="space-y-4">
      <InfoBanner tone="info" title={t("consolidation.memoTitle")} description={t("consolidation.memoHint")} />
      {sections.map((section) => (
        <section key={section.key} className="space-y-2">
          <h2 className="type-body font-semibold text-fg">{t(`consolidation.sections.${section.key}`, { defaultValue: section.key })}</h2>
          <div className="overflow-x-auto rounded-card border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("consolidation.line")}</TableHead>
                  <TableHead className="text-end">{t("common.amount")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {section.rows.map((row) => (
                  <TableRow key={row.key} className={row.memo ? "text-fg-secondary" : undefined}>
                    <TableCell>
                      <span className={row.total ? "font-semibold text-fg" : undefined} style={{ paddingInlineStart: `${row.depth * 1}rem` }}>
                        <bdi>{row.label}</bdi>
                      </span>
                      {row.memo && <Badge variant="neutral" className="ms-2">{t("consolidation.memo")}</Badge>}
                    </TableCell>
                    <TableCell className={`text-end tabular-nums ${row.total ? "font-semibold" : ""}`}>{format(row.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ))}
    </div>
  );
}

/*
 * ==========================================
 * CONSOLIDATION RUN — /organization/consolidation/:id (N6 §6)
 * ==========================================
 *
 * Statements (cash and stock balances are
 * memo rows, not applied), eliminations, and
 * CSV / JSON export (no PDF/Excel yet).
 */
export function ConsolidationRunPage() {
  const { t } = useGt();
  const language = useLanguage();
  const { id } = useParams();
  const branches = useBranchNames();
  const showError = useOrgErrorToast();
  const query = useConsolidationRun(id);
  const eliminations = useEliminations({});
  const [busy, setBusy] = useState<"csv" | "json" | null>(null);
  const run = query.data;
  const ownEliminations = (eliminations.data ?? []).filter((row) => !row.consolidation_run_id || row.consolidation_run_id === id);

  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError || !run) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const download = async (format: "csv" | "json") => {
    setBusy(format);

    try {
      await exportRun(run.id, format);
      toast.success(t("common.downloaded"));
    } catch (failure) {
      showError(failure);
    } finally {
      setBusy(null);
    }
  };

  return (
    <TabbedPage
      title={t("consolidation.runTitle")}
      description={run.notes ?? undefined}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={busy !== null} onClick={() => void download("csv")}>
            <Download aria-hidden="true" className="size-4" />
            {t("consolidation.exportCsv")}
          </Button>
          <Button variant="secondary" disabled={busy !== null} onClick={() => void download("json")}>
            <Download aria-hidden="true" className="size-4" />
            {t("consolidation.exportJson")}
          </Button>
        </div>
      }
      tabs={[
        {
          value: "summary",
          label: t("consolidation.tabs.summary"),
          content: (
            <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
              <Fact label={t("reconciliations.period")} value={<span className="flex flex-wrap gap-1"><Day value={run.period_start} /><span aria-hidden="true">–</span><Day value={run.period_end} /></span>} />
              <Fact label={t("consolidation.mode")} value={<ToneBadge tone={toneOf(RUN_TONE, run.status ?? run.mode)}>{t(`consolidation.modes.${run.status ?? run.mode}`, { defaultValue: run.status ?? run.mode })}</ToneBadge>} />
              <Fact label={t("consolidation.version")} value={run.version_no ?? "—"} />
              <Fact label={t("consolidation.scope")} value={<bdi>{run.root_branch_id ? branches.nameOf(run.root_branch_id) : run.branch_ids?.length ? new Intl.ListFormat(language).format(run.branch_ids.map((branch) => branches.nameOf(branch))) : t("consolidation.wholeGroup")}</bdi>} />
            </dl>
          ),
        },
        { value: "statements", label: t("consolidation.tabs.statements"), content: <StatementsTab runId={run.id} /> },
        { value: "eliminations", label: t("consolidation.tabs.eliminations"), content: <EliminationTable rows={ownEliminations} query={eliminations} /> },
      ]}
    />
  );
}
