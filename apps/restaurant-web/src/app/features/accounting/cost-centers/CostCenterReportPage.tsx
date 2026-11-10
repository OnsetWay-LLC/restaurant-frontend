import {
  useState,
} from "react";

import {
  Download,
  Tags,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  FormField,
  IconButton,
  Input,
  PageHeader,
  SectionCard,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  Switch,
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
  Pager,
} from "../../../templates/Pager";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

import {
  Amount,
} from "../components/accounting-ui";

import {
  N7,
  pageCount,
} from "../n7-common";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  BranchSelect,
  EntryLink,
} from "../n7-ui";

import {
  useDay,
} from "../n7-hooks";

import {
  exportCostCenterReport,
  useCostCenterLines,
  useCostCenterNames,
  useCostCenterReport,
} from "./cost-centers.api";

import {
  centerName,
  rangeProblem,
} from "./cost-centers.logic";

import type {
  TaggedLine,
} from "./cost-centers.types";

import {
  CostCenterTagsSheet,
} from "./CostCenterTagsSheet";

const LINES_LIMIT = 50;

function lineLabel(line: TaggedLine): string {
  const account = line.account_name ? `${line.account_code ? `${line.account_code} · ` : ""}${line.account_name}` : "";

  return [account, line.description].filter(Boolean).join(" — ") || "—";
}

function LinesSheet({
  centerId,
  title,
  from,
  to,
  onClose,
}: {
  centerId: string;
  title: string;
  from: string;
  to: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const canTag = useCan(N7.centerTag);
  const day = useDay();
  const [page, setPage] = useState(1);
  const [tagging, setTagging] = useState<TaggedLine | null>(null);
  const query = useCostCenterLines(centerId, { from, to, page, limit: LINES_LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <Sheet open onOpenChange={(open) => !open && onClose()}>
        <SheetContent title={title} description={t("costCenters.report.linesHint")} closeLabel={t("common.close")} size="lg">
          <SheetBody className="space-y-3">
            {query.isPending ? (
              <Skeleton className="h-40 w-full" />
            ) : query.isError ? (
              <AccountingLoadError error={query.error} onRetry={() => void query.refetch()} />
            ) : rows.length === 0 ? (
              <EmptyState title={t("costCenters.report.linesEmpty")} />
            ) : (
              <>
                <ul className="space-y-2">
                  {rows.map((line) => (
                    <li key={`${line.entry_id}-${line.line_no}`} className="flex flex-wrap items-start justify-between gap-2 rounded-input border border-border p-3">
                      <div className="min-w-0 space-y-1">
                        <p className="type-body-sm font-medium text-fg"><bdi>{lineLabel(line)}</bdi></p>
                        <p className="flex flex-wrap items-center gap-2 type-caption text-fg-secondary">
                          <span>{day(line.entry_date)}</span>
                          <EntryLink id={line.entry_id} number={line.entry_number} />
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-end type-body-sm">
                          {line.debit && Number(line.debit) !== 0 ? <span className="block">{t("costCenters.report.debit")} <Amount value={line.debit} /></span> : null}
                          {line.credit && Number(line.credit) !== 0 ? <span className="block">{t("costCenters.report.credit")} <Amount value={line.credit} /></span> : null}
                        </span>
                        {canTag && <IconButton variant="ghost" aria-label={t("costCenters.tags.title")} icon={<Tags />} onClick={() => setTagging(line)} />}
                      </div>
                    </li>
                  ))}
                </ul>
                <Pager page={page} pageCount={pageCount(query.data?.total ?? 0, LINES_LIMIT)} onPageChange={setPage} />
              </>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
      {tagging && <CostCenterTagsSheet entryId={tagging.entry_id} lines={[{ line_no: tagging.line_no, label: lineLabel(tagging) }]} onClose={() => setTagging(null)} />}
    </>
  );
}

/*
 * ==========================================
 * COST CENTER REPORT — /accounting/cost-centers/report
 * ==========================================
 *
 * N7 §4: per center, revenue, expense and net
 * — direct and with the centers under it
 * (total). Untagged lines in their own row;
 * the totals equal the period's income
 * statement net. Optionally per account. A
 * center opens its lines (with re-tagging).
 */
export function CostCenterReportPage() {
  const { t } = useTranslation("restaurant/accounting");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useN7ErrorToast();
  const centers = useCostCenterNames();
  const today = todayDay();
  const [from, setFrom] = useState(() => `${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [branch, setBranch] = useState("");
  const [center, setCenter] = useState("");
  const [children, setChildren] = useState(true);
  const [inactive, setInactive] = useState(false);
  const [byAccount, setByAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState<{ id: string; title: string } | null>(null);
  const problem = rangeProblem(from, to);
  const params = {
    from,
    to,
    branch_id: branch || undefined,
    cost_center_id: center || undefined,
    include_children: children,
    include_inactive: inactive,
    group_by: byAccount ? "cost_center_account" : undefined,
  };
  const query = useCostCenterReport(params, !problem);
  const rows = query.data?.items ?? [];
  const nameOf = (row: { cost_center_id: string | null; name_ar?: string | null; name_en?: string | null }) =>
    row.name_ar ? centerName({ name_ar: row.name_ar, name_en: row.name_en }, language) : centers.nameOf(row.cost_center_id);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("costCenters.report.title")}
        description={t("costCenters.report.description")}
        actions={
          <Button
            variant="outline"
            disabled={busy || Boolean(problem)}
            onClick={async () => {
              setBusy(true);

              try {
                await exportCostCenterReport(params);
                toast.success(t("n7.exported"));
              } catch (failure) {
                showError(failure);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Download aria-hidden="true" className="size-4" />
            {t("n7.exportCsv")}
          </Button>
        }
      />

      <SectionCard title={t("n7.filters")}>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <FormField id="ccr-from" label={t("n7.from")} error={problem ? t(problem) : undefined} className="gap-1 sm:w-44">
            <Input id="ccr-from" type="date" dir="ltr" value={from} onChange={(event) => setFrom(event.target.value)} />
          </FormField>
          <FormField id="ccr-to" label={t("n7.to")} className="gap-1 sm:w-44">
            <Input id="ccr-to" type="date" dir="ltr" value={to} onChange={(event) => setTo(event.target.value)} />
          </FormField>
          <FormField id="ccr-branch" label={t("n7.branch")} className="gap-1 sm:w-56">
            <BranchSelect value={branch} onChange={setBranch} allLabel={t("n7.allBranches")} />
          </FormField>
          <FormField id="ccr-center" label={t("costCenters.center")} className="gap-1 sm:w-56">
            <Select aria-label={t("costCenters.center")} dir={i18n.dir()} value={center || "all"} onValueChange={(next) => setCenter(next === "all" ? "" : next)} options={[{ value: "all", label: t("costCenters.allCenters") }, ...centers.options(undefined, false)]} />
          </FormField>
        </div>
        <div className="mt-3 flex flex-wrap gap-6">
          {([
            { value: children, set: setChildren, label: "costCenters.report.includeChildren" },
            { value: inactive, set: setInactive, label: "costCenters.report.includeInactive" },
            { value: byAccount, set: setByAccount, label: "costCenters.report.byAccount" },
          ] as const).map((toggle) => (
            <label key={toggle.label} className="flex items-center gap-2 type-body-sm text-fg">
              <Switch checked={toggle.value} onCheckedChange={(checked) => toggle.set(checked)} aria-label={t(toggle.label)} />
              {t(toggle.label)}
            </label>
          ))}
        </div>
      </SectionCard>

      {problem ? null : query.isPending ? (
        <Skeleton className="h-60 w-full" />
      ) : query.isError ? (
        <AccountingLoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 && !query.data?.untagged ? (
        <EmptyState title={t("costCenters.report.empty")} />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("costCenters.center")}</TableHead>
                <TableHead>{t("costCenters.report.revenue")}</TableHead>
                <TableHead>{t("costCenters.report.expense")}</TableHead>
                <TableHead>{t("costCenters.report.net")}</TableHead>
                {children && <TableHead>{t("costCenters.report.totalNet")}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={`${row.cost_center_id ?? "x"}-${row.account_id ?? index}`}>
                  <TableCell>
                    <div style={{ paddingInlineStart: `${Math.max(0, (row.level ?? 1) - 1) * 1.25}rem` }}>
                      {row.cost_center_id ? (
                        <button type="button" className="text-start font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline" onClick={() => setOpened({ id: row.cost_center_id ?? "", title: nameOf(row) })}>
                          <bdi>{nameOf(row)}</bdi>
                        </button>
                      ) : (
                        <bdi>{nameOf(row)}</bdi>
                      )}
                      {row.account_name && <p className="type-caption text-fg-secondary"><bdi>{`${row.account_code ? `${row.account_code} · ` : ""}${row.account_name}`}</bdi></p>}
                      {(row.accounts ?? []).map((account, at) => (
                        <p key={account.account_id ?? at} className="type-caption text-fg-secondary"><bdi>{`${account.account_code ? `${account.account_code} · ` : ""}${account.account_name ?? ""}`}</bdi>: <Amount value={account.net ?? null} /></p>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell><Amount value={row.direct_revenue ?? null} /></TableCell>
                  <TableCell><Amount value={row.direct_expense ?? null} /></TableCell>
                  <TableCell><Amount value={row.direct_net ?? null} /></TableCell>
                  {children && <TableCell><Amount value={row.total_net ?? null} strong /></TableCell>}
                </TableRow>
              ))}
              {query.data?.untagged && (
                <TableRow>
                  <TableCell className="text-fg-secondary">{t("costCenters.report.untagged")}</TableCell>
                  <TableCell><Amount value={query.data.untagged.revenue ?? null} /></TableCell>
                  <TableCell><Amount value={query.data.untagged.expense ?? null} /></TableCell>
                  <TableCell><Amount value={query.data.untagged.net ?? null} /></TableCell>
                  {children && <TableCell />}
                </TableRow>
              )}
              {query.data?.totals && (
                <TableRow>
                  <TableCell className="font-semibold">{t("n7.total")}</TableCell>
                  <TableCell><Amount value={query.data.totals.revenue ?? null} strong /></TableCell>
                  <TableCell><Amount value={query.data.totals.expense ?? null} strong /></TableCell>
                  <TableCell><Amount value={query.data.totals.net ?? null} strong /></TableCell>
                  {children && <TableCell />}
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {opened && <LinesSheet centerId={opened.id} title={opened.title} from={from} to={to} onClose={() => setOpened(null)} />}
    </div>
  );
}
