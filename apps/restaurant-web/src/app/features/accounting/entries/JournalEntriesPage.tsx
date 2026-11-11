import {
  useMemo,
  useState,
} from "react";

import {
  BookOpenText,
  Plus,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  Can,
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ChoiceChip,
  DataTable,
  FormField,
  Input,
  Select,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  FxEntryBadges,
} from "../fx/fx-ui";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  ACC,
} from "../accounting-permissions";

import {
  useEntries,
  useEntryCount,
  usePostableAccounts,
} from "../accounting.queries";

import {
  ENTRY_STATUSES,
  ENTRY_TYPES,
  type EntryStatus,
  type EntryType,
  type JournalEntry,
} from "../accounting.types";

import {
  AccountPicker,
  Amount,
  EntryStatusBadge,
  EntryTypeBadge,
} from "../components/accounting-ui";

import {
  JournalEntryFormSheet,
} from "./JournalEntryFormSheet";

const PAGE_SIZE = 20;

import {
  BookPicker,
} from "../components/book-picker";

import {
  useBookParam,
} from "../components/use-book-param";

/*
 * ==========================================
 * JOURNAL ENTRIES — /accounting/journal-entries
 * ==========================================
 *
 * GET /accounting/journal-entries
 * (acc.journal-entry.view, §7.3), newest
 * date first. All in the URL:
 * - status tabs: All · Drafts · Waiting for
 *   approval (count) · Posted · Reversed
 * - type, from / to (entry date), an
 *   account, search (number or description)
 *
 * Number → the entry. "New entry"
 * (acc.journal-entry.create) → a draft, then
 * its page.
 */
export function JournalEntriesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const navigate =
    useNavigate();

  const list =
    useListUrlState([
      "status",
      "type",
      "from",
      "to",
      "account",
      "fx",
    ]);

  const canCreate =
    useCan(ACC.entryCreate);

  const status =
    ENTRY_STATUSES.includes(
      list.filters.status as EntryStatus,
    )
      ? (list.filters.status as EntryStatus)
      : undefined;

  const type =
    ENTRY_TYPES.includes(
      list.filters.type as EntryType,
    )
      ? (list.filters.type as EntryType)
      : undefined;

  const {
    books,
    book,
    bookId,
    openBooks,
    setBook,
  } =
    useBookParam();

  /*
   * Wait for the books: the list then opens
   * straight on the right one.
   */
  const booksReady =
    !books.isPending;

  const query =
    useEntries({
      bookId: bookId ?? undefined,
      page: list.page,
      limit: PAGE_SIZE,
      status,
      type,
      from: list.filters.from,
      to: list.filters.to,
      accountId:
        list.filters.account,
      search: list.search,
      // ACC-FX §3: entries from another currency / at an older rate
      hasFx:
        list.filters.fx === "foreign" ? true : undefined,
      fxStale:
        list.filters.fx === "stale" ? true : undefined,
    }, booksReady);

  const waiting =
    useEntryCount({
      bookId: bookId ?? undefined,
      status: "pending_approval",
    }, booksReady);

  const accounts =
    usePostableAccounts(Boolean(bookId), bookId);

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const rows =
    useMemo(
      () =>
        query.data?.items ?? [],
      [query.data],
    );

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(
      1,
      Math.ceil(
        total /
          PAGE_SIZE,
      ),
    );

  const columns =
    useMemo<DataTableColumnDef<JournalEntry>[]>(
      () => [
        {
          id: "number",
          header: t("entries.columns.number"),
          cell: ({ row }) => (
            <span className="flex flex-wrap items-center gap-1.5">
              <EntryLink entry={row.original} />
              <FxEntryBadges
                hasFx={row.original.hasFx}
                isStale={row.original.fxIsStale}
              />
            </span>
          ),
        },
        {
          id: "date",
          header: t("entries.columns.date"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg">
              {formatDay(
                row.original.date,
                locale,
              )}
            </span>
          ),
        },
        {
          id: "description",
          header: t("entries.columns.description"),
          cell: ({ row }) => (
            <span className="line-clamp-2 max-w-md type-body-sm text-fg-secondary">
              {row.original.description ??
                "—"}
            </span>
          ),
        },
        {
          id: "type",
          header: t("entries.columns.type"),
          cell: ({ row }) => (
            <EntryTypeBadge
              type={row.original.type}
            />
          ),
        },
        {
          id: "amount",
          header: () => (
            <span className="block text-end">
              {t("entries.columns.amount")}
            </span>
          ),
          cell: ({ row }) => (
            <span className="block text-end">
              <Amount
                value={row.original.totalDebit}
                strong
              />
            </span>
          ),
        },
        {
          id: "status",
          header: t("entries.columns.status"),
          cell: ({ row }) => (
            <span className="inline-flex flex-col items-start gap-1">
              <EntryStatusBadge
                status={row.original.status}
              />
              <ReversalLink
                entry={row.original}
              />
            </span>
          ),
        },
      ],
      [t, locale],
    );

  const addButton = (
    <Can permission={ACC.entryCreate}>
      <Button
        onClick={() =>
          setCreating(true)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("entries.add")}
      </Button>
    </Can>
  );

  const isFiltered =
    Boolean(status) ||
    Boolean(type) ||
    Boolean(list.search) ||
    Boolean(list.filters.from) ||
    Boolean(list.filters.to) ||
    Boolean(list.filters.account) ||
    Boolean(list.filters.fx);

  return (
    <>
      <ListPageTemplate
        title={t("entries.title")}
        description={t(
          "entries.description",
        )}
        total={
          query.data
            ? total
            : undefined
        }
        primaryAction={addButton}
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: t(
            "entries.search",
          ),
        }}
        filters={
          <div className="flex flex-col gap-3">
          <BookPicker
            id="entries-book"
            books={openBooks}
            value={book}
            onChange={setBook}
          />
          <div
            role="group"
            aria-label={t(
              "entries.filters.status",
            )}
            className="flex flex-wrap gap-2"
          >
            <ChoiceChip
              selected={!status}
              onClick={() =>
                list.setFilter(
                  "status",
                  null,
                )
              }
            >
              {t("entries.filters.all")}
            </ChoiceChip>
            {ENTRY_STATUSES.map(
              (value) => (
                <ChoiceChip
                  key={value}
                  selected={
                    status === value
                  }
                  count={
                    value ===
                    "pending_approval"
                      ? waiting.data
                      : undefined
                  }
                  onClick={() =>
                    list.setFilter(
                      "status",
                      status === value
                        ? null
                        : value,
                    )
                  }
                >
                  {t(
                    `entries.status.${value}`,
                  )}
                </ChoiceChip>
              ),
            )}
          </div>
          </div>
        }
        summary={
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <FormField
              id="entries-fx"
              label={t("fx.filter.label")}
              className="gap-1"
            >
              <Select
                aria-label={t("fx.filter.label")}
                dir={i18n.dir()}
                value={list.filters.fx ?? "all"}
                onValueChange={(value) =>
                  list.setFilter(
                    "fx",
                    value === "all"
                      ? null
                      : value,
                  )
                }
                options={[
                  { value: "all", label: t("fx.filter.all") },
                  { value: "foreign", label: t("fx.filter.foreign") },
                  { value: "stale", label: t("fx.filter.stale") },
                ]}
              />
            </FormField>
            <FormField
              id="entries-type"
              label={t("entries.filters.type")}
              className="gap-1"
            >
              <Select
                aria-label={t(
                  "entries.filters.type",
                )}
                dir={i18n.dir()}
                value={type ?? "all"}
                onValueChange={(value) =>
                  list.setFilter(
                    "type",
                    value === "all"
                      ? null
                      : value,
                  )
                }
                options={[
                  {
                    value: "all",
                    label: t(
                      "entries.filters.allTypes",
                    ),
                  },
                  ...ENTRY_TYPES.map(
                    (value) => ({
                      value,
                      label: t(
                        `entries.type.${value}`,
                      ),
                    }),
                  ),
                ]}
              />
            </FormField>
            <FormField
              id="entries-account"
              label={t("entries.filters.account")}
              className="gap-1"
            >
              <AccountPicker
                id="entries-account"
                accounts={
                  accounts.data ?? []
                }
                value={
                  list.filters.account ??
                  ""
                }
                onChange={(value) =>
                  list.setFilter(
                    "account",
                    value || null,
                  )
                }
                allowEmptyLabel={t(
                  "entries.filters.allAccounts",
                )}
              />
            </FormField>
            <FormField
              id="entries-from"
              label={t("entries.filters.from")}
              className="gap-1"
            >
              <Input
                id="entries-from"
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
              id="entries-to"
              label={t("entries.filters.to")}
              className="gap-1"
            >
              <Input
                id="entries-to"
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
          </div>
        }
        status={
          query.isPending
            ? "loading"
            : query.isError
              ? "error"
              : "ready"
        }
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={isFiltered}
        onClearFilters={
          list.clearAll
        }
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <BookOpenText
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("entries.empty.title"),
          description: t(
            "entries.empty.description",
          ),
          action: canCreate
            ? addButton
            : undefined,
        }}
        pagination={{
          page: Math.min(
            list.page,
            pageCount,
          ),
          pageCount,
          onPageChange:
            list.setPage,
        }}
      >
        <div
          className={`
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
          <div className="hidden md:block">
            <DataTable
              data={rows}
              columns={columns}
              enableSorting={false}
              className="rounded-none border-0"
            />
          </div>

          <ul className="divide-y divide-table-divider md:hidden">
            {rows.map(
              (entry) => (
                <li
                  key={entry.id}
                  className="space-y-1.5 px-4 py-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <EntryLink entry={entry} />
                      <FxEntryBadges
                        hasFx={entry.hasFx}
                        isStale={entry.fxIsStale}
                      />
                    </span>
                    <span className="inline-flex flex-col items-end gap-1">
                      <EntryStatusBadge
                        status={entry.status}
                      />
                      <ReversalLink
                        entry={entry}
                      />
                    </span>
                  </div>
                  <p className="truncate type-body-sm text-fg-secondary">
                    {entry.description ??
                      "—"}
                  </p>
                  <div className="flex items-center justify-between gap-3">
                    <span className="type-caption text-fg-muted">
                      {formatDay(
                        entry.date,
                        locale,
                      )}
                    </span>
                    <Amount
                      value={entry.totalDebit}
                      strong
                    />
                  </div>
                </li>
              ),
            )}
          </ul>
        </div>
      </ListPageTemplate>

      {creating && (
        <JournalEntryFormSheet
          bookId={bookId}
          onOpenChange={setCreating}
          onSaved={(entry) =>
            navigate(
              `/accounting/journal-entries/${entry.id}`,
            )
          }
        />
      )}
    </>
  );
}

function EntryLink({
  entry,
}: {
  entry: Pick<JournalEntry, "id" | "number">;
}) {
  return (
    <Link
      to={`/accounting/journal-entries/${entry.id}`}
      dir="ltr"
      className="
        rounded-sm
        font-mono
        font-semibold
        text-fg
        transition-colors
        hover:text-brand-primary
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-focus-ring
      "
    >
      {entry.number}
    </Link>
  );
}

/*
 * P3 §3: a reversed entry names the entry that
 * reversed it, and a reversal names the one it
 * reverses — a link to the other entry.
 */
function ReversalLink({
  entry,
}: {
  entry: Pick<JournalEntry, "reversesId" | "reversesNumber" | "reversedById" | "reversedByNumber">;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const target =
    entry.reversedById
      ? { id: entry.reversedById, number: entry.reversedByNumber, key: "entries.reversal.reversedBy", fallback: "entries.detail.reversedTitle" }
      : entry.reversesId
        ? { id: entry.reversesId, number: entry.reversesNumber, key: "entries.reversal.reverses", fallback: "entries.detail.reversesTitle" }
        : null;

  if (!target) return null;

  return (
    <Link
      to={`/accounting/journal-entries/${target.id}`}
      className="type-caption text-fg-secondary underline-offset-2 hover:text-fg hover:underline"
    >
      {target.number ? t(target.key, { number: target.number }) : t(target.fallback)}
    </Link>
  );
}
