import {
  CheckCircle2,
  Scale,
  TriangleAlert,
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
  Combobox,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  Switch,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  formatDay,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useMoney,
} from "../../../lib/money";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ACC,
} from "../accounting-permissions";

import {
  useTrialBalance,
} from "../accounting.queries";

import {
  closingModeOf,
} from "../accounting-logic";

import {
  ClosingModeField,
  ReportNotices,
} from "../components/report-notices";

import {
  TB_COLUMNS,
} from "../accounting.types";

import {
  Amount,
} from "../components/accounting-ui";

const MAIN_LEVEL = 2;

import {
  BookPicker,
} from "../components/book-picker";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

/*
 * ==========================================
 * TRIAL BALANCE — /accounting/trial-balance
 * ==========================================
 *
 * GET /accounting/trial-balance
 * (acc.trial-balance.view, Reports §4).
 * From / to (default today), branch, "hide
 * zero" (server), "main accounts only"
 * (level ≤ 2, here) — all in the URL.
 *
 *                 Opening     Period      Closing
 *  Account        Dr    Cr    Dr    Cr    Dr    Cr
 *  1 Assets       …                                 (bold: group)
 *    1101 Cash    …                                 (indented by level)
 *  Totals         …   (leaves only, never twice)
 *
 * Balanced → a green tick. Not balanced →
 * a red alert with the difference (a system
 * fault, never expected).
 * Each account opens its ledger with the same
 * dates and branch.
 */
export function TrialBalancePage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const {
    i18n,
  } =
    useTranslation(
      "common",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const money =
    useMoney();

  const canLedger =
    useCan(ACC.ledgerView);

  const list =
    useListUrlState([
      "from",
      "to",
      "branch",
      "zero",
      "main",
      "closing",
    ]);

  const closingMode =
    closingModeOf(list.filters.closing);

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

  const to =
    list.filters.to ??
    todayDay();

  const query =
    useTrialBalance({
      bookId: bookId ?? undefined,
      from: list.filters.from,
      to,
      branchId:
        list.filters.branch,
      hideZero:
        list.filters.zero === "1",
      closingMode,
    }, !books.isPending);

  const mainOnly =
    list.filters.main === "1";

  const rows =
    (query.data?.accounts ?? []).filter(
      (row) =>
        !mainOnly ||
        row.level <= MAIN_LEVEL,
    );

  const ledgerLink =
    (accountId: string) => {
      const params =
        new URLSearchParams({
          account: accountId,
        });

      if (list.filters.from) params.set("from", list.filters.from);
      params.set("to", to);
      if (list.filters.branch) params.set("branch", list.filters.branch);
      if (list.filters.closing) params.set("closing", list.filters.closing);
      if (book && !book.isMother) params.set("book", book.branchId);

      return `/accounting/general-ledger?${params.toString()}`;
    };

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("trial.title")}
        description={t(
          "trial.description",
        )}
      />

      <BookPicker
        id="trial-book"
        books={openBooks}
        value={book}
        onChange={setBook}
      />

      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 shadow-xs sm:grid-cols-2 xl:grid-cols-3 dark:shadow-none">
        <FormField
          id="trial-from"
          label={t("reports.from")}
          className="gap-1"
        >
          <Input
            id="trial-from"
            type="date"
            value={
              list.filters.from ??
              ""
            }
            max={to}
            onChange={(event) =>
              list.setFilter(
                "from",
                event.target.value ||
                  null,
              )
            }
          />
        </FormField>
        <FormField
          id="trial-to"
          label={t("reports.to")}
          className="gap-1"
        >
          <Input
            id="trial-to"
            type="date"
            value={to}
            min={
              list.filters.from ||
              undefined
            }
            onChange={(event) =>
              list.setFilter(
                "to",
                event.target.value ||
                  null,
              )
            }
          />
        </FormField>
        <FormField
          id="trial-branch"
          label={t("reports.branch")}
          className="gap-1"
        >
          <Combobox
            id="trial-branch"
            value={
              list.filters.branch ??
              ""
            }
            onValueChange={(value) =>
              list.setFilter(
                "branch",
                value || null,
              )
            }
            options={[
              {
                value: "",
                label: t(
                  "reports.allBranches",
                ),
              },
              ...branches.map(
                (branch) => ({
                  value: branch.id,
                  label: branch.name,
                }),
              ),
            ]}
            placeholder={t(
              "reports.allBranches",
            )}
            emptyLabel={t(
              "common.noMatches",
            )}
          />
        </FormField>
        <ClosingModeField
          id="trial-closing"
          value={closingMode}
          onChange={(value) => list.setFilter("closing", value === "after_closing" ? null : value)}
        />
        <label className="flex items-center justify-between gap-3 self-end rounded-input border border-border px-3 py-2.5">
          <span className="type-body-sm text-fg">
            {t("trial.hideZero")}
          </span>
          <Switch
            checked={
              list.filters.zero === "1"
            }
            onCheckedChange={(checked) =>
              list.setFilter(
                "zero",
                checked
                  ? "1"
                  : null,
              )
            }
          />
        </label>
        <label className="flex items-center justify-between gap-3 self-end rounded-input border border-border px-3 py-2.5">
          <span className="type-body-sm text-fg">
            {t("trial.mainOnly")}
          </span>
          <Switch
            checked={mainOnly}
            onCheckedChange={(checked) =>
              list.setFilter(
                "main",
                checked
                  ? "1"
                  : null,
              )
            }
          />
        </label>
      </div>

      {query.isPending ? (
        <Skeleton className="h-80 rounded-card" />
      ) : query.isError || !query.data ? (
        <AccountingLoadError
  error={query.error}
  onRetry={() => {
              void query.refetch();
            }}
/>
      ) : (
        <div
          className={`
            space-y-4
            transition-opacity
            ${
              query.isPlaceholderData
                ? "opacity-60"
                : ""
            }
          `}
          aria-busy={
            query.isFetching
          }
        >
          <ReportNotices report={{ ...query.data, is_balanced: true }} />

          {query.data.report_kind === "branch_analysis" ? null : query.data.is_balanced ? (
            <p className="flex items-center gap-2 type-body-sm font-medium text-success">
              <CheckCircle2
                aria-hidden="true"
                className="size-4"
              />
              {t("trial.balanced", {
                from: query.data.from
                  ? formatDay(
                      query.data.from,
                      locale,
                    )
                  : t("trial.beginning"),
                to: formatDay(
                  query.data.to,
                  locale,
                ),
              })}
            </p>
          ) : (
            <InfoBanner
              tone="danger"
              icon={<TriangleAlert />}
              title={t("trial.unbalancedTitle", {
                difference: money.format(
                  query.data.difference,
                ),
              })}
              description={t(
                "trial.unbalancedDescription",
              )}
            />
          )}

          {rows.length === 0 ? (
            <div className="rounded-card border border-dashed border-border bg-surface py-10">
              <EmptyState
                icon={
                  <Scale
                    aria-hidden="true"
                    className="size-6"
                  />
                }
                title={t("trial.empty")}
              />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-card border border-border bg-surface">
              <table className="w-full min-w-[60rem]">
                <thead className="bg-surface-muted/60 type-caption font-semibold uppercase tracking-wider text-fg-muted">
                  <tr>
                    <th
                      rowSpan={2}
                      className="px-4 py-2.5 text-start align-bottom"
                    >
                      {t("trial.columns.account")}
                    </th>
                    {(["opening", "period", "closing"] as const).map(
                      (group) => (
                        <th
                          key={group}
                          colSpan={2}
                          className="border-s border-border px-4 pt-2.5 text-center"
                        >
                          {t(`trial.columns.${group}`)}
                        </th>
                      ),
                    )}
                  </tr>
                  <tr>
                    {TB_COLUMNS.map(
                      (column, index) => (
                        <th
                          key={column}
                          className={`
                            px-4
                            pb-2.5
                            text-end
                            ${
                              index % 2 === 0
                                ? "border-s border-border"
                                : ""
                            }
                          `}
                        >
                          {column.endsWith("debit")
                            ? t("trial.columns.debit")
                            : t("trial.columns.credit")}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-table-divider">
                  {rows.map(
                    (row) => (
                      <tr
                        key={row.account_id}
                        className={
                          row.is_postable
                            ? ""
                            : "bg-surface-muted/30"
                        }
                      >
                        <td
                          className="px-4 py-2.5"
                          style={{
                            paddingInlineStart: `${1 + (row.level - 1) * 1.25}rem`,
                          }}
                        >
                          {canLedger ? (
                            <Link
                              to={ledgerLink(
                                row.account_id,
                              )}
                              className={`
                                rounded-sm
                                type-body-sm
                                hover:text-brand-primary
                                focus-visible:outline-none
                                focus-visible:ring-2
                                focus-visible:ring-focus-ring
                                ${
                                  row.is_postable
                                    ? "text-fg"
                                    : "font-bold text-fg"
                                }
                                ${
                                  row.is_active
                                    ? ""
                                    : "text-fg-muted"
                                }
                              `}
                            >
                              <span
                                dir="ltr"
                                className="font-mono text-fg-secondary"
                              >
                                {row.code}
                              </span>{" "}
                              {row.name}
                            </Link>
                          ) : (
                            <span
                              className={`
                                type-body-sm
                                ${
                                  row.is_postable
                                    ? "text-fg"
                                    : "font-bold text-fg"
                                }
                              `}
                            >
                              <span
                                dir="ltr"
                                className="font-mono text-fg-secondary"
                              >
                                {row.code}
                              </span>{" "}
                              {row.name}
                            </span>
                          )}
                        </td>
                        {TB_COLUMNS.map(
                          (column, index) => (
                            <td
                              key={column}
                              className={`
                                px-4
                                py-2.5
                                text-end
                                ${
                                  index % 2 === 0
                                    ? "border-s border-border/60"
                                    : ""
                                }
                              `}
                            >
                              <Amount
                                value={row[column]}
                                strong={
                                  !row.is_postable
                                }
                              />
                            </td>
                          ),
                        )}
                      </tr>
                    ),
                  )}
                </tbody>
                <tfoot className="border-t-2 border-border bg-surface-muted/60">
                  <tr>
                    <td className="px-4 py-3 type-body-sm font-bold text-fg">
                      {t("trial.totals")}
                    </td>
                    {TB_COLUMNS.map(
                      (column, index) => (
                        <td
                          key={column}
                          className={`
                            px-4
                            py-3
                            text-end
                            ${
                              index % 2 === 0
                                ? "border-s border-border/60"
                                : ""
                            }
                          `}
                        >
                          <Amount
                            value={
                              query.data.totals[column]
                            }
                            strong
                          />
                        </td>
                      ),
                    )}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
