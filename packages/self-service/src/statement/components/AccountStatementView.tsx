import {
  useState,
} from "react";

import type {
  UseQueryResult,
} from "@tanstack/react-query";

import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  FileText,
  HandCoins,
  ReceiptText,
  Wallet,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  Badge,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  Skeleton,
  StatTile,
} from "@onsetway/ui";

import {
  formatPay,
  payMonth,
  usePayLocale,
} from "../../payroll/components/payroll-ui";

import {
  isRangeBackwards,
} from "../statement-logic";

import {
  useEmployeeStatement,
  useMyStatement,
} from "../statement.queries";

import type {
  AccountStatement,
  StatementLine,
  StatementLineType,
  StatementRange,
} from "../statement.types";

/*
 * ==========================================
 * ACCOUNT STATEMENT (weekly edits v2 §4)
 * ==========================================
 *
 * The same screen in the employee's file
 * (HR, hr.payroll.view) and in «My account»
 * (the employee themself):
 *
 * - a date range (from: optional = since the
 *   start; to: today by default)
 * - the two balances at the end: salary we
 *   owe them, advance they owe us
 * - every movement in date order with both
 *   running balances; a payslip opens its
 *   breakdown, the net first
 * - voucher lines (payments to / from the
 *   employee) are shown when the server sends
 *   them; it doesn't yet (accounting vouchers
 *   aren't open)
 */
const TYPE_ICON: Record<StatementLineType, typeof ReceiptText> = {
  payslip: ReceiptText,
  advance: HandCoins,
  voucher: FileText,
};

function Change({
  value,
  money,
}: {
  value: number;
  money: (value: number) => string;
}) {
  if (value === 0) {
    return <span className="text-fg-muted">—</span>;
  }

  return (
    <span className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${value > 0 ? "text-success" : "text-danger"}`}>
      {value > 0 ? (
        <ArrowUpRight
          aria-hidden="true"
          className="size-3.5"
        />
      ) : (
        <ArrowDownLeft
          aria-hidden="true"
          className="size-3.5"
        />
      )}
      <span dir="ltr">{money(Math.abs(value))}</span>
    </span>
  );
}

function LineRow({
  line,
  money,
}: {
  line: StatementLine;
  money: (value: number) => string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const [
    open,
    setOpen,
  ] =
    useState(false);

  const Icon =
    TYPE_ICON[line.type];

  const slip =
    line.payslip;

  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-start gap-3">
        <span
          aria-hidden="true"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-primary [&>svg]:size-4"
        >
          <Icon />
        </span>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-fg">
              {slip?.period ? t("statement.payslipOf", { month: payMonth(slip.period, locale) }) : (line.description ?? t(`statement.types.${line.type}`))}
            </span>
            <Badge variant="neutral">{t(`statement.types.${line.type}`)}</Badge>
          </p>
          <p className="type-caption text-fg-muted">
            {formatDay(line.date, locale, { day: "numeric", month: "long", year: "numeric" })}
            {line.reference && (
              <>
                {" · "}
                <span dir="ltr">{line.reference}</span>
              </>
            )}
          </p>
          {/* a payslip's title is its month, so its note shows here; other lines use it as the title */}
          {slip && line.description && <p className="mt-0.5 type-caption text-fg-secondary">{line.description}</p>}
        </div>

        {/* own row under the title on phones, beside it from sm up */}
        <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-0.5 ps-12 type-caption sm:w-auto sm:ps-0 sm:text-end">
          <dt className="text-fg-muted">{t("statement.salary")}</dt>
          <dt className="text-fg-muted">{t("statement.advance")}</dt>
          <dd>
            <Change
              value={line.salaryChange}
              money={money}
            />
          </dd>
          <dd>
            <Change
              value={line.advanceChange}
              money={money}
            />
          </dd>
          <dd className="text-fg-muted tabular-nums">
            {t("statement.balanceShort")}{" "}
            <span dir="ltr">{money(line.salaryBalance)}</span>
          </dd>
          <dd className="text-fg-muted tabular-nums">
            {t("statement.balanceShort")}{" "}
            <span dir="ltr">{money(line.advanceBalance)}</span>
          </dd>
        </dl>
      </div>

      {slip && (
        <div className="mt-2 ps-12">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="inline-flex items-center gap-1 type-caption font-semibold text-brand-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {open ? t("statement.hideBreakdown") : t("statement.showBreakdown")}
            <ChevronDown
              aria-hidden="true"
              className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`}
            />
          </button>

          {open && (
            <dl className="mt-2 grid max-w-md gap-1.5 rounded-card border border-border bg-surface-muted/40 p-3 type-caption">
              {(
                [
                  ["net", slip.net, true],
                  ["gross", slip.gross, false],
                  ["attendanceDeduction", -slip.attendanceDeduction, false],
                  ["penalty", -slip.penalty, false],
                  ["socialSecurity", -slip.socialSecurity, false],
                  ["advanceInstallment", -slip.advanceInstallment, false],
                ] as const
              ).map(([key, value, strong]) => (
                <div
                  key={key}
                  className={`flex items-center justify-between gap-3 ${strong ? "border-b border-border pb-1.5 font-semibold text-fg" : "text-fg-secondary"}`}
                >
                  <dt>{t(`statement.slip.${key}`)}</dt>
                  <dd
                    dir="ltr"
                    className="tabular-nums"
                  >
                    {value === 0 ? "—" : money(value)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </li>
  );
}

function StatementBody({
  statement,
  mine,
}: {
  statement: AccountStatement;
  mine: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const money = (value: number) =>
    formatPay(value, locale, statement.currency);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile
          tone={statement.closing.salaryOwed > 0 ? "success" : "neutral"}
          icon={<Wallet />}
          label={t(mine ? "statement.mine.salaryOwed" : "statement.salaryOwed")}
          value={<span dir="ltr">{money(statement.closing.salaryOwed)}</span>}
        />
        <StatTile
          tone={statement.closing.advanceOwed > 0 ? "warning" : "neutral"}
          icon={<HandCoins />}
          label={t(mine ? "statement.mine.advanceOwed" : "statement.advanceOwed")}
          value={<span dir="ltr">{money(statement.closing.advanceOwed)}</span>}
        />
      </div>

      <p className="type-caption text-fg-muted">
        {t("statement.opening", {
          salary: money(statement.opening.salaryOwed),
          advance: money(statement.opening.advanceOwed),
        })}
      </p>

      <dl className="grid grid-cols-2 gap-3 rounded-card border border-border bg-surface p-3 sm:grid-cols-4">
        {(
          [
            ["netSalary", statement.totals.netSalary],
            ["salaryPaid", statement.totals.salaryPaid],
            ["advancesGiven", statement.totals.advancesGiven],
            ["advancesRecovered", statement.totals.advancesRecovered],
          ] as const
        ).map(([key, value]) => (
          <div key={key}>
            <dt className="type-caption text-fg-muted">{t(`statement.totals.${key}`)}</dt>
            <dd
              dir="ltr"
              className="text-start font-semibold tabular-nums text-fg rtl:text-end"
            >
              {money(value)}
            </dd>
          </div>
        ))}
      </dl>

      {statement.lines.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={
              <ReceiptText
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("statement.empty")}
            description={t("statement.emptyHint")}
          />
        </div>
      ) : (
        <ul
          aria-label={t("statement.linesLabel")}
          className="divide-y divide-border rounded-card border border-border bg-surface"
        >
          {statement.lines.map((line) => (
            <LineRow
              key={line.key}
              line={line}
              money={money}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

export function AccountStatementView({
  query,
  range,
  onRangeChange,
  idPrefix,
  mine = false,
}: {
  query: UseQueryResult<AccountStatement>;
  range: StatementRange;
  onRangeChange: (range: StatementRange) => void;
  idPrefix: string;

  /*
   * The employee reading their own statement
   * (labels speak to them).
   */
  mine?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const backwards =
    isRangeBackwards(range);

  const code =
    query.isError ? toApiError(query.error).code : null;

  const notLinked =
    code === "EMPLOYEE_PROFILE_NOT_FOUND";

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:max-w-xl sm:grid-cols-2">
        <FormField
          id={`${idPrefix}-from`}
          label={t("statement.from")}
          description={t("statement.fromHint")}
        >
          <Input
            id={`${idPrefix}-from`}
            type="date"
            value={range.from}
            onChange={(event) => onRangeChange({ ...range, from: event.target.value })}
          />
        </FormField>
        <FormField
          id={`${idPrefix}-to`}
          label={t("statement.to")}
          description={t("statement.toHint")}
          error={backwards ? tErrors("server.INVALID_DATE_RANGE") : undefined}
        >
          <Input
            id={`${idPrefix}-to`}
            type="date"
            value={range.to}
            onChange={(event) => onRangeChange({ ...range, to: event.target.value })}
          />
        </FormField>
      </div>

      {backwards ? null : query.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : notLinked ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={
              <Wallet
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("mine.notLinked")}
            description={t("mine.notLinkedHint")}
          />
        </div>
      ) : code === "INVALID_DATE_RANGE" ? (
        <InfoBanner
          tone="warning"
          title={tErrors("server.INVALID_DATE_RANGE")}
        />
      ) : query.isError || !query.data ? (
        <ErrorState
          title={t("statement.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("statement.retry")}
        />
      ) : (
        <StatementBody
          statement={query.data}
          mine={mine}
        />
      )}
    </div>
  );
}

const ALL_TIME: StatementRange = { from: "", to: "" };

/*
 * The employee's file (HR).
 */
export function EmployeeStatementPanel({
  employeeId,
}: {
  employeeId: string;
}) {
  const [
    range,
    setRange,
  ] =
    useState<StatementRange>(ALL_TIME);

  const query =
    useEmployeeStatement(employeeId, range);

  return (
    <AccountStatementView
      query={query}
      range={range}
      onRangeChange={setRange}
      idPrefix="statement"
    />
  );
}

/*
 * «My account» (the employee themself).
 */
export function MyStatementPanel() {
  const [
    range,
    setRange,
  ] =
    useState<StatementRange>(ALL_TIME);

  const query =
    useMyStatement(range);

  return (
    <AccountStatementView
      query={query}
      range={range}
      onRangeChange={setRange}
      idPrefix="my-statement"
      mine
    />
  );
}
