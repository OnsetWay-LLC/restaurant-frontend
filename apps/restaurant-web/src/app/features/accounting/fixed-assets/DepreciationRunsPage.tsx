import {
  useState,
} from "react";

import {
  Eye,
  Play,
  TrendingDown,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  SectionCard,
  Sheet,
  SheetBody,
  SheetContent,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  todayDay,
} from "../../../lib/calendar-day";

import {
  createIdempotencyKey,
  shouldKeepIdempotencyKey,
} from "../../../lib/idempotency";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useStaff,
} from "../../pos/pos-common";

import {
  Amount,
} from "../components/accounting-ui";

import {
  N7,
  monthOf,
  pageCount,
  previousMonth,
  sumAmounts,
} from "../n7-common";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  BranchSelect,
  EntryLink,
  Fact,
} from "../n7-ui";

import {
  useBranchName,
  useMonthLabel,
} from "../n7-hooks";

import {
  useDepreciationRun,
  useDepreciationRuns,
  useRunDepreciation,
} from "./fixed-assets.api";

import {
  runMonthProblem,
} from "./fixed-assets.logic";

import type {
  DepreciationRun,
} from "./fixed-assets.types";

const LIMIT = 50;

function RunDetailSheet({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const branchName = useBranchName();
  const monthLabel = useMonthLabel();
  const query = useDepreciationRun(id);
  const run = query.data;

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent title={run ? t("fixedAssets.runs.detailTitle", { month: monthLabel(run.period_month) }) : t("fixedAssets.runs.title")} description={t("fixedAssets.runs.detailHint")} closeLabel={t("common.close")} size="md">
        <SheetBody>
        {run && (
          <div className="mt-4 space-y-4">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Fact label={t("n7.branch")} value={run.branch_id ? branchName(run.branch_id) : t("n7.allBranches")} />
              <Fact label={t("fixedAssets.runs.assets")} value={String(run.assets_count ?? 0)} />
              <Fact label={t("fixedAssets.runs.total")} value={<Amount value={run.total_amount ?? null} strong />} />
            </dl>
            {(run.entries ?? []).length > 0 && (
              <ul className="space-y-2">
                {(run.entries ?? []).map((entry, index) => (
                  <li key={entry.id ?? entry.journal_entry_id ?? index} className="flex flex-wrap items-center justify-between gap-2 rounded-input border border-border p-3">
                    <span className="type-body-sm text-fg"><bdi>{entry.branch_id ? branchName(entry.branch_id) : "—"}</bdi></span>
                    <span className="flex items-center gap-3"><Amount value={entry.amount ?? null} /><EntryLink id={entry.journal_entry_id ?? entry.id} number={entry.entry_number} /></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/*
 * ==========================================
 * DEPRECIATION RUNS — /accounting/fixed-assets/depreciation
 * ==========================================
 *
 * N7 §2: pick an ended month (and optionally
 * a branch), preview (dry_run, nothing saved),
 * then post. Running the same month again
 * makes no duplicate entry (assets_count 0).
 * A background job runs the previous month
 * from the set day.
 */
export function DepreciationRunsPage() {
  const { t } = useTranslation("restaurant/accounting");
  const canRun = useCan(N7.assetDepreciate);
  const showError = useN7ErrorToast();
  const staff = useStaff();
  const branchName = useBranchName();
  const monthLabel = useMonthLabel();
  const [today] = useState(() => todayDay());
  const [month, setMonth] = useState(() => previousMonth(monthOf(todayDay())));
  const [branch, setBranch] = useState("");
  const [preview, setPreview] = useState<DepreciationRun | null>(null);
  const [runKey, setRunKey] = useState(createIdempotencyKey);
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<string | null>(null);
  const runner = useRunDepreciation();
  const query = useDepreciationRuns({ page, limit: LIMIT });
  const rows = query.data?.items ?? [];
  const problem = runMonthProblem(month, today);
  const body = { period_month: month, ...(branch ? { branch_id: branch } : {}) };

  const doPreview = async () => {
    try {
      setPreview(await runner.mutateAsync({ body: { ...body, dry_run: true } }));
    } catch (failure) {
      showError(failure);
    }
  };

  const doRun = async () => {
    try {
      const result = await runner.mutateAsync({ body, key: runKey });

      setPreview(null);
      setRunKey(createIdempotencyKey());
      toast.success(result.assets_count ? t("fixedAssets.runs.posted", { count: result.assets_count }) : t("fixedAssets.runs.nothing"));
    } catch (failure) {
      showError(failure);
      if (!shouldKeepIdempotencyKey(failure)) setRunKey(createIdempotencyKey());
    }
  };

  const previewRows = preview?.preview ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("fixedAssets.runs.title")}
        description={t("fixedAssets.runs.description")}
        total={query.data?.total}
        summary={
          canRun ? (
            <SectionCard title={t("fixedAssets.runs.newRun")} icon={<TrendingDown aria-hidden="true" className="size-4" />}>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
                <FormField id="run-month" label={t("fixedAssets.month")} required error={problem ? t(problem) : undefined} className="gap-1 sm:w-48">
                  <Input id="run-month" type="month" dir="ltr" value={month} onChange={(event) => { setMonth(event.target.value); setPreview(null); }} />
                </FormField>
                <FormField id="run-branch" label={t("n7.branch")} className="gap-1 sm:w-64">
                  <BranchSelect value={branch} onChange={(id) => { setBranch(id); setPreview(null); }} allLabel={t("n7.allBranches")} />
                </FormField>
                <Button variant="outline" disabled={Boolean(problem) || runner.isPending} onClick={() => void doPreview()}><Eye aria-hidden="true" className="size-4" />{t("fixedAssets.runs.preview")}</Button>
                <Button disabled={Boolean(problem) || runner.isPending || !preview} onClick={() => void doRun()}><Play aria-hidden="true" className="size-4" />{t("fixedAssets.runs.run")}</Button>
              </div>
              {preview && (
                <div className="mt-4 space-y-2">
                  <InfoBanner tone="info" title={t("fixedAssets.runs.previewTitle", { month: monthLabel(month) })} description={previewRows.length ? t("fixedAssets.runs.previewHint", { count: previewRows.length }) : t("fixedAssets.runs.previewEmpty")} />
                  {previewRows.length > 0 && (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("fixedAssets.asset")}</TableHead>
                            <TableHead>{t("n7.branch")}</TableHead>
                            <TableHead>{t("fixedAssets.depreciation")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {previewRows.map((row, index) => (
                            <TableRow key={row.asset_id ?? index}>
                              <TableCell><bdi>{row.asset_name ?? "—"}</bdi>{row.asset_no && <p className="type-caption text-fg-secondary"><bdi dir="ltr">{row.asset_no}</bdi></p>}</TableCell>
                              <TableCell><bdi>{branchName(row.branch_id)}</bdi></TableCell>
                              <TableCell><Amount value={row.amount} /></TableCell>
                            </TableRow>
                          ))}
                          <TableRow>
                            <TableCell className="font-semibold">{t("fixedAssets.runs.total")}</TableCell>
                            <TableCell />
                            <TableCell><Amount value={preview.total_amount ?? sumAmounts(previewRows.map((row) => row.amount))} strong /></TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              )}
            </SectionCard>
          ) : undefined
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={rows.length === 0}
        empty={{ icon: <TrendingDown aria-hidden="true" className="size-6" />, title: t("fixedAssets.runs.empty"), description: t("fixedAssets.runs.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fixedAssets.month")}</TableHead>
                <TableHead>{t("n7.branch")}</TableHead>
                <TableHead>{t("fixedAssets.runs.assets")}</TableHead>
                <TableHead>{t("fixedAssets.runs.total")}</TableHead>
                <TableHead>{t("fixedAssets.runs.by")}</TableHead>
                <TableHead><span className="sr-only">{t("n7.actions")}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={row.id ?? index}>
                  <TableCell>{monthLabel(row.period_month)}</TableCell>
                  <TableCell><bdi>{row.branch_id ? branchName(row.branch_id) : t("n7.allBranches")}</bdi></TableCell>
                  <TableCell className="tabular-nums">{String(row.assets_count ?? 0)}</TableCell>
                  <TableCell><Amount value={row.total_amount ?? null} /></TableCell>
                  <TableCell><bdi>{row.created_by ? staff.nameOf(row.created_by) : t("fixedAssets.runs.automatic")}</bdi></TableCell>
                  <TableCell>{row.id && <Button size="sm" variant="ghost" onClick={() => setOpened(row.id ?? null)}>{t("n7.open")}</Button>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {opened && <RunDetailSheet id={opened} onClose={() => setOpened(null)} />}
    </>
  );
}
