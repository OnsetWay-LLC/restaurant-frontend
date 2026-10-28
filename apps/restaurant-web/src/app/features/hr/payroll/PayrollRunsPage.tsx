import {
  useState,
} from "react";

import {
  CalendarCheck2,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  Landmark,
  Plus,
  ReceiptText,
  Users,
  Wallet,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  SegmentedControl,
} from "@onsetway/ui";

import {
  formatPay,
  PAY,
  payMonth,
  recentYears,
  RUN_STATUSES,
  RunStatusBadge,
  usePayLocale,
  useRuns,
  type RunStatus,
} from "@onsetway/self-service";

import {
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  NewRunSheet,
} from "./components/NewRunSheet";

const GUIDE = [
  { key: "attendance", icon: <ClipboardCheck />, href: "/attendance/daily" },
  { key: "sheets", icon: <FileSpreadsheet />, href: "/attendance/monthly-sheets" },
  { key: "run", icon: <Wallet />, href: null },
  { key: "approve", icon: <Landmark />, href: null },
  { key: "payslips", icon: <ReceiptText />, href: null },
] as const;

/*
 * The month-end order (HR v1.1 §11), always in
 * view: attendance → monthly sheets → payroll
 * → the accountant approves → payslips.
 */
function MonthEndGuide() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  return (
    <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
      {GUIDE.map((step, index) => {
        const body = (
          <>
            <span
              aria-hidden="true"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4"
            >
              {step.icon}
            </span>
            <span className="min-w-0">
              <span className="block type-caption font-semibold text-fg-muted">{t("guide.step", { number: index + 1 })}</span>
              <span className="block type-body-sm font-semibold text-fg">{t(`guide.${step.key}`)}</span>
              <span className="block type-caption text-fg-secondary">{t(`guide.${step.key}Hint`)}</span>
            </span>
          </>
        );

        return (
          <li key={step.key}>
            {step.href ? (
              <Link
                to={step.href}
                className="flex h-full items-start gap-2.5 rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-brand-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {body}
              </Link>
            ) : (
              <div className="flex h-full items-start gap-2.5 rounded-2xl border border-border bg-surface p-3">{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/*
 * ==========================================
 * PAYROLL RUNS — /hr/payroll
 * ==========================================
 *
 * GET /hr/payroll-runs?year&status
 * (hr.payroll.view): one run a month for all
 * branches — month, status, employees, gross
 * and net. A year and a status tab ("All"
 * first). The run opens its page.
 *
 * "New payroll run" (hr.payroll.create).
 * The month-end order is shown on top, with
 * links to the screens before payroll.
 */
export function PayrollRunsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const canCreate =
    useCan(PAY.create);

  const years =
    recentYears(todayDay());

  const list =
    useListUrlState([
      "status",
      "year",
    ]);

  const year =
    Number(list.filters.year) || years[0];

  const status =
    RUN_STATUSES.find((entry) => entry === list.filters.status) as RunStatus | undefined;

  const query =
    useRuns({ year, status });

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const rows =
    query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("list.title")}
        description={t("list.description")}
        total={query.data ? rows.length : undefined}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("list.new")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="scrollbar-none w-full overflow-x-auto lg:w-auto">
            <div className="min-w-max">
              <SegmentedControl
                aria-label={t("list.statusLabel")}
                dir={i18n.dir()}
                size="sm"
                value={status ?? "all"}
                onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
                options={[
                  { value: "all", label: t("list.all") },
                  ...RUN_STATUSES.map((entry) => ({ value: entry, label: t(`statuses.${entry}`) })),
                ]}
              />
            </div>
          </div>
        }
        summary={
          <div className="space-y-4">
            <MonthEndGuide />
            <div className="w-full sm:max-w-md">
              <SegmentedControl
                aria-label={t("list.year")}
                dir={i18n.dir()}
                size="sm"
                value={String(year)}
                onValueChange={(value) => list.setFilter("year", value === String(years[0]) ? null : value)}
                options={years.map((entry) => ({ value: String(entry), label: new Intl.NumberFormat(locale, { useGrouping: false }).format(entry) }))}
              />
            </div>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(status)}
        onClearFilters={() => list.setFilters({ status: null })}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <CalendarCheck2
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("list.empty", { year }),
          description: canCreate ? t("list.emptyHint") : undefined,
        }}
      >
        <ul className="divide-y divide-table-divider">
          {rows.map((run) => (
            <li key={run.id}>
              <Link
                to={`/hr/payroll/${run.id}`}
                className="group grid gap-3 px-4 py-4 transition-colors hover:bg-surface-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring sm:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))_auto] sm:items-center"
              >
                <span className="min-w-0 space-y-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg group-hover:text-brand-primary">{payMonth(run.period, locale)}</span>
                    <RunStatusBadge status={run.status} />
                  </span>
                  {run.status === "draft" && run.rejectionReason && (
                    <span className="block type-caption text-danger">
                      <bdi>{t("list.returned", { reason: run.rejectionReason })}</bdi>
                    </span>
                  )}
                  {run.status === "draft" && !run.calculatedAt && (
                    <span className="block type-caption text-fg-muted">{t("list.notCalculated")}</span>
                  )}
                </span>
                <span className="flex flex-col">
                  <span className="inline-flex items-center gap-1 type-caption text-fg-muted">
                    <Users
                      aria-hidden="true"
                      className="size-3.5"
                    />
                    {t("list.employees")}
                  </span>
                  <span className="type-body-sm font-semibold tabular-nums text-fg">{run.employeeCount}</span>
                </span>
                <span className="flex flex-col">
                  <span className="type-caption text-fg-muted">{t("totals.gross")}</span>
                  <span className="type-body-sm font-semibold tabular-nums text-fg">{run.calculatedAt ? formatPay(run.totalGross, locale, run.currency) : "—"}</span>
                </span>
                <span className="flex flex-col">
                  <span className="type-caption text-fg-muted">{t("totals.net")}</span>
                  <span className="type-body-sm font-bold tabular-nums text-brand-primary">{run.calculatedAt ? formatPay(run.totalNet, locale, run.currency) : "—"}</span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="hidden size-5 text-fg-muted sm:block rtl:rotate-180"
                />
              </Link>
            </li>
          ))}
        </ul>
      </ListPageTemplate>

      {creating && <NewRunSheet onOpenChange={setCreating} />}
    </>
  );
}
