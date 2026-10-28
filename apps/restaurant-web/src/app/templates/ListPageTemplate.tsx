import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  LockKeyhole,
  SearchX,
} from "lucide-react";

import {
  loadErrorOf,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchBar,
  Skeleton,
} from "@onsetway/ui";

export type ListStatus =
  | "loading"
  | "error"
  | "ready";

export interface ListPageTemplateProps {
  title: ReactNode;

  description?: ReactNode;

  /*
   * Total matching items (all pages).
   */
  total?: number;

  /*
   * e.g. <Can permission="…"><Button/></Can>
   */
  primaryAction?: ReactNode;

  /*
   * Key numbers between the title and the
   * search (e.g. StatTiles).
   */
  summary?: ReactNode;

  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  };

  /*
   * Filter controls (status tabs, selects…).
   */
  filters?: ReactNode;

  status: ListStatus;

  onRetry?: () => void;

  /*
   * What failed (the query's error): a 403
   * says which permission is missing instead
   * of offering a retry that can't help.
   */
  error?: unknown;

  /*
   * Search or a filter is active: an empty
   * list means "no results", not "nothing
   * yet".
   */
  isFiltered?: boolean;

  onClearFilters?: () => void;

  isEmpty: boolean;

  /*
   * Shown when there is nothing at all yet.
   */
  empty: {
    icon?: ReactNode;
    title: ReactNode;
    description?: ReactNode;
    action?: ReactNode;
  };

  pagination?: {
    page: number;
    pageCount: number;
    onPageChange: (page: number) => void;
  };

  /*
   * The table / cards.
   */
  children: ReactNode;
}

/*
 * ==========================================
 * LIST PAGE TEMPLATE
 * ==========================================
 *
 *  Users (24)                       [+ Add]
 *  [🔍 Search……]  [All | Active | Suspended]
 *  ┌─────────────── table ───────────────┐
 *  └─────────────────────────────────────┘
 *                         ‹ 1 2 3 ›
 *
 * States: skeleton while loading, "no
 * results" (with Clear) when filtered, a
 * friendly empty state, error with retry.
 * The search input updates the URL 300ms
 * after typing stops.
 */
export function ListPageTemplate({
  title,
  description,
  total,
  primaryAction,
  summary,
  search,
  filters,
  status,
  onRetry,
  error,
  isFiltered = false,
  onClearFilters,
  isEmpty,
  empty,
  pagination,
  children,
}: ListPageTemplateProps) {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

  const {
    t: tRestaurant,
  } =
    useTranslation(
      "restaurant/common",
    );

  return (
    <section className="space-y-5">
      <PageHeader
        title={
          <span className="inline-flex items-center gap-2.5">
            {title}

            {total !== undefined &&
              status === "ready" && (
                <span
                  className="
                    rounded-chip
                    border
                    border-brand-primary/20
                    bg-brand-soft
                    px-2
                    py-0.5
                    type-label
                    font-semibold
                    tabular-nums
                    text-brand-primary
                  "
                >
                  {total}
                </span>
              )}
          </span>
        }
        description={description}
        actions={primaryAction}
      />

      {summary}

      {(search || filters) && (
        <div
          className="
            flex
            flex-col
            gap-3
            lg:flex-row
            lg:items-center
            lg:justify-between
          "
        >
          {search && (
            <DebouncedSearch
              value={search.value}
              onChange={search.onChange}
              placeholder={
                search.placeholder ??
                t("composite.searchPlaceholder")
              }
              searchLabel={t("composite.searchLabel")}
              clearLabel={t("composite.clearSearch")}
            />
          )}

          {filters}
        </div>
      )}

      <div
        className="
          overflow-hidden
          rounded-card
          border
          border-border
          bg-surface
          shadow-sm
          dark:shadow-none
        "
      >
        {status === "loading" ? (
          <ListSkeleton />
        ) : status === "error" ? (
          <div className="py-8">
            {loadErrorOf(error).forbidden ? (
              <ErrorState
                icon={<LockKeyhole aria-hidden="true" />}
                title={t("composite.forbiddenTitle")}
                description={
                  loadErrorOf(error).permission
                    ? t("composite.forbiddenNeeds", { permission: loadErrorOf(error).permission })
                    : t("composite.forbiddenDescription")
                }
              />
            ) : (
              <ErrorState
                title={t("composite.errorTitle")}
                description={t("composite.errorDescription")}
                retryLabel={t("composite.retry")}
                onRetry={onRetry}
              />
            )}
          </div>
        ) : isEmpty ? (
          <div className="py-8">
            {isFiltered ? (
              <EmptyState
                icon={
                  <SearchX
                    aria-hidden="true"
                    className="size-6"
                  />
                }
                title={tRestaurant("list.noResults.title")}
                description={tRestaurant(
                  "list.noResults.description",
                )}
                action={
                  onClearFilters ? (
                    <Button
                      variant="outline"
                      onClick={onClearFilters}
                    >
                      {t("composite.clearFilters")}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <EmptyState
                icon={empty.icon}
                title={empty.title}
                description={empty.description}
                action={empty.action}
              />
            )}
          </div>
        ) : (
          children
        )}
      </div>

      {pagination &&
        status === "ready" &&
        !isEmpty &&
        pagination.pageCount > 1 && (
          <div className="flex justify-center">
            <Pagination
              page={pagination.page}
              pageCount={pagination.pageCount}
              onPageChange={pagination.onPageChange}
              previousLabel={t("composite.previous")}
              nextLabel={t("composite.next")}
              statusLabel={t(
                "composite.paginationStatus",
                {
                  page: pagination.page,
                  pageCount: pagination.pageCount,
                },
              )}
              getPageLabel={(page) =>
                t("composite.goToPage", {
                  page,
                })
              }
              ariaLabel={t("composite.paginationStatus", {
                page: pagination.page,
                pageCount: pagination.pageCount,
              })}
            />
          </div>
        )}
    </section>
  );
}

/*
 * Local input, URL updated 300ms after the
 * user stops typing (no request per key).
 */
function DebouncedSearch({
  value,
  onChange,
  placeholder,
  searchLabel,
  clearLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  searchLabel: string;
  clearLabel: string;
}) {
  const [draft, setDraft] =
    useState(value);

  /*
   * Follow outside changes (Back button,
   * "Clear filters").
   */
  const [lastValue, setLastValue] =
    useState(value);

  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value);
  }

  useEffect(() => {
    if (draft === value) {
      return;
    }

    const timer =
      window.setTimeout(
        () => onChange(draft.trim()),
        300,
      );

    return () =>
      window.clearTimeout(timer);
  }, [draft, value, onChange]);

  return (
    <div className="w-full lg:max-w-md">
      <SearchBar
        value={draft}
        onValueChange={setDraft}
        onSubmit={() => onChange(draft.trim())}
        placeholder={placeholder}
        searchLabel={searchLabel}
        clearLabel={clearLabel}
      />
    </div>
  );
}

function ListSkeleton() {
  return (
    <div
      aria-busy="true"
      className="divide-y divide-border"
    >
      {Array.from(
        { length: 6 },
        (_, index) => (
          <div
            key={index}
            className="
              flex
              items-center
              gap-4
              px-5
              py-4
            "
          >
            <Skeleton className="size-9 shrink-0 rounded-full" />

            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/4" />
            </div>

            <Skeleton className="hidden h-6 w-20 rounded-chip sm:block" />
          </div>
        ),
      )}
    </div>
  );
}
