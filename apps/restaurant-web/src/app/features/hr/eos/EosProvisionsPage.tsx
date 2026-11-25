import {
  useState,
} from "react";

import {
  ArrowUpRight,
  BookOpenText,
  CircleAlert,
  HandCoins,
  Play,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  PAY,
} from "@onsetway/self-service";

import {
  buttonVariants,
  Button,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  SectionCard,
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
  useMoney,
} from "../../../lib/money";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  ACC,
} from "../../accounting/accounting-permissions";

import {
  useMonthLabel,
} from "../../accounting/n7-hooks";

import {
  HR,
} from "../hr-permissions";

import {
  eosMonthProblem,
  eosProblem,
  monthOfDay,
  totalPosted,
  type EosProblem,
  type EosRunResult,
} from "./eos-logic";

import {
  useEmployeeNames,
  useEosProvisions,
  useRunEosProvision,
} from "./eos.api";

const linkClass = "inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline focus-visible:underline";

function EntryLink({
  id,
  label,
}: {
  id: string;
  label: string;
}) {
  const canOpen = useCan(ACC.entryView);

  if (!canOpen) return <span>{label}</span>;

  return (
    <Link to={`/accounting/journal-entries/${id}`} className={linkClass}>
      <BookOpenText aria-hidden="true" className="size-4" />
      {label}
    </Link>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 rounded-input border border-border bg-surface-muted/40 p-3">
      <dt className="type-caption text-fg-secondary">{label}</dt>
      <dd className="type-body font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  );
}

function RunSummary({
  result,
}: {
  result: EosRunResult;
}) {
  const { t } = useTranslation("restaurant/payroll");
  const money = useMoney();
  const monthLabel = useMonthLabel();

  return (
    <div className="mt-4 space-y-3">
      <p className="type-body-sm font-semibold text-fg">{t("eosProvision.result.title", { month: monthLabel(result.period) })}</p>
      <dl className="grid gap-3 sm:grid-cols-3">
        <Stat label={t("eosProvision.result.processed")} value={String(result.processed)} />
        <Stat label={t("eosProvision.result.skipped")} value={String(result.skipped)} />
        <Stat label={t("eosProvision.result.total")} value={money.format(result.totalPosted)} />
      </dl>
      {result.entryIds.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="type-caption text-fg-secondary">{t("eosProvision.result.entries")}</span>
          {result.entryIds.map((id, index) => (
            <EntryLink key={id} id={id} label={t("eosProvision.result.entry", { number: index + 1 })} />
          ))}
        </div>
      ) : (
        <p className="type-caption text-fg-secondary">{t("eosProvision.result.none")}</p>
      )}
    </div>
  );
}

function ProblemBanner({
  problem,
}: {
  problem: EosProblem;
}) {
  const { t } = useTranslation("restaurant/payroll");

  return (
    <InfoBanner
      className="mt-4"
      tone="danger"
      icon={<CircleAlert />}
      title={t(`eosProvision.errors.${problem.code}.title`)}
      description={t(`eosProvision.errors.${problem.code}.description`)}
      action={
        problem.fixHref ? (
          <Link to={problem.fixHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
            {t("eosProvision.errors.ACCOUNT_MAPPING_MISSING.action")}
            <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
          </Link>
        ) : undefined
      }
    />
  );
}

/*
 * ==========================================
 * END-OF-SERVICE PROVISION — /hr/eos-provisions
 * ==========================================
 *
 * Contract 2026-11 §H: pick a month (this one
 * or earlier), "Run provision" (confirm) →
 * processed / skipped / total posted and the
 * entries; below, that month's rows (employee
 * name, required at month end, booked before,
 * posted now, entry). Running the same month
 * again skips the employees already done.
 */
export function EosProvisionsPage() {
  const { t } = useTranslation("restaurant/payroll");
  const canRun = useCan(PAY.approve);
  const canSeeNames = useCan(HR.employeeView);
  const showError = useErrorToast();
  const money = useMoney();
  const monthLabel = useMonthLabel();
  const [today] = useState(() => todayDay());
  const [month, setMonth] = useState(() => monthOfDay(todayDay()));
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<EosRunResult | null>(null);
  const [problem, setProblem] = useState<EosProblem | null>(null);
  const [runKey, setRunKey] = useState(createIdempotencyKey);
  const monthProblem = eosMonthProblem(month, today);
  const query = useEosProvisions(month, !monthProblem);
  const names = useEmployeeNames(canSeeNames);
  const runner = useRunEosProvision();
  const rows = query.data ?? [];

  const nameOf = (id: string) => names.data?.get(id) ?? t("eosProvision.unknownEmployee");

  const run = async () => {
    try {
      const outcome = await runner.mutateAsync({ period: month, key: runKey });

      setResult(outcome);
      setProblem(null);
      setRunKey(createIdempotencyKey());
      toast.success(t("eosProvision.done", { month: monthLabel(outcome.period) }));
    } catch (failure) {
      const known = eosProblem(failure);

      setResult(null);
      setProblem(known);
      if (!known) showError(failure);
      if (!shouldKeepIdempotencyKey(failure)) setRunKey(createIdempotencyKey());
    } finally {
      setConfirming(false);
    }
  };

  const changeMonth = (value: string) => {
    setMonth(value);
    setResult(null);
    setProblem(null);
  };

  return (
    <>
      <ListPageTemplate
        title={t("eosProvision.title")}
        description={t("eosProvision.description")}
        guide="hr/eos-provisions"
        total={query.data ? rows.length : undefined}
        summary={
          <SectionCard title={t("eosProvision.monthCard")} icon={<HandCoins aria-hidden="true" className="size-4" />}>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <FormField id="eos-month" label={t("eosProvision.month")} required error={monthProblem ? t(`eosProvision.monthErrors.${monthProblem}`) : undefined} className="gap-1 sm:w-48">
                <Input id="eos-month" type="month" dir="ltr" max={monthOfDay(today)} value={month} onChange={(event) => changeMonth(event.target.value)} />
              </FormField>
              {canRun && (
                <Button disabled={Boolean(monthProblem) || runner.isPending} onClick={() => setConfirming(true)}>
                  <Play aria-hidden="true" className="size-4" />
                  {t("eosProvision.run")}
                </Button>
              )}
            </div>
            <p className="mt-3 type-caption text-fg-secondary">{t("eosProvision.accountsHint")}</p>
            {problem && <ProblemBanner problem={problem} />}
            {result && <RunSummary result={result} />}
          </SectionCard>
        }
        status={monthProblem ? "ready" : query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={rows.length === 0}
        empty={{
          icon: <HandCoins aria-hidden="true" className="size-6" />,
          title: monthProblem ? t(`eosProvision.monthErrors.${monthProblem}`) : t("eosProvision.empty", { month: monthLabel(month) }),
          description: !monthProblem && canRun ? t("eosProvision.emptyHint") : undefined,
        }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("eosProvision.columns.employee")}</TableHead>
                <TableHead>{t("eosProvision.columns.required")}</TableHead>
                <TableHead>{t("eosProvision.columns.bookedBefore")}</TableHead>
                <TableHead>{t("eosProvision.columns.posted")}</TableHead>
                <TableHead>{t("eosProvision.columns.entry")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={`${row.employeeId}-${index}`}>
                  <TableCell className="font-medium"><bdi>{nameOf(row.employeeId)}</bdi></TableCell>
                  <TableCell className="tabular-nums">{money.format(row.required)}</TableCell>
                  <TableCell className="tabular-nums">{money.format(row.bookedBefore)}</TableCell>
                  <TableCell className="tabular-nums font-semibold">{money.format(row.posted)}</TableCell>
                  <TableCell>{row.entryId ? <EntryLink id={row.entryId} label={t("eosProvision.openEntry")} /> : "—"}</TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell className="font-semibold">{t("eosProvision.total")}</TableCell>
                <TableCell />
                <TableCell />
                <TableCell className="tabular-nums font-bold">{money.format(totalPosted(rows))}</TableCell>
                <TableCell />
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {confirming && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setConfirming(false)}
          title={t("eosProvision.confirmTitle", { month: monthLabel(month) })}
          description={t("eosProvision.confirmDescription")}
          cancelLabel={t("eosProvision.cancel")}
          confirmLabel={t("eosProvision.confirm")}
          confirmLoadingLabel={t("eosProvision.running")}
          onConfirm={run}
        />
      )}
    </>
  );
}
