import {
  useState,
} from "react";

import {
  ArrowUpRight,
  TriangleAlert,
  Users,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  ErrorState,
  Pagination,
  SearchBar,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  StatusBadge,
} from "@onsetway/ui";

import {
  ADV,
  componentSource,
  DISC,
  formatPay,
  PayBreakdown,
  payMonth,
  usePayLocale,
  useRunLines,
  WARNING_TONE,
  type PayComponent,
  type PayrollLine,
  type PayrollRun,
  type PayrollWarning,
} from "@onsetway/self-service";

import {
  useDebouncedValue,
} from "../../../../lib/use-debounced-value";

import {
  BranchFilter,
} from "../../../attendance/components/attendance-ui";


const PAGE_SIZE = 25;

export function WarningBadge({
  code,
}: {
  code: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const tone =
    WARNING_TONE[code as PayrollWarning] ?? "warning";

  return (
    <StatusBadge status={tone === "danger" ? "error" : tone === "info" ? "info" : "pending"}>
      {t(`warnings.${code}.short`, { defaultValue: code })}
    </StatusBadge>
  );
}

/*
 * One employee's salary for the month, every
 * part of it; a bonus / penalty opens the
 * disciplinary actions of the month, an
 * advance installment the employee's
 * advances.
 */
function LineSheet({
  line,
  run,
  onOpenChange,
}: {
  line: PayrollLine;
  run: PayrollRun;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const canDiscipline =
    useCan(DISC.view);

  const canAdvances =
    useCan(ADV.view);

  const link = (component: PayComponent) => {
    const source =
      componentSource(component.code);

    const to =
      source === "discipline" && canDiscipline
        ? `/hr/disciplinary-actions?status=approved&period=${run.period}`
        : source === "advance" && canAdvances
          ? `/hr/employees/${line.employeeId}?tab=advances`
          : null;

    if (!to) return null;

    return (
      <Link
        to={to}
        className="ms-2 inline-flex items-center gap-0.5 type-caption font-semibold text-brand-primary hover:underline"
      >
        {t("line.source")}
        <ArrowUpRight
          aria-hidden="true"
          className="size-3 rtl:-scale-x-100"
        />
      </Link>
    );
  };

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={line.employeeName}
        description={`${line.employeeCode} · ${payMonth(run.period, locale)}`}
        closeLabel={t("decide.close")}
      >
        <SheetBody className="space-y-4">
          {line.warnings.length > 0 && (
            <ul className="space-y-2">
              {line.warnings.map((code) => (
                <li
                  key={code}
                  className="flex items-start gap-2 rounded-2xl border border-warning/30 bg-warning/5 px-3 py-2.5 type-body-sm text-fg"
                >
                  <TriangleAlert
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-warning"
                  />
                  {t(`warnings.${code}.long`, { defaultValue: code })}
                </li>
              ))}
            </ul>
          )}

          <PayBreakdown
            line={line}
            currency={run.currency}
            renderExtra={link}
          />

          <dl className="grid gap-1 rounded-2xl border border-border p-4 type-body-sm">
            <dt className="type-caption text-fg-muted">{t("line.bank")}</dt>
            <dd className="text-fg">
              {line.bankIban ? (
                <>
                  <span>{line.bankName ?? "—"}</span>
                  <bdi
                    dir="ltr"
                    className="ms-2 font-mono type-caption text-fg-secondary"
                  >
                    {line.bankIban}
                  </bdi>
                </>
              ) : (
                <Link
                  to={`/hr/employees/${line.employeeId}?tab=pay`}
                  className="font-semibold text-warning hover:underline"
                >
                  {t("line.noIban")}
                </Link>
              )}
            </dd>
          </dl>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/*
 * ==========================================
 * THE RUN'S EMPLOYEES
 * ==========================================
 *
 * GET /hr/payroll-runs/:id/lines?branch_id&
 * search&page&limit: one row per employee —
 * payable days, gross, social security,
 * advance installments, net, warnings. A row
 * opens the employee's whole salary.
 */
export function RunLines({
  run,
}: {
  run: PayrollRun;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const locale =
    usePayLocale();

  const [
    branch,
    setBranch,
  ] =
    useState<string | null>(null);

  const [
    search,
    setSearch,
  ] =
    useState("");

  const [
    page,
    setPage,
  ] =
    useState(1);

  const [
    open,
    setOpen,
  ] =
    useState<PayrollLine | null>(null);

  const debounced =
    useDebouncedValue(search.trim());

  const query =
    useRunLines(run.id, { branchId: branch ?? undefined, search: debounced, page, limit: PAGE_SIZE }, Boolean(run.calculatedAt));

  const rows =
    query.data?.items ?? [];

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  const money = (value: number) =>
    formatPay(value, locale, run.currency);

  if (!run.calculatedAt) {
    return (
      <div className="rounded-card border border-border bg-surface">
        <EmptyState
          icon={
            <Users
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("lines.notCalculated")}
          description={t("lines.notCalculatedHint")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <SearchBar
          value={search}
          onValueChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder={t("lines.search")}
          searchLabel={t("lines.search")}
          clearLabel={t("lines.clear")}
        />
        <BranchFilter
          value={branch}
          onChange={(next) => {
            setBranch(next);
            setPage(1);
          }}
        />
      </div>

      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
        {query.isPending ? (
          <Skeleton className="h-48 w-full" />
        ) : query.isError ? (
          <ErrorState
            title={t("lines.error")}
            onRetry={() => {
              void query.refetch();
            }}
            retryLabel={t("lines.retry")}
          />
        ) : rows.length === 0 ? (
          <EmptyState title={t("lines.empty")} />
        ) : (
          <div className="overflow-x-auto">
            <table className={`w-full min-w-[52rem] type-body-sm ${query.isPlaceholderData ? "opacity-60" : ""}`}>
              <thead className="bg-surface-muted/60 type-caption text-fg-secondary">
                <tr>
                  <th className="px-4 py-2.5 text-start font-semibold">{t("lines.employee")}</th>
                  <th className="px-3 py-2.5 text-end font-semibold">{t("lines.days")}</th>
                  <th className="px-3 py-2.5 text-end font-semibold">{t("lines.gross")}</th>
                  <th className="px-3 py-2.5 text-end font-semibold">{t("lines.employeeSs")}</th>
                  <th className="px-3 py-2.5 text-end font-semibold">{t("lines.advances")}</th>
                  <th className="px-3 py-2.5 text-end font-semibold">{t("lines.net")}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{t("lines.warnings")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-table-divider">
                {rows.map((line) => (
                  <tr
                    key={line.id}
                    tabIndex={0}
                    onClick={() => setOpen(line)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setOpen(line);
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-surface-muted/50 focus-visible:bg-surface-muted/50 focus-visible:outline-none"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-fg">
                        <bdi>{line.employeeName}</bdi>
                      </p>
                      <p className="type-caption text-fg-muted">
                        <bdi>{line.employeeCode}</bdi>
                      </p>
                    </td>
                    <td className="px-3 py-3 text-end tabular-nums">{new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(line.payableDays)}</td>
                    <td className="px-3 py-3 text-end tabular-nums">{money(line.gross)}</td>
                    <td className="px-3 py-3 text-end tabular-nums text-fg-secondary">{money(line.employeeSs)}</td>
                    <td className="px-3 py-3 text-end tabular-nums text-fg-secondary">{line.advances > 0 ? money(line.advances) : "—"}</td>
                    <td className={`px-3 py-3 text-end font-bold tabular-nums ${line.net < 0 ? "text-danger" : "text-fg"}`}>{money(line.net)}</td>
                    <td className="px-4 py-3">
                      <span className="flex flex-wrap gap-1">
                        {line.warnings.map((code) => (
                          <WarningBadge
                            key={code}
                            code={code}
                          />
                        ))}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pageCount > 1 && (
        <div className="flex justify-center">
          <Pagination
            page={Math.min(page, pageCount)}
            pageCount={pageCount}
            onPageChange={setPage}
            previousLabel={tCommon("composite.previous")}
            nextLabel={tCommon("composite.next")}
            statusLabel={tCommon("composite.paginationStatus", { page, pageCount })}
            getPageLabel={(value) => tCommon("composite.goToPage", { page: value })}
            ariaLabel={tCommon("composite.paginationStatus", { page, pageCount })}
          />
        </div>
      )}

      {open && (
        <LineSheet
          line={open}
          run={run}
          onOpenChange={(value) => {
            if (!value) setOpen(null);
          }}
        />
      )}
    </div>
  );
}
