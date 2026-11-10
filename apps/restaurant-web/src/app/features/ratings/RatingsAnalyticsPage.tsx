import {
  useState,
} from "react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  Download,
  MessageSquareReply,
  ShieldAlert,
  Star,
  ThumbsDown,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  Meter,
  PageHeader,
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
  Section as Card,
} from "../menu/menu-ui";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  usePosErrorToast,
} from "../pos/pos-errors";

import {
  BranchSelect,
  DayInput,
} from "../pos/pos-ui";

import {
  RTG,
  average,
  exportRatings,
  useBranchAnalytics,
  useItemAnalytics,
  useSummary,
  useWaiterAnalytics,
  type AnalyticsParams,
} from "./ratings-common";

/*
 * ==========================================
 * RATINGS DASHBOARD — /ratings/analytics
 * (N4 RTG §2.4 — published ratings only)
 * ==========================================
 *
 * Averages, the star spread and the trend;
 * per branch, per dish and (with
 * rtg.rating.view_staff) per waiter; a CSV.
 */
export function RatingsAnalyticsPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const canStaff = useCan(RTG.viewStaff);
  const showError = usePosErrorToast();
  const [branchId, setBranchId] = usePageBranch();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [bucket, setBucket] = useState<"day" | "week" | "month">("day");
  const [sort, setSort] = useState<"worst" | "best" | "count">("worst");
  const [exporting, setExporting] = useState(false);
  const params: AnalyticsParams = { branch_id: branchId || undefined, from: from || undefined, to: to || undefined };
  const summary = useSummary({ ...params, bucket });
  const branches = useBranchAnalytics(params, !branchId);
  const items = useItemAnalytics({ ...params, sort });
  const waiters = useWaiterAnalytics(params, canStaff);
  const kpi = summary.data?.kpi;
  const maxCount = Math.max(1, ...(summary.data?.distribution ?? []).map((row) => row.count));
  const maxTrend = Math.max(1, ...(summary.data?.trend ?? []).map((row) => row.count));

  const download = async () => {
    setExporting(true);

    try {
      const blob = await exportRatings(params);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = `ratings-${from || "start"}-${to || "today"}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      showError(error);
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("ratings.analytics.title")}
        description={t("ratings.analytics.description")}
        actions={
          <Button variant="outline" disabled={exporting} onClick={() => void download()}>
            <Download aria-hidden="true" className="size-4" />
            {exporting ? t("ratings.analytics.exporting") : t("ratings.analytics.export")}
          </Button>
        }
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <BranchSelect value={branchId} onChange={setBranchId} withAll />
        <DayInput id="rtga-from" label={t("common.from")} value={from} onChange={setFrom} />
        <DayInput id="rtga-to" label={t("common.to")} value={to} onChange={setTo} />
      </div>
      <p className="type-caption text-fg-secondary">{t("ratings.analytics.rangeHint")}</p>

      {summary.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : summary.isError ? (
        <QueryErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      ) : !kpi || kpi.count === 0 ? (
        <div className="rounded-card border border-border bg-surface py-8">
          <EmptyState icon={<Star aria-hidden="true" className="size-6" />} title={t("ratings.analytics.empty")} />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile icon={<Star aria-hidden="true" className="size-5" />} label={t("ratings.analytics.avg", { count: kpi.count })} value={average(kpi.avgOverall)} />
            <StatTile icon={<ThumbsDown aria-hidden="true" className="size-5" />} label={t("ratings.analytics.low")} value={`${kpi.lowCount.toLocaleString(language)}${kpi.lowPct !== null ? ` · ${Math.round(kpi.lowPct)}%` : ""}`} tone={kpi.lowCount > 0 ? "warning" : "neutral"} />
            <StatTile icon={<MessageSquareReply aria-hidden="true" className="size-5" />} label={t("ratings.analytics.responded")} value={kpi.respondedPct === null ? "—" : `${Math.round(kpi.respondedPct)}%`} />
            <StatTile icon={<ShieldAlert aria-hidden="true" className="size-5" />} label={t("ratings.analytics.flagged")} value={kpi.flaggedPending.toLocaleString(language)} tone={kpi.flaggedPending > 0 ? "danger" : "neutral"} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={t("ratings.analytics.axes")}>
              <dl className="grid grid-cols-2 gap-3 type-body-sm">
                {(
                  [
                    ["food", kpi.avgFood],
                    ["service", kpi.avgService],
                    ["ambiance", kpi.avgAmbiance],
                    ["waiter", kpi.avgWaiter],
                  ] as const
                ).map(([axis, value]) => (
                  <div key={axis} className="flex items-center justify-between rounded-card bg-surface-muted p-3">
                    <dt className="text-fg-secondary">{t(`ratings.axes.${axis}`)}</dt>
                    <dd className="font-semibold tabular-nums text-fg">{average(value)}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card title={t("ratings.analytics.distribution")}>
              <ul className="space-y-2">
                {summary.data.distribution.map((row) => (
                  <li key={row.stars} className="grid grid-cols-[4rem_1fr_3rem] items-center gap-2 type-body-sm">
                    <span>{t("ratings.stars", { count: row.stars })}</span>
                    <Meter value={row.count} max={maxCount} tone={row.stars <= 2 ? "danger" : row.stars === 3 ? "warning" : "success"} label={t("ratings.stars", { count: row.stars })} />
                    <span className="text-end tabular-nums">{row.count.toLocaleString(language)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card
            title={t("ratings.analytics.trend")}
            aside={
              <SegmentedControl
                aria-label={t("ratings.analytics.bucket")}
                dir={i18n.dir()}
                value={bucket}
                onValueChange={(value) => setBucket(value as typeof bucket)}
                options={(["day", "week", "month"] as const).map((value) => ({ value, label: t(`ratings.analytics.buckets.${value}`) }))}
              />
            }
          >
            {summary.data.trend.length === 0 ? (
              <p className="type-body-sm text-fg-secondary">{t("ratings.analytics.empty")}</p>
            ) : (
              <ul className="space-y-2">
                {summary.data.trend.map((row) => (
                  <li key={row.period} className="grid grid-cols-[7rem_1fr_6rem] items-center gap-2 type-body-sm">
                    <span className="tabular-nums" dir="ltr">{row.period.slice(0, 10)}</span>
                    <Meter value={row.count} max={maxTrend} label={row.period} />
                    <span className="text-end tabular-nums">
                      {row.count.toLocaleString(language)} · {average(row.avg)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {summary.data.byChannel.length > 0 && (
            <Card title={t("ratings.analytics.byChannel")}>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {summary.data.byChannel.map((row) => (
                  <li key={row.channel} className="flex items-center justify-between rounded-card bg-surface-muted p-3 type-body-sm">
                    <span>{t(`ratings.channels.${row.channel}`, { defaultValue: t("ratings.channels.platform") })}</span>
                    <span className="tabular-nums">
                      {row.count.toLocaleString(language)} · {average(row.avg)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      {!branchId && branches.data && branches.data.length > 0 && (
        <Card title={t("ratings.analytics.branches")}>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("ratings.branch")}</TableHead>
                  <TableHead>{t("ratings.analytics.count")}</TableHead>
                  <TableHead>{t("ratings.analytics.average")}</TableHead>
                  <TableHead>{t("ratings.analytics.low")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {branches.data.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell><bdi className="font-semibold text-fg">{row.name || "—"}</bdi></TableCell>
                    <TableCell className="tabular-nums">{row.kpi.count.toLocaleString(language)}</TableCell>
                    <TableCell className="tabular-nums">{average(row.kpi.avgOverall)}</TableCell>
                    <TableCell className="tabular-nums">{row.kpi.lowCount.toLocaleString(language)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      <Card
        title={t("ratings.analytics.items")}
        aside={
          <SegmentedControl
            aria-label={t("ratings.analytics.sort")}
            dir={i18n.dir()}
            value={sort}
            onValueChange={(value) => setSort(value as typeof sort)}
            options={(["worst", "best", "count"] as const).map((value) => ({ value, label: t(`ratings.analytics.sorts.${value}`) }))}
          />
        }
      >
        {items.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : items.isError ? (
          <QueryErrorState error={items.error} onRetry={() => void items.refetch()} />
        ) : items.data.length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("ratings.analytics.noItems")}</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("ratings.analytics.item")}</TableHead>
                  <TableHead>{t("ratings.analytics.count")}</TableHead>
                  <TableHead>{t("ratings.analytics.average")}</TableHead>
                  <TableHead>{t("ratings.analytics.low")}</TableHead>
                  <TableHead>{t("ratings.analytics.last")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.data.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell><bdi className="font-semibold text-fg">{row.name || "—"}</bdi></TableCell>
                    <TableCell className="tabular-nums">{row.count.toLocaleString(language)}</TableCell>
                    <TableCell className="tabular-nums">{average(row.avg)}</TableCell>
                    <TableCell className="tabular-nums">{row.low.toLocaleString(language)}</TableCell>
                    <TableCell>{row.last ? formatDateTime(row.last, language) : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {canStaff && (
        <Card title={t("ratings.analytics.waiters")} description={waiters.data ? t("ratings.analytics.minCount", { count: waiters.data.minCount }) : undefined}>
          {waiters.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : waiters.isError ? (
            <QueryErrorState error={waiters.error} onRetry={() => void waiters.refetch()} />
          ) : waiters.data.rows.length === 0 ? (
            <p className="type-body-sm text-fg-secondary">{t("ratings.analytics.noWaiters")}</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("ratings.waiter")}</TableHead>
                    <TableHead>{t("ratings.analytics.count")}</TableHead>
                    <TableHead>{t("ratings.axes.waiter")}</TableHead>
                    <TableHead>{t("ratings.analytics.average")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {waiters.data.rows.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell><bdi className="font-semibold text-fg">{row.name}</bdi></TableCell>
                      <TableCell className="tabular-nums">{row.count.toLocaleString(language)}</TableCell>
                      <TableCell>{row.enough ? <span className="tabular-nums">{average(row.avgWaiter)}</span> : <span className="type-caption text-fg-secondary">{t("ratings.analytics.notEnough")}</span>}</TableCell>
                      <TableCell className="tabular-nums">{average(row.avgOverall)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      )}
    </section>
  );
}
