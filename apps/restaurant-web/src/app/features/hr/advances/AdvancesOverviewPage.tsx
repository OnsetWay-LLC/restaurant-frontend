import {
  AlarmClock,
  CalendarClock,
  HandCoins,
  ListChecks,
  UsersRound,
  Wallet,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Skeleton,
  StatTile,
  StatusBadge,
} from "@onsetway/ui";

import {
  AdvanceStatusBadge,
  formatAdvanceAmount,
  monthText,
} from "@onsetway/self-service";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  BranchFilter,
  DayRangeFields,
} from "../../attendance/components/attendance-ui";

import {
  overdueTone,
} from "./advance-admin-logic";

import {
  useAdvanceDashboard,
  useOverdueInstallments,
} from "./advance-admin.queries";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * ADVANCES FOLLOW-UP — /hr/advances-overview
 * ==========================================
 *
 * W3 §3 (hr.advance.view):
 *
 * - GET /employee-advances/dashboard: what's
 *   owed (advances, employees, balance), late
 *   installments, due this month, a count per
 *   status — by branch and dates
 * - GET /employee-advances/overdue: every late
 *   installment (its month passed without a
 *   full deduction), the longest-late in red;
 *   the request number opens the advance
 */
export function AdvancesOverviewPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const list =
    useListUrlState([
      "branch",
      "from",
      "to",
    ]);

  const branchId =
    list.filters.branch ?? undefined;

  const dashboard =
    useAdvanceDashboard({
      branchId,
      dateFrom: list.filters.from ?? undefined,
      dateTo: list.filters.to ?? undefined,
    });

  const overdue =
    useOverdueInstallments({
      branchId,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const money = (value: number) =>
    formatAdvanceAmount(value, locale);

  const data =
    dashboard.data;

  const rows =
    overdue.data?.items ?? [];

  const total =
    overdue.data?.total ?? 0;

  const pageCount =
    Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <ListPageTemplate
      title={t("overview.title")}
      description={t("overview.description")}
      summary={
        <div className="space-y-4">
          <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <BranchFilter
              value={list.filters.branch}
              onChange={(next) => list.setFilter("branch", next)}
            />
            <DayRangeFields
              from={list.filters.from ?? ""}
              to={list.filters.to ?? ""}
              onChange={(range) => list.setFilters({ from: range.from || null, to: range.to || null })}
            />
          </div>

          {dashboard.isPending ? (
            <Skeleton className="h-28 w-full rounded-[1.25rem]" />
          ) : data ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatTile
                  icon={<HandCoins />}
                  label={t("overview.outstanding")}
                  value={t("overview.advancesCount", { count: data.outstanding.advances })}
                />
                <StatTile
                  icon={<UsersRound />}
                  label={t("overview.debtors")}
                  value={data.outstanding.employees}
                />
                <StatTile
                  tone={data.outstanding.balance > 0 ? "warning" : "neutral"}
                  icon={<Wallet />}
                  label={t("overview.balance")}
                  value={money(data.outstanding.balance)}
                />
                <StatTile
                  tone="info"
                  icon={<CalendarClock />}
                  label={t("overview.dueThisMonth")}
                  value={
                    <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
                      <span className="tabular-nums">{money(data.dueThisMonth.amount)}</span>
                      {data.dueThisMonth.installments !== null && (
                        <span className="type-caption font-medium text-fg-muted">{t("overview.installmentsCount", { count: data.dueThisMonth.installments })}</span>
                      )}
                    </span>
                  }
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <StatTile
                  tone={data.overdue.installments > 0 ? "danger" : "success"}
                  icon={<AlarmClock />}
                  label={t("overview.overdueInstallments")}
                  value={data.overdue.installments}
                />
                <StatTile
                  tone={data.overdue.employees > 0 ? "danger" : "neutral"}
                  icon={<UsersRound />}
                  label={t("overview.overdueEmployees")}
                  value={data.overdue.employees}
                />
                <StatTile
                  tone={data.overdue.amount > 0 ? "danger" : "neutral"}
                  icon={<Wallet />}
                  label={t("overview.overdueAmount")}
                  value={money(data.overdue.amount)}
                />
              </div>

              {data.byStatus.length > 0 && (
                <section className="space-y-2">
                  <h3 className="inline-flex items-center gap-1.5 type-label text-fg">
                    <ListChecks
                      aria-hidden="true"
                      className="size-4 text-fg-muted"
                    />
                    {t("overview.byStatus")}
                  </h3>
                  <ul className="flex flex-wrap gap-2">
                    {data.byStatus.map((row) => (
                      <li
                        key={row.status}
                        className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-2 py-1 type-caption"
                      >
                        <AdvanceStatusBadge status={row.status} />
                        <span className="font-semibold tabular-nums text-fg">{row.count}</span>
                        {row.amount !== null && <span className="tabular-nums text-fg-muted">{money(row.amount)}</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : null}
        </div>
      }
      total={overdue.data ? total : undefined}
      status={overdue.isPending ? "loading" : overdue.isError ? "error" : "ready"}
      error={overdue.error}
      onRetry={() => {
        void overdue.refetch();
        void dashboard.refetch();
      }}
      isFiltered={Boolean(list.filters.branch)}
      onClearFilters={() => list.setFilters({ branch: null, from: null, to: null })}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <AlarmClock
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("overview.noOverdue"),
        description: t("overview.noOverdueHint"),
      }}
      pagination={{
        page: Math.min(list.page, pageCount),
        pageCount,
        onPageChange: list.setPage,
      }}
    >
      <div className="space-y-2 p-3">
        <h3 className="inline-flex items-center gap-1.5 px-1 type-label text-fg">
          <AlarmClock
            aria-hidden="true"
            className="size-4 text-danger"
          />
          {t("overview.overdueTitle")}
        </h3>
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[44rem] text-start type-body-sm">
            <thead className="bg-surface-muted/60 type-caption text-fg-secondary">
              <tr>
                <th className="px-3 py-2 text-start font-semibold">{t("overview.columns.advance")}</th>
                <th className="px-3 py-2 text-start font-semibold">{t("overview.columns.installment")}</th>
                <th className="px-3 py-2 text-end font-semibold">{t("installments.expected")}</th>
                <th className="px-3 py-2 text-end font-semibold">{t("installments.paid")}</th>
                <th className="px-3 py-2 text-end font-semibold">{t("installments.left")}</th>
                <th className="px-3 py-2 text-start font-semibold">{t("overview.columns.late")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-table-divider">
              {rows.map((row) => (
                <tr
                  key={row.lineId}
                  className={overdueTone(row.monthsOverdue) === "danger" ? "bg-danger/5" : "bg-warning/5"}
                >
                  <td className="px-3 py-2.5">
                    <Link
                      to={`/hr/advances/${row.advanceId}?tab=installments`}
                      className="block font-medium text-fg hover:text-brand-primary"
                    >
                      <bdi>{row.employeeName}</bdi>
                    </Link>
                    <bdi
                      dir="ltr"
                      className="font-mono type-caption text-fg-muted"
                    >
                      {row.number}
                    </bdi>
                  </td>
                  <td className="px-3 py-2.5 text-fg">
                    <span className="me-2 tabular-nums text-fg-muted">{row.installmentNumber}.</span>
                    {row.month ? monthText(row.month, locale) : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums">{money(row.expected)}</td>
                  <td className="px-3 py-2.5 text-end tabular-nums text-success">{row.paid > 0 ? money(row.paid) : "—"}</td>
                  <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-danger">{money(row.outstanding)}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={overdueTone(row.monthsOverdue) === "danger" ? "error" : "warning"}>
                      {t("overview.monthsLate", { count: row.monthsOverdue })}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ListPageTemplate>
  );
}
