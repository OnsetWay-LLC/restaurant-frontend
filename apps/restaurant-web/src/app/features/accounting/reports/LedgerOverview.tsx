import {
  BookMarked,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  localName,
} from "../accounting-logic";

import {
  useLedgerOverview,
} from "../accounting.queries";

import type {
  LedgerOverviewParams,
} from "../accounting.types";

import {
  Amount,
} from "../components/accounting-ui";

import {
  ReportNotices,
} from "../components/report-notices";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

/*
 * ==========================================
 * GENERAL LEDGER — OVERVIEW (§10.1)
 * ==========================================
 *
 * GET /accounting/general-ledger: every
 * account of the book (zero ones too, unless
 * "hide zero"), parents with their totals,
 * indented by level.
 *
 *  Account            Opening   Debit   Credit   Closing
 *  1 Assets           …
 *    1101001 Cashier  …                           (opens its lines)
 *
 * A reverse balance (against the account's
 * nature) is red. Totals are the leaves only.
 */
export function LedgerOverview({
  params,
  onOpen,
}: {
  params: LedgerOverviewParams;
  onOpen: (accountId: string) => void;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const query =
    useLedgerOverview(params, Boolean(params.bookId));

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

  const data =
    query.data;

  const rows =
    data.accounts.filter((row) => row.is_match !== false || row.has_children);

  return (
    <div
      className={`space-y-3 transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}
      aria-busy={query.isFetching}
    >
      <ReportNotices report={data} />

      <p className="type-caption text-fg-secondary">
        {t("ledger.overview.counts", { shown: data.counts.shown, all: data.counts.all_accounts, zero: data.counts.zero_accounts })}
      </p>

      {rows.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={
              <BookMarked
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("ledger.overview.empty")}
          />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("ledger.overview.account")}</TableHead>
                <TableHead className="text-end">{t("ledger.overview.opening")}</TableHead>
                <TableHead className="text-end">{t("ledger.overview.debit")}</TableHead>
                <TableHead className="text-end">{t("ledger.overview.credit")}</TableHead>
                <TableHead className="text-end">{t("ledger.overview.closing")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const name = localName(row.name, row.names, i18n.resolvedLanguage);

                return (
                  <TableRow
                    key={row.account_id}
                    className={row.is_postable ? "" : "bg-surface-muted/40"}
                  >
                    <TableCell>
                      <div
                        className="flex items-center gap-2"
                        style={{ paddingInlineStart: `${(row.level - 1) * 1}rem` }}
                      >
                        <span
                          dir="ltr"
                          className={`font-mono type-body-sm ${row.is_postable ? "text-fg-secondary" : "font-semibold text-brand-primary"}`}
                        >
                          {row.code}
                        </span>
                        {row.is_postable ? (
                          <button
                            type="button"
                            className={`text-start type-body-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${row.is_active ? "text-fg" : "text-fg-muted line-through"}`}
                            onClick={() => onOpen(row.account_id)}
                          >
                            {name}
                          </button>
                        ) : (
                          <span className="type-body-sm font-semibold text-fg">{name}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-end">
                      <SideAmount
                        value={row.opening_balance}
                        side={row.opening_side}
                      />
                    </TableCell>
                    <TableCell className="text-end">
                      <Amount value={row.period_debit} />
                    </TableCell>
                    <TableCell className="text-end">
                      <Amount value={row.period_credit} />
                    </TableCell>
                    <TableCell className="text-end">
                      <SideAmount
                        value={row.closing_balance}
                        side={row.closing_side}
                        reverse={row.is_reverse_balance}
                        strong={!row.is_postable}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="font-semibold">{t("ledger.overview.totals")}</TableCell>
                <TableCell className="text-end">
                  <Amount
                    value={data.totals.opening_debit}
                    strong
                  />{" "}
                  /{" "}
                  <Amount
                    value={data.totals.opening_credit}
                    strong
                  />
                </TableCell>
                <TableCell className="text-end">
                  <Amount
                    value={data.totals.period_debit}
                    strong
                  />
                </TableCell>
                <TableCell className="text-end">
                  <Amount
                    value={data.totals.period_credit}
                    strong
                  />
                </TableCell>
                <TableCell className="text-end">
                  <Amount
                    value={data.totals.closing_debit}
                    strong
                  />{" "}
                  /{" "}
                  <Amount
                    value={data.totals.closing_credit}
                    strong
                  />
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      )}
    </div>
  );
}

/*
 * "500.000 Dr" — red when against the
 * account's nature.
 */
function SideAmount({
  value,
  side,
  reverse = false,
  strong = false,
}: {
  value: string;
  side: "debit" | "credit" | "zero";
  reverse?: boolean;
  strong?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <span className={`inline-flex items-baseline gap-1 ${reverse ? "text-danger" : ""}`}>
      <Amount
        value={value.replace(/^-/, "")}
        strong={strong}
      />
      {side !== "zero" && <span className="type-caption text-fg-muted">{t(`ledger.side.${side}`)}</span>}
    </span>
  );
}
