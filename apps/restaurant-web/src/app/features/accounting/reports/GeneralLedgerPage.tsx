import {
  useState,
} from "react";

import {
  ArrowDownLeft,
  Download,
  ArrowUpRight,
  Flag,
  Landmark,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Combobox,
  FormField,
  Input,
  PageHeader,
  Pagination,
  Skeleton,
  StatTile,
  Switch,
  toast,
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
  accountLabel,
} from "../accounting-logic";

import {
  exportLedger,
} from "../accounting.api";

import {
  closingModeOf,
} from "../accounting-logic";

import {
  ClosingModeField,
} from "../components/report-notices";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  LedgerOverview,
} from "./LedgerOverview";

import {
  useAccountTree,
  useLedger,
} from "../accounting.queries";

import {
  AccountPicker,
  AccountTypeBadge,
  Amount,
} from "../components/accounting-ui";

const PAGE_SIZE = 50;

import {
  FxLineNote,
} from "../fx/fx-ui";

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
 * GENERAL LEDGER — /accounting/general-ledger
 * ==========================================
 *
 * GET /accounting/general-ledger/:accountId
 * (acc.general-ledger.view, Reports §3).
 * Account (any — a group shows everything
 * under it), from / to, branch: all in the
 * URL, so the trial balance and entry pages
 * can link here.
 *
 *  Opening · Debit · Credit · Closing
 *  Date  Entry      Description   Dr   Cr   Balance
 *  1 Oct JE-000001  Cash → bank        500  500
 *
 * - running balance comes from the server
 *   (right on every page), in the account's
 *   normal direction: negative = against its
 *   nature → red
 * - reversed entries stay, with a badge
 * - each entry number opens the entry
 * - a group account adds an "Account" column
 */
export function GeneralLedgerPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const {
    t: tCommon,
    i18n,
  } =
    useTranslation(
      "common",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const list =
    useListUrlState([
      "account",
      "from",
      "to",
      "branch",
      "closing",
      "zero",
    ]);


  const {
    branches,
  } =
    useBranchContext();

  const {
    book,
    bookId,
    openBooks,
    setBook,
  } =
    useBookParam();

  const tree =
    useAccountTree(bookId, Boolean(bookId));

  const accountId =
    list.filters.account ?? "";

  const closingMode =
    closingModeOf(list.filters.closing);

  const overviewParams = {
    bookId: bookId ?? undefined,
    from: list.filters.from,
    to: list.filters.to,
    branchId: list.filters.branch,
    hideZero: list.filters.zero === "1",
    closingMode,
  };

  const showError =
    useAccountingErrorToast();

  const [
    exporting,
    setExporting,
  ] =
    useState(false);

  const runExport =
    async () => {
      setExporting(true);

      try {
        const result = await exportLedger(overviewParams, accountId || undefined);

        toast.success(t("ledger.exported", { count: result.rows }));
      } catch (error) {
        showError(error);
      } finally {
        setExporting(false);
      }
    };

  const ledger =
    useLedger(
      accountId
        ? {
            accountId,
            from: list.filters.from,
            to: list.filters.to,
            branchId:
              list.filters.branch,
            closingMode,
            page: list.page,
            limit: PAGE_SIZE,
          }
        : null,
    );

  const data =
    ledger.data;

  const pageCount =
    data
      ? Math.max(
          1,
          Math.ceil(
            data.total /
              PAGE_SIZE,
          ),
        )
      : 1;

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("ledger.title")}
        description={t(
          "ledger.description",
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            {accountId && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => list.setFilter("account", null)}
              >
                {t("ledger.allAccounts")}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              isLoading={exporting}
              loadingText={t("ledger.exporting")}
              disabled={!bookId}
              onClick={() => {
                void runExport();
              }}
            >
              <Download
                aria-hidden="true"
                className="size-4"
              />
              {t("ledger.export")}
            </Button>
          </div>
        }
      />

      <BookPicker
        id="ledger-book"
        books={openBooks}
        value={book}
        onChange={setBook}
      />

      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 shadow-xs sm:grid-cols-2 xl:grid-cols-4 dark:shadow-none">
        <FormField
          id="ledger-account"
          label={t("ledger.account")}
          className="gap-1 sm:col-span-2 xl:col-span-1"
        >
          <AccountPicker
            id="ledger-account"
            accounts={tree.data ?? []}
            value={accountId}
            onChange={(value) =>
              list.setFilter(
                "account",
                value || null,
              )
            }
            allowInactive
          />
        </FormField>
        <FormField
          id="ledger-from"
          label={t("reports.from")}
          className="gap-1"
        >
          <Input
            id="ledger-from"
            type="date"
            value={
              list.filters.from ??
              ""
            }
            max={
              list.filters.to ||
              undefined
            }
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
          id="ledger-to"
          label={t("reports.to")}
          className="gap-1"
        >
          <Input
            id="ledger-to"
            type="date"
            value={
              list.filters.to ??
              ""
            }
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
          id="ledger-branch"
          label={t("reports.branch")}
          className="gap-1"
        >
          <Combobox
            id="ledger-branch"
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
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-full sm:w-64">
          <ClosingModeField
            id="ledger-closing"
            value={closingMode}
            onChange={(value) => list.setFilter("closing", value === "after_closing" ? null : value)}
          />
        </div>
        {!accountId && (
          <label className="flex items-center gap-3 pb-2">
            <span className="type-body-sm text-fg">{t("ledger.hideZero")}</span>
            <Switch
              checked={list.filters.zero === "1"}
              onCheckedChange={(checked) => list.setFilter("zero", checked ? "1" : null)}
            />
          </label>
        )}
      </div>

      {!accountId ? (
        <LedgerOverview
          params={overviewParams}
          onOpen={(id) => list.setFilter("account", id)}
        />
      ) : ledger.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-20 rounded-card" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      ) : ledger.isError || !data ? (
        <AccountingLoadError
  error={ledger.error}
  onRetry={() => {
              void ledger.refetch();
            }}
/>
      ) : (
        <div
          className={`
            space-y-4
            transition-opacity
            ${
              ledger.isPlaceholderData
                ? "opacity-60"
                : ""
            }
          `}
          aria-busy={
            ledger.isFetching
          }
        >
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="type-body font-semibold text-fg">
              {accountLabel(
                data.account,
              )}
            </h2>
            <AccountTypeBadge
              type={data.account.type}
            />
            <Badge>
              {t(
                `ledger.normal.${data.account.normalBalance}`,
              )}
            </Badge>
            {data.includesSubAccounts && (
              <Badge variant="info">
                {t("ledger.withSubAccounts")}
              </Badge>
            )}
            {!data.account.isActive && (
              <Badge variant="neutral">
                {t("accounts.inactive")}
              </Badge>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              icon={<Flag />}
              label={t("ledger.opening")}
              value={
                <Amount
                  value={data.openingBalance}
                  nature
                  strong
                />
              }
            />
            <StatTile
              icon={<ArrowDownLeft />}
              label={t("ledger.debit")}
              value={
                <Amount
                  value={data.periodDebit}
                  strong
                />
              }
            />
            <StatTile
              icon={<ArrowUpRight />}
              label={t("ledger.credit")}
              value={
                <Amount
                  value={data.periodCredit}
                  strong
                />
              }
            />
            <StatTile
              icon={<Landmark />}
              label={t("ledger.closing")}
              value={
                <Amount
                  value={data.closingBalance}
                  nature
                  strong
                />
              }
            />
          </div>

          {data.items.length === 0 ? (
            <p className="rounded-card border border-dashed border-border px-4 py-8 text-center type-body-sm text-fg-secondary">
              {t("ledger.empty")}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-card border border-border bg-surface">
              <table className="w-full min-w-[48rem]">
                <thead className="bg-surface-muted/60">
                  <tr className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
                    <th className="px-4 py-2.5 text-start">
                      {t("ledger.columns.date")}
                    </th>
                    <th className="px-4 py-2.5 text-start">
                      {t("ledger.columns.entry")}
                    </th>
                    {data.includesSubAccounts && (
                      <th className="px-4 py-2.5 text-start">
                        {t("ledger.columns.account")}
                      </th>
                    )}
                    <th className="px-4 py-2.5 text-start">
                      {t("ledger.columns.description")}
                    </th>
                    <th className="px-4 py-2.5 text-end">
                      {t("ledger.debit")}
                    </th>
                    <th className="px-4 py-2.5 text-end">
                      {t("ledger.credit")}
                    </th>
                    <th className="px-4 py-2.5 text-end">
                      {t("ledger.columns.balance")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-table-divider">
                  {data.items.map(
                    (row) => (
                      <tr key={row.lineId}>
                        <td className="whitespace-nowrap px-4 py-3 type-body-sm text-fg">
                          {formatDay(
                            row.entryDate,
                            locale,
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={`/accounting/journal-entries/${row.entryId}`}
                            dir="ltr"
                            className="rounded-sm font-mono type-body-sm font-semibold text-fg hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                          >
                            {row.entryNumber}
                          </Link>
                          {row.entryStatus ===
                            "reversed" && (
                            <span className="ms-2">
                              <Badge variant="danger">
                                {t("entries.status.reversed")}
                              </Badge>
                            </span>
                          )}
                        </td>
                        {data.includesSubAccounts && (
                          <td className="px-4 py-3 type-body-sm text-fg-secondary">
                            <span
                              dir="ltr"
                              className="font-mono"
                            >
                              {row.accountCode}
                            </span>{" "}
                            {row.accountName}
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <p className="line-clamp-2 type-body-sm text-fg">
                            {row.lineDescription ??
                              row.entryDescription ??
                              "—"}
                          </p>
                          {row.branchName && (
                            <p className="type-caption text-fg-muted">
                              {row.branchName}
                            </p>
                          )}
                          {(row.documentNumber || row.counter) && (
                            <p className="flex flex-wrap gap-x-3 type-caption text-fg-muted">
                              {row.documentNumber &&
                                (row.sourcePath ? (
                                  <Link
                                    to={row.sourcePath}
                                    className="font-mono text-brand-primary underline-offset-4 hover:underline"
                                    dir="ltr"
                                  >
                                    {row.documentNumber}
                                  </Link>
                                ) : (
                                  <span
                                    className="font-mono"
                                    dir="ltr"
                                  >
                                    {row.documentNumber}
                                  </span>
                                ))}
                              {row.counter?.kind === "single" && row.counter.account && (
                                <span>{t("ledger.counter", { account: `${row.counter.account.code} · ${row.counter.account.name}` })}</span>
                              )}
                              {row.counter?.kind === "multiple" && <span>{t("ledger.counterMany", { count: row.counter.count })}</span>}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end">
                          <Amount
                            value={row.debit}
                          />
                          <FxLineNote
                            fx={row.fx}
                            side="debit"
                          />
                        </td>
                        <td className="px-4 py-3 text-end">
                          <Amount
                            value={row.credit}
                          />
                          <FxLineNote
                            fx={row.fx}
                            side="credit"
                          />
                        </td>
                        <td className="px-4 py-3 text-end">
                          <Amount
                            value={row.runningBalance}
                            nature
                            strong
                          />
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}

          {pageCount > 1 && (
            <div className="flex justify-center">
              <Pagination
                page={Math.min(
                  list.page,
                  pageCount,
                )}
                pageCount={pageCount}
                onPageChange={
                  list.setPage
                }
                previousLabel={tCommon(
                  "composite.previous",
                )}
                nextLabel={tCommon(
                  "composite.next",
                )}
                statusLabel={tCommon(
                  "composite.paginationStatus",
                  {
                    page: list.page,
                    pageCount,
                  },
                )}
                getPageLabel={(page) =>
                  tCommon(
                    "composite.goToPage",
                    {
                      page,
                    },
                  )
                }
                ariaLabel={tCommon(
                  "composite.paginationStatus",
                  {
                    page: list.page,
                    pageCount,
                  },
                )}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
