import {
  useMemo,
  useState,
} from "react";

import {
  Download,
  Layers,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  todayDay,
} from "@onsetway/app-kit";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  FormField,
  InfoBanner,
  SectionCard,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  Amount,
} from "../../accounting/components/accounting-ui";

import {
  rangeProblem,
} from "../../accounting/cost-centers/cost-centers.logic";

import {
  useBranchCostReports,
  useDimensions,
  useDimensionsWithValues,
  useOrgCostCenters,
  useTagsOfMany,
  type BranchCostReport,
} from "./governance-api";

import {
  buildDimensionReport,
  figuresOf,
  money,
  toCsv,
  type DimensionReport,
  type Figures,
  type ReportEntity,
} from "./dimension-report.logic";

import {
  flattenTree,
  localName,
} from "./governance.logic";

import type {
  Dimension,
  OrgCostCenter,
} from "./governance-types";

import {
  DayFilter,
  PageShell,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
  useLanguage,
} from "./governance-hooks";

const ALL = "__all__";

/*
 * N7 report permission: without it the page
 * shows who carries which value, no amounts.
 */
const FIGURES_PERMISSION = "acc.cost_center.report";

function centerFigures(report: BranchCostReport | undefined, center: OrgCostCenter): Figures | null {
  const row = report?.items.find((item) => item.cost_center_id === center.id) ?? report?.items.find((item) => center.code && item.code === center.code);

  return row ? figuresOf({ revenue: row.total_revenue, expense: row.total_expense, net: row.total_net }) : null;
}

function saveCsv(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");

  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function FigureCells({ figures, show, strong = false }: { figures: Figures; show: boolean; strong?: boolean }) {
  if (!show) {
    return (
      <>
        <TableCell>—</TableCell>
        <TableCell>—</TableCell>
        <TableCell>—</TableCell>
      </>
    );
  }

  return (
    <>
      <TableCell><Amount value={money(figures.revenue)} strong={strong} /></TableCell>
      <TableCell><Amount value={money(figures.expense)} strong={strong} /></TableCell>
      <TableCell><Amount value={money(figures.net)} strong /></TableCell>
    </>
  );
}

function DimensionTable({ dimension, report, showFigures }: { dimension: Dimension; report: DimensionReport; showFigures: boolean }) {
  const { t } = useGt();
  const language = useLanguage();
  const list = (names: string[]) => (names.length ? names.join("، ") : "—");

  return (
    <SectionCard
      title={<bdi>{localName(dimension, language)}</bdi>}
      icon={<Layers aria-hidden="true" />}
      actions={<Badge variant="neutral">{t("dimensionReport.taggedCount", { count: report.tagged })}</Badge>}
    >
      {report.rows.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("dimensionReport.noValues")}</p>
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("dimensionReport.value")}</TableHead>
                  <TableHead>{t("dimensionReport.branches")}</TableHead>
                  <TableHead>{t("dimensionReport.centers")}</TableHead>
                  <TableHead>{t("dimensionReport.revenue")}</TableHead>
                  <TableHead>{t("dimensionReport.expense")}</TableHead>
                  <TableHead>{t("dimensionReport.net")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.rows.map((row) => (
                  <TableRow key={row.valueId}>
                    <TableCell>
                      <span className={row.depth === 0 ? "font-semibold text-fg" : "text-fg"} style={{ paddingInlineStart: `${row.depth * 1.25}rem` }}>
                        {row.depth > 0 && <span aria-hidden="true" className="text-fg-tertiary">↳ </span>}
                        <bdi>{row.name}</bdi>
                      </span>
                    </TableCell>
                    <TableCell className="type-body-sm text-fg-secondary"><bdi>{list(row.branches)}</bdi></TableCell>
                    <TableCell className="type-body-sm text-fg-secondary"><bdi>{list(row.centers)}</bdi></TableCell>
                    <FigureCells figures={row.figures} show={showFigures} />
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell className="text-fg-secondary">{t("dimensionReport.untagged")}</TableCell>
                  <TableCell className="type-body-sm text-fg-secondary"><bdi>{list(report.untaggedBranches)}</bdi></TableCell>
                  <TableCell>—</TableCell>
                  <FigureCells figures={report.untaggedFigures} show={showFigures} />
                </TableRow>
                <TableRow>
                  <TableCell className="font-bold text-fg">{t("dimensionReport.total")}</TableCell>
                  <TableCell />
                  <TableCell />
                  <FigureCells figures={report.total} show={showFigures} strong />
                </TableRow>
              </TableBody>
            </Table>
          </div>

          {report.multiTagged.length > 0 && (
            <InfoBanner tone="warning" title={t("dimensionReport.multiTitle")} description={t("dimensionReport.multiHint", { names: report.multiTagged.join("، ") })} />
          )}
          {report.unusedValues.length > 0 && (
            <p className="type-caption text-fg-secondary">{t("dimensionReport.unused", { names: report.unusedValues.join("، ") })}</p>
          )}
        </div>
      )}
    </SectionCard>
  );
}

/*
 * ==========================================
 * DIMENSION REPORT — /organization/dimension-report
 * ==========================================
 *
 * Per dimension: each value (children rolled
 * up into parents), the branches and cost
 * centers carrying it, and their revenue /
 * expense / net for the period; untagged
 * branches; values nobody carries. One
 * dimension (?dimension=) or all, as CSV too.
 * Built from N6 tags + the N7 cost-center
 * report until the backend has its own
 * (findings §11).
 */
export function DimensionReportPage() {
  const { t } = useGt();
  const language = useLanguage();
  const showFigures = useCan(FIGURES_PERMISSION);
  const [params, setParams] = useSearchParams();
  const today = todayDay();
  const [from, setFrom] = useState(() => `${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const problem = rangeProblem(from, to);
  const { branches } = useBranchNames();
  const dimensionsQuery = useDimensions();
  const active = useMemo(() => (dimensionsQuery.data ?? []).filter((row) => row.is_active !== false), [dimensionsQuery.data]);
  const chosen = params.get("dimension") ?? ALL;
  const shown = chosen === ALL ? active : active.filter((row) => row.id === chosen);
  const full = useDimensionsWithValues(shown.map((row) => row.id));
  const centersQuery = useOrgCostCenters({ tree: true });
  const centers = useMemo(() => flattenTree<OrgCostCenter>(centersQuery.data ?? [], "parent_cost_center_id"), [centersQuery.data]);
  const records = useMemo(
    () => [...branches.map((row) => ({ type: "branch", id: row.id })), ...centers.map((row) => ({ type: "cost_center", id: row.id }))],
    [branches, centers],
  );
  const tags = useTagsOfMany(records);
  const branchIds = useMemo(() => branches.map((row) => row.id), [branches]);
  const reports = useBranchCostReports(branchIds, from, to, showFigures && !problem);
  const figuresFailed = showFigures && reports.some((query) => query.isError);

  const entities = useMemo<ReportEntity[]>(() => {
    const reportOf = new Map(branchIds.map((id, index) => [id, reports[index]?.data]));
    const tagsOf = (index: number) => tags[index]?.data ?? [];

    return [
      ...branches.map((row, index) => ({
        kind: "branch" as const,
        id: row.id,
        name: row.name,
        branchId: row.id,
        valueIds: tagsOf(index),
        figures: figuresOf(reportOf.get(row.id)?.totals),
      })),
      ...centers.map((row, index) => ({
        kind: "cost_center" as const,
        id: row.id,
        name: `${localName(row, language)} (${branches.find((branch) => branch.id === row.branch_id)?.name ?? "—"})`,
        branchId: row.branch_id,
        valueIds: tagsOf(branches.length + index),
        figures: centerFigures(reportOf.get(row.branch_id), row),
      })),
    ];
  }, [branches, centers, tags, reports, branchIds, language]);

  const built = useMemo(
    () =>
      shown.map((dimension, index) => {
        const values = flattenTree(full[index]?.data?.values ?? dimension.values ?? [], "parent_value_id")
          .filter((row) => row.is_active !== false)
          .map((row) => ({ id: row.id, parentId: row.parent_value_id ?? null, name: localName(row, language) }));

        return { dimension, report: buildDimensionReport(values, entities) };
      }),
    [shown, full, entities, language],
  );

  const loading = dimensionsQuery.isPending || centersQuery.isPending || tags.some((query) => query.isPending) || full.some((query) => query.isPending);

  const download = () => {
    const header = [t("dimensionReport.dimension"), t("dimensionReport.value"), t("dimensionReport.branches"), t("dimensionReport.centers"), t("dimensionReport.revenue"), t("dimensionReport.expense"), t("dimensionReport.net")];
    const amount = (figures: Figures) => (showFigures ? [money(figures.revenue), money(figures.expense), money(figures.net)] : ["", "", ""]);
    const lines = built.flatMap(({ dimension, report }) => {
      const name = localName(dimension, language);

      return [
        ...report.rows.map((row) => [name, `${"— ".repeat(row.depth)}${row.name}`, row.branches.join(" | "), row.centers.join(" | "), ...amount(row.figures)]),
        [name, t("dimensionReport.untagged"), report.untaggedBranches.join(" | "), "", ...amount(report.untaggedFigures)],
        [name, t("dimensionReport.total"), "", "", ...amount(report.total)],
      ];
    });
    const label = chosen === ALL ? "all" : (shown[0]?.code ?? "dimension");

    saveCsv(`dimension-report-${label}-${from}-${to}.csv`, toCsv(header, lines));
  };

  return (
    <PageShell
      title={t("dimensionReport.title")}
      description={t("dimensionReport.description")}
      actions={
        <Button variant="outline" disabled={loading || built.length === 0} onClick={download}>
          <Download aria-hidden="true" className="size-4" />
          {t("dimensionReport.download")}
        </Button>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <FormField id="dr-dimension" label={t("dimensionReport.dimension")} className="gap-1 sm:w-64">
          <Select
            aria-label={t("dimensionReport.dimension")}
            dir={i18n.dir()}
            value={chosen}
            onValueChange={(next) => {
              const copy = new URLSearchParams(params);

              if (next === ALL) copy.delete("dimension");
              else copy.set("dimension", next);
              setParams(copy, { replace: true });
            }}
            options={[{ value: ALL, label: t("dimensionReport.allDimensions") }, ...active.map((row) => ({ value: row.id, label: localName(row, language) }))]}
          />
        </FormField>
        <FormField id="dr-from" label={t("dimensionReport.from")} className="gap-1">
          <DayFilter id="dr-from" label={t("dimensionReport.from")} value={from} onChange={setFrom} />
        </FormField>
        <FormField id="dr-to" label={t("dimensionReport.to")} className="gap-1">
          <DayFilter id="dr-to" label={t("dimensionReport.to")} value={to} onChange={setTo} />
        </FormField>
      </div>

      {problem && <InfoBanner tone="danger" title={t("dimensionReport.badRange")} />}
      {!showFigures && <InfoBanner tone="info" title={t("dimensionReport.noFiguresTitle")} description={t("dimensionReport.noFiguresHint")} />}
      {figuresFailed && <InfoBanner tone="warning" title={t("dimensionReport.figuresFailed")} />}
      <InfoBanner tone="neutral" title={t("dimensionReport.howTitle")} description={t("dimensionReport.howHint")} />

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : built.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-8">
          <EmptyState icon={<Layers aria-hidden="true" />} title={t("dimensionReport.noDimensions")} />
        </div>
      ) : (
        <div className="space-y-4">
          {built.map(({ dimension, report }) => (
            <DimensionTable key={dimension.id} dimension={dimension} report={report} showFigures={showFigures} />
          ))}
        </div>
      )}
    </PageShell>
  );
}
