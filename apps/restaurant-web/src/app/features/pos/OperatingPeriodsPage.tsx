import {
  useState,
} from "react";

import {
  CalendarRange,
  CheckCheck,
  Plus,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  formatDay,
  QueryErrorState,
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
  Badge,
  Button,
  EmptyState,
  FormField,
  IconButton,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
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
  useBranchContext,
} from "../../branch/branch-context";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  POS,
  useCreatePeriod,
  useLockedExceptions,
  usePeriods,
  useResolveException,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  pageCount,
  PERIOD_TONE,
  periodBody,
  periodEnd,
  periodProblems,
  type PeriodValues,
} from "./pos-logic";

import type {
  LockedException,
  PeriodType,
} from "./pos-types";

import {
  BranchSelect,
  ReasonSheet,
} from "./pos-ui";

const TYPES: PeriodType[] = ["daily", "weekly", "monthly"];

function PeriodSheet({
  branchId,
  onClose,
}: {
  branchId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const navigate = useNavigate();
  const showError = usePosErrorToast();
  const create = useCreatePeriod();
  const [values, setValues] = useState<PeriodValues>({ allBranches: false, type: "monthly", name: "", start: "", end: "" });
  const [tried, setTried] = useState(false);
  const problems = periodProblems(values);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("periods.add")}
      description={t("periods.addHint")}
      submitLabel={t("periods.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.name || values.start || values.end)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const made = await create.mutateAsync(periodBody(branchId, values));

          toast.success(t("periods.created"));
          onClose();
          if (made?.id) navigate(`/pos/periods/${made.id}`);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="period-type" label={t("periods.type")}>
        <SegmentedControl
          aria-label={t("periods.type")}
          value={values.type}
          onValueChange={(value) => {
            const type = value as PeriodType;

            setValues({ ...values, type, end: values.start ? periodEnd(values.start, type) : values.end });
          }}
          options={TYPES.map((value) => ({ value, label: t(`periods.types.${value}`) }))}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="period-start" label={t("common.from")} required error={tried && problems.range ? t(problems.range) : undefined}>
          <Input id="period-start" type="date" dir="ltr" value={values.start} onChange={(event) => setValues({ ...values, start: event.target.value, end: periodEnd(event.target.value, values.type) || values.end })} />
        </FormField>
        <FormField id="period-end" label={t("common.to")} required>
          <Input id="period-end" type="date" dir="ltr" value={values.end} onChange={(event) => setValues({ ...values, end: event.target.value })} />
        </FormField>
      </div>
      <FormField id="period-name" label={t("periods.name")} description={t("periods.nameHint")} error={tried && problems.name ? t(problems.name) : undefined}>
        <Input id="period-name" maxLength={120} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />
      </FormField>
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>
          {t("periods.allBranches")}
          <span className="block type-caption text-fg-secondary">{t("periods.allBranchesHint")}</span>
        </span>
        <Switch checked={values.allBranches} onCheckedChange={(allBranches) => setValues({ ...values, allBranches })} />
      </label>
    </FormSheet>
  );
}

/*
 * Writes that arrived from an offline device for
 * a day inside a locked period: the accountant
 * looks at each one and marks it handled.
 */
function LockedNotes({
  branchId,
}: {
  branchId: string;
}) {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const canResolve = useCan(POS.periodUpdate);
  const query = useLockedExceptions({ branch_id: branchId || undefined });
  const resolve = useResolveException();
  const [resolving, setResolving] = useState<LockedException | null>(null);
  const rows = query.data ?? [];

  if (query.isPending) return <Skeleton className="h-48 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;

  return (
    <>
      {rows.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-8">
          <EmptyState icon={<CheckCheck aria-hidden="true" className="size-6" />} title={t("periods.noLocked")} description={t("periods.noLockedHint")} />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("periods.lockedWhat")}</TableHead>
                <TableHead>{t("periods.period")}</TableHead>
                <TableHead>{t("common.businessDate")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canResolve && <TableHead>{t("common.actions")}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const done = Boolean(row.resolved_at) || row.status === "resolved";

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      {row.operation ? t(`periods.operations.${row.operation}`, { defaultValue: t("periods.operations.other") }) : "—"}
                      {row.created_at && <p className="type-caption text-fg-secondary">{formatDateTime(row.created_at, language)}</p>}
                    </TableCell>
                    <TableCell><bdi>{row.period_name ?? "—"}</bdi></TableCell>
                    <TableCell>{row.business_date ? formatDay(row.business_date, language) : "—"}</TableCell>
                    <TableCell>
                      <Badge variant={done ? "success" : "warning"}>{t(done ? "periods.resolved" : "periods.open")}</Badge>
                      {row.resolution_note && <p className="type-caption text-fg-secondary"><bdi>{row.resolution_note}</bdi></p>}
                    </TableCell>
                    {canResolve && (
                      <TableCell>
                        {!done && <IconButton variant="ghost" aria-label={t("periods.resolve")} icon={<CheckCheck />} onClick={() => setResolving(row)} />}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {resolving && (
        <ReasonSheet
          title={t("periods.resolve")}
          description={t("periods.resolveHint")}
          label={t("periods.resolution")}
          submitLabel={t("periods.resolve")}
          onClose={() => setResolving(null)}
          onSubmit={async (note) => {
            await resolve.mutateAsync({ id: resolving.id, note });
            toast.success(t("periods.resolvedDone"));
          }}
        />
      )}
    </>
  );
}

/*
 * ==========================================
 * OPERATING PERIODS — /pos/periods (W3 §7)
 * ==========================================
 *
 * A day, week or month of sales that gets
 * closed once every business day in it is closed
 * and no drawer difference is left. A closed
 * period can't take any more shift or cash
 * changes until it's reopened.
 */
export function OperatingPeriodsPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { branches } = useBranchContext();
  const canCreate = useCan(POS.periodUpdate);
  const [branchId, setBranchId] = usePageBranch();
  const [view, setView] = useState<"periods" | "locked">("periods");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const query = usePeriods({ branch_id: branchId || undefined, status: status === "all" ? undefined : status, page, limit: 50 });
  const [creating, setCreating] = useState(false);
  const rows = query.data?.items ?? [];
  const branchName = (id: string | null) => (id ? (branches.find((branch) => branch.id === id)?.name ?? "—") : t("common.allBranches"));

  const switcher = (
    <SegmentedControl aria-label={t("periods.view")} value={view} onValueChange={(value) => setView(value as "periods" | "locked")} options={[{ value: "periods", label: t("periods.periods") }, { value: "locked", label: t("periods.locked") }]} />
  );

  if (view === "locked") {
    return (
      <section className="space-y-5">
        <PageHeader title={t("periods.title")} description={t("periods.lockedDescription")} />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <BranchSelect value={branchId} onChange={setBranchId} />
          {switcher}
        </div>
        <LockedNotes branchId={branchId} />
      </section>
    );
  }

  return (
    <>
      <ListPageTemplate
        title={t("periods.title")}
        description={t("periods.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("periods.add")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <BranchSelect value={branchId} onChange={(id) => { setBranchId(id); setPage(1); }} />
            <div className="w-full sm:max-w-[12rem]">
              <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...(["open", "closed", "reopened"] as const).map((value) => ({ value, label: t(`periods.statuses.${value}`) }))]} />
            </div>
            {switcher}
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={status !== "all"}
        onClearFilters={() => setStatus("all")}
        isEmpty={rows.length === 0}
        empty={{ icon: <CalendarRange aria-hidden="true" className="size-6" />, title: t("periods.empty"), description: t("periods.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, 50), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("periods.period")}</TableHead>
                <TableHead>{t("periods.type")}</TableHead>
                <TableHead>{t("common.branch")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link to={`/pos/periods/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                      <bdi>{row.name || t("tipDist.range", { from: formatDay(row.start_date, language), to: formatDay(row.end_date, language) })}</bdi>
                    </Link>
                    {row.name && <p className="type-caption text-fg-secondary">{t("tipDist.range", { from: formatDay(row.start_date, language), to: formatDay(row.end_date, language) })}</p>}
                  </TableCell>
                  <TableCell>{t(`periods.types.${row.period_type}`)}</TableCell>
                  <TableCell><bdi>{branchName(row.branch_id)}</bdi></TableCell>
                  <TableCell><Badge variant={PERIOD_TONE[row.status] ?? "neutral"}>{t(`periods.statuses.${row.status}`)}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <PeriodSheet branchId={branchId} onClose={() => setCreating(false)} />}
    </>
  );
}
