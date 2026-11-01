import {
  type ReactNode,
} from "react";

import {
  CheckCircle2,
  FileBarChart,
  Link2Off,
  Scale,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
  Collapsible,
  Combobox,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  Amount,
} from "../components/accounting-ui";

import {
  BookPicker,
} from "../components/book-picker";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  statementDates,
  statementReady,
  STATEMENTS,
  useStatement,
  type BalanceSheet,
  type CashFlow,
  type EquityChanges,
  type IncomeStatement,
  type StatementKind,
  type StatementParams,
  type StatementSection,
  type TaxReport,
} from "./statements.api";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

/*
 * ==========================================
 * FINANCIAL STATEMENTS — /accounting/statements
 * ==========================================
 *
 * §13, one book (+ optional branch tag):
 *   Income · Balance sheet · Changes in equity
 *   · Cash flow · Sales tax (from the ledger)
 * Tab, dates, branch and "hide zero" in the
 * address. Each section folds its categories
 * (level 3) open to their accounts (level 4).
 *
 * Warnings the statements carry:
 * - balance sheet not balanced → red
 * - cash flow: accounts with no cash-flow
 *   class (→ chart of accounts), a difference
 * - sales tax: tax accounts not mapped
 */
export function FinancialStatementsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const list =
    useListUrlState(["tab", "from", "to", "asof", "branch", "zero"]);

  const tab: StatementKind =
    (STATEMENTS as readonly string[]).includes(list.filters.tab ?? "") ? (list.filters.tab as StatementKind) : "income";

  const {
    branches,
  } =
    useBranchContext();

  const {
    books,
    book,
    bookId,
    openBooks,
    setBook,
  } =
    useBookParam();

  const params: StatementParams = {
    bookId,
    branchId: list.filters.branch,
    from: list.filters.from,
    to: list.filters.to,
    asOf: list.filters.asof,
    hideZero: list.filters.zero === "1",
  };

  const dates =
    statementDates(tab);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("statements.title")}
        description={t("statements.description")}
      />

      <Tabs
        dir={i18n.dir()}
        value={tab}
        onValueChange={(value) => list.setFilter("tab", value === "income" ? null : value)}
      >
        <TabsList aria-label={t("statements.title")}>
          {STATEMENTS.map((kind) => (
            <TabsTrigger
              key={kind}
              value={kind}
            >
              {t(`statements.tabs.${kind}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <BookPicker
        id="statements-book"
        books={openBooks}
        value={book}
        onChange={setBook}
      />

      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4">
        {dates === "as-of" ? (
          <DateField
            id="statements-asof"
            label={t("statements.asOf")}
            value={list.filters.asof ?? ""}
            onChange={(value) => list.setFilter("asof", value || null)}
          />
        ) : (
          <>
            <DateField
              id="statements-from"
              label={t("reports.from")}
              required={dates === "required-range"}
              value={list.filters.from ?? ""}
              onChange={(value) => list.setFilter("from", value || null)}
            />
            <DateField
              id="statements-to"
              label={t("reports.to")}
              required={dates === "required-range"}
              value={list.filters.to ?? ""}
              onChange={(value) => list.setFilter("to", value || null)}
            />
          </>
        )}
        <FormField
          id="statements-branch"
          label={t("statements.branchTag")}
          description={t("statements.branchTagHint")}
          className="gap-1"
        >
          <Combobox
            id="statements-branch"
            value={list.filters.branch ?? ""}
            onValueChange={(value) => list.setFilter("branch", value || null)}
            options={[{ value: "", label: t("reports.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
            placeholder={t("reports.allBranches")}
            emptyLabel={t("common.noMatches")}
          />
        </FormField>
        {tab !== "tax" && tab !== "equity" && (
          <label className="flex items-center justify-between gap-3 self-end rounded-input border border-border px-3 py-2.5">
            <span className="type-body-sm text-fg">{t("trial.hideZero")}</span>
            <Switch
              checked={list.filters.zero === "1"}
              onCheckedChange={(checked) => list.setFilter("zero", checked ? "1" : null)}
            />
          </label>
        )}
      </div>

      {!statementReady(tab, params) ? (
        <div className="rounded-card border border-dashed border-border bg-surface py-12">
          <EmptyState
            icon={
              <FileBarChart
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("statements.pickDates")}
            description={t("statements.pickDatesHint")}
          />
        </div>
      ) : (
        <StatementView
          key={tab}
          kind={tab}
          params={params}
          enabled={!books.isPending && Boolean(bookId)}
        />
      )}
    </section>
  );
}

function DateField({
  id,
  label,
  value,
  required,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <FormField
      id={id}
      label={label}
      required={required}
      className="gap-1"
    >
      <Input
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormField>
  );
}

function StatementView({
  kind,
  params,
  enabled,
}: {
  kind: StatementKind;
  params: StatementParams;
  enabled: boolean;
}) {
  const query =
    useStatement(kind, params, enabled);

  if (query.isPending) {
    return <Skeleton className="h-80 rounded-card" />;
  }

  if (query.isError || !query.data) {
    return (
      <AccountingLoadError
  error={query.error}
  onRetry={() => {
            void query.refetch();
          }}
/>
    );
  }

  return (
    <div
      className={`space-y-4 transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}
      aria-busy={query.isFetching}
    >
      {kind === "income" && <Income data={query.data as IncomeStatement} />}
      {kind === "balance" && <Balance data={query.data as BalanceSheet} />}
      {kind === "equity" && <Equity data={query.data as EquityChanges} />}
      {kind === "cash" && <Cash data={query.data as CashFlow} />}
      {kind === "tax" && <Tax data={query.data as TaxReport} />}
    </div>
  );
}

/*
 * A section: its total, then each category
 * folding open to its accounts.
 */
function Section({
  section,
}: {
  section: StatementSection;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <section className="rounded-card border border-border bg-surface">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h3 className="type-body-sm font-semibold text-fg">{t(`statements.sections.${section.key}`, { defaultValue: section.label })}</h3>
        <Amount
          value={section.total}
          strong
        />
      </header>
      {section.groups.length === 0 ? (
        <p className="px-4 py-3 type-caption text-fg-muted">{t("statements.noLines")}</p>
      ) : (
        <div className="divide-y divide-border">
          {section.groups.map((group) => (
            <Collapsible
              key={group.code}
              className="px-2"
              title={
                <span className="flex w-full items-center justify-between gap-3">
                  <span className="type-body-sm text-fg">
                    <bdi
                      dir="ltr"
                      className="me-2 font-mono text-fg-secondary"
                    >
                      {group.code}
                    </bdi>
                    {group.name}
                  </span>
                  <Amount value={group.amount} />
                </span>
              }
            >
              <ul className="space-y-1 pb-2 ps-6">
                {group.accounts.map((account) => (
                  <li
                    key={account.account_id}
                    className="flex items-center justify-between gap-3 type-caption"
                  >
                    <span className="text-fg-secondary">
                      <bdi
                        dir="ltr"
                        className="me-2 font-mono"
                      >
                        {account.code}
                      </bdi>
                      {account.name}
                    </span>
                    <Amount value={account.amount} />
                  </li>
                ))}
              </ul>
            </Collapsible>
          ))}
        </div>
      )}
    </section>
  );
}

function Figures({
  rows,
}: {
  rows: { label: string; value: string | null; strong?: boolean; extra?: ReactNode }[];
}) {
  return (
    <dl className="divide-y divide-border rounded-card border border-border bg-surface">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex items-center justify-between gap-3 px-4 py-2.5"
        >
          <dt className={`type-body-sm ${row.strong ? "font-semibold text-fg" : "text-fg-secondary"}`}>{row.label}</dt>
          <dd className="flex items-center gap-2">
            {row.extra}
            <Amount
              value={row.value}
              strong={row.strong}
              nature
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Income({
  data,
}: {
  data: IncomeStatement;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const s =
    data.summary;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-3">
        {data.sections.map((section) => (
          <Section
            key={section.key}
            section={section}
          />
        ))}
      </div>
      <div className="space-y-2">
        <h3 className="type-body-sm font-semibold text-fg">{t("statements.summary")}</h3>
        <Figures
          rows={[
            { label: t("statements.income.net_sales"), value: s.net_sales },
            { label: t("statements.income.cost_of_sales"), value: s.cost_of_sales },
            {
              label: t("statements.income.gross_profit"),
              value: s.gross_profit,
              strong: true,
              extra: s.gross_margin_pct !== null ? <span className="type-caption text-fg-muted">{t("statements.income.margin", { pct: Number(s.gross_margin_pct).toFixed(1) })}</span> : undefined,
            },
            { label: t("statements.income.operating_expenses"), value: s.operating_expenses },
            { label: t("statements.income.operating_profit"), value: s.operating_profit, strong: true },
            { label: t("statements.income.financial_expenses"), value: s.financial_expenses },
            { label: t("statements.income.other_income"), value: s.other_income },
            { label: t("statements.income.other_expenses"), value: s.other_expenses },
            { label: t("statements.income.net_income"), value: s.net_income, strong: true },
          ]}
        />
      </div>
    </div>
  );
}

function Balance({
  data,
}: {
  data: BalanceSheet;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <div className="space-y-4">
      {data.is_balanced ? (
        <p className="flex items-center gap-2 type-body-sm font-medium text-success">
          <CheckCircle2
            aria-hidden="true"
            className="size-4"
          />
          {t("statements.balance.balanced", { date: formatDay(data.as_of, i18n.resolvedLanguage ?? "en") })}
        </p>
      ) : (
        <InfoBanner
          tone="danger"
          icon={<Scale />}
          title={t("statements.balance.unbalanced")}
          description={
            <span>
              {t("reports.difference")}: <Amount value={data.difference} strong />
            </span>
          }
        />
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        {data.sections.map((section) => (
          <Section
            key={section.key}
            section={section}
          />
        ))}
      </div>
      <Figures
        rows={[
          { label: t("statements.balance.current_result"), value: data.current_result },
          { label: t("statements.balance.total_assets"), value: data.total_assets, strong: true },
          { label: t("statements.balance.total_liabilities"), value: data.total_liabilities },
          { label: t("statements.balance.total_equity"), value: data.total_equity },
          { label: t("statements.balance.total_liabilities_and_equity"), value: data.total_liabilities_and_equity, strong: true },
        ]}
      />
    </div>
  );
}

function Equity({
  data,
}: {
  data: EquityChanges;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <div className="overflow-x-auto rounded-card border border-border bg-surface">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("statements.equity.item")}</TableHead>
            <TableHead className="text-end">{t("statements.equity.opening")}</TableHead>
            <TableHead className="text-end">{t("statements.equity.additions")}</TableHead>
            <TableHead className="text-end">{t("statements.equity.deductions")}</TableHead>
            <TableHead className="text-end">{t("statements.equity.closing")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.rows.map((row) => (
            <TableRow key={row.key}>
              <TableCell>
                {row.code && (
                  <bdi
                    dir="ltr"
                    className="me-2 font-mono text-fg-secondary"
                  >
                    {row.code}
                  </bdi>
                )}
                {t(`statements.equity.rows.${row.key}`, { defaultValue: row.label })}
              </TableCell>
              <TableCell className="text-end">
                <Amount value={row.opening} />
              </TableCell>
              <TableCell className="text-end">
                <Amount value={row.additions} />
              </TableCell>
              <TableCell className="text-end">
                <Amount value={row.deductions} />
              </TableCell>
              <TableCell className="text-end">
                <Amount
                  value={row.closing}
                  strong
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell className="font-semibold">{t("statements.total")}</TableCell>
            <TableCell className="text-end">
              <Amount
                value={data.total_opening}
                strong
              />
            </TableCell>
            <TableCell className="text-end">
              <Amount
                value={data.total_additions}
                strong
              />
            </TableCell>
            <TableCell className="text-end">
              <Amount
                value={data.total_deductions}
                strong
              />
            </TableCell>
            <TableCell className="text-end">
              <Amount
                value={data.total_closing}
                strong
              />
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}

function Cash({
  data,
}: {
  data: CashFlow;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <div className="space-y-4">
      {data.unclassified_accounts.length > 0 && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("statements.cash.unclassified", { count: data.unclassified_accounts.length })}
          description={data.unclassified_accounts.map((account) => `${account.code} · ${account.name}`).join("، ")}
          action={
            <Link
              to="/accounting/accounts"
              className={buttonVariants({ size: "sm", variant: "outline" })}
            >
              {t("statements.cash.classify")}
            </Link>
          }
        />
      )}
      {Number(data.difference) !== 0 && (
        <InfoBanner
          tone="danger"
          icon={<Scale />}
          title={t("statements.cash.notMatched")}
          description={
            <span>
              {t("reports.difference")}: <Amount value={data.difference} strong />
            </span>
          }
        />
      )}
      <Figures rows={[{ label: t("statements.cash.net_income"), value: data.net_income, strong: true }]} />
      {data.sections.map((section) => (
        <Section
          key={section.key}
          section={section}
        />
      ))}
      <Figures
        rows={[
          { label: t("statements.cash.opening_cash"), value: data.opening_cash },
          { label: t("statements.cash.net_change"), value: data.net_change },
          { label: t("statements.cash.closing_cash"), value: data.closing_cash, strong: true },
        ]}
      />
    </div>
  );
}

function Tax({
  data,
}: {
  data: TaxReport;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <div className="space-y-4">
      {!data.vat_accounts_mapped && (
        <InfoBanner
          tone="warning"
          icon={<Link2Off />}
          title={t("statements.tax.notMapped")}
          action={
            <Link
              to="/accounting/mappings"
              className={buttonVariants({ size: "sm", variant: "outline" })}
            >
              {t("accounts.unmapped.action")}
            </Link>
          }
        />
      )}
      <p className="type-caption text-fg-secondary">{t("statements.tax.hint")}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="type-body-sm font-semibold text-fg">{t("statements.tax.output")}</h3>
          <Figures
            rows={[
              { label: t("statements.tax.net_sales"), value: data.net_sales },
              { label: t("statements.tax.collected"), value: data.output_vat.collected },
              { label: t("statements.tax.reductions"), value: data.output_vat.reductions },
              { label: t("statements.tax.net"), value: data.output_vat.net, strong: true },
            ]}
          />
        </div>
        <div className="space-y-2">
          <h3 className="type-body-sm font-semibold text-fg">{t("statements.tax.input")}</h3>
          <Figures
            rows={[
              { label: t("statements.tax.claimed"), value: data.input_vat.claimed },
              { label: t("statements.tax.reductions"), value: data.input_vat.reductions },
              { label: t("statements.tax.net"), value: data.input_vat.net, strong: true },
            ]}
          />
        </div>
      </div>
      <Figures
        rows={[
          { label: t("statements.tax.net_vat_for_period"), value: data.net_vat_for_period, strong: true },
          { label: t("statements.tax.opening_balance"), value: data.opening_balance },
          { label: t("statements.tax.paid"), value: data.settlements.paid },
          { label: t("statements.tax.refunded"), value: data.settlements.refunded },
          { label: t("statements.tax.closing_balance"), value: data.closing_balance, strong: true },
        ]}
      />
    </div>
  );
}
