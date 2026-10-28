import {
  useMemo,
  useState,
} from "react";

import {
  ClipboardList,
  Plus,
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
  ChoiceChip,
  DataTable,
  FormField,
  Meter,
  Select,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useMoney,
} from "../../../lib/money";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  INV,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  CountStatusBadge,
  CountTypeBadge,
} from "./components/count-badges";

import {
  NewCountSheet,
} from "./components/NewCountSheet";

import {
  isCountType,
} from "./count-logic";

import {
  useCounts,
} from "./counts.queries";

import {
  COUNT_STATUSES,
  COUNT_TYPES,
  type Count,
  type CountStatus,
} from "./counts.types";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * STOCK COUNTS — /inventory/counts
 * ==========================================
 *
 * GET /inventory/stock-counts (inv.count.update,
 * v1.5 §2.4), newest first.
 *
 * - status chips, kind, warehouse
 * - columns: number, warehouse (+ shelf),
 *   kind, progress (counted / lines), value
 *   of the differences (after approval),
 *   status, date — the number opens the
 *   count sheet
 * - "New count" (inv.count.create)
 */
export function StockCountsListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const money =
    useMoney();

  const canCreate =
    useCan(INV.countCreate);

  const lookups =
    useInventoryLookups({
      withItems: false,
      withUnits: false,
    });

  const list =
    useListUrlState([
      "status",
      "type",
      "warehouse",
    ]);

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const status =
    COUNT_STATUSES.includes(
      list.filters.status as CountStatus,
    )
      ? (list.filters.status as CountStatus)
      : undefined;

  const type =
    isCountType(list.filters.type)
      ? list.filters.type
      : undefined;

  const query =
    useCounts({
      page: list.page,
      limit: PAGE_SIZE,
      status,
      type,
      warehouseId:
        list.filters.warehouse ??
        undefined,
    });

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
    useMemo<DataTableColumnDef<Count>[]>(
      () => [
        {
          id: "number",
          header: t("counts.columns.number"),
          cell: ({ row }) => (
            <Link
              to={`/inventory/counts/${row.original.id}`}
              dir="ltr"
              className="font-mono font-semibold text-fg transition-colors hover:text-brand-primary"
            >
              {row.original.number}
            </Link>
          ),
        },
        {
          id: "warehouse",
          header: t("counts.columns.warehouse"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="truncate type-body-sm text-fg">
                {row.original.warehouseName}
              </p>
              {row.original.locationCode && (
                <p className="type-caption text-fg-secondary">
                  {t("counts.shelfOnly")}{" "}
                  <span
                    dir="ltr"
                    className="font-mono"
                  >
                    {row.original.locationCode}
                  </span>
                </p>
              )}
            </div>
          ),
        },
        {
          id: "type",
          header: t("counts.columns.type"),
          cell: ({ row }) => (
            <CountTypeBadge
              type={row.original.type}
            />
          ),
        },
        {
          id: "progress",
          header: t("counts.columns.progress"),
          cell: ({ row }) => (
            <Progress
              count={row.original}
            />
          ),
        },
        {
          id: "variance",
          header: t("counts.columns.variance"),
          cell: ({ row }) =>
            row.original.status === "posted" &&
            row.original.totalVarianceValue !== null ? (
              <span
                className={`type-body-sm font-semibold tabular-nums ${
                  Number(row.original.totalVarianceValue) < 0
                    ? "text-danger"
                    : Number(row.original.totalVarianceValue) > 0
                      ? "text-success"
                      : "text-fg-secondary"
                }`}
              >
                {money.format(
                  row.original.totalVarianceValue,
                )}
              </span>
            ) : (
              <span className="text-fg-muted">
                —
              </span>
            ),
        },
        {
          id: "status",
          header: t("counts.columns.status"),
          cell: ({ row }) => (
            <CountStatusBadge
              status={row.original.status}
            />
          ),
        },
        {
          id: "date",
          header: t("counts.columns.date"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg-secondary">
              {formatDay(
                row.original.createdAt.slice(0, 10),
                locale,
              )}
            </span>
          ),
        },
      ],
      [t, locale, money],
    );

  const newButton =
    canCreate ? (
      <Button
        onClick={() =>
          setCreating(true)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("counts.new")}
      </Button>
    ) : null;

  const isFiltered =
    Boolean(status) ||
    Boolean(type) ||
    Boolean(list.filters.warehouse);

  return (
    <>
      <ListPageTemplate
        title={t("counts.title")}
        description={t(
          "counts.description",
        )}
        total={
          query.data
            ? total
            : undefined
        }
        primaryAction={newButton}
        filters={
          <div
            role="group"
            aria-label={t(
              "counts.filters.status",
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
              {t("counts.filters.allStatuses")}
            </ChoiceChip>
            {COUNT_STATUSES.map(
              (value) => (
                <ChoiceChip
                  key={value}
                  selected={
                    status === value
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
                    `counts.status.${value}`,
                  )}
                </ChoiceChip>
              ),
            )}
          </div>
        }
        summary={
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <FormField
              id="counts-warehouse"
              label={t("counts.filters.warehouse")}
              className="gap-1"
            >
              <Select
                aria-label={t(
                  "counts.filters.warehouse",
                )}
                dir={i18n.dir()}
                value={
                  list.filters.warehouse ??
                  "all"
                }
                onValueChange={(value) =>
                  list.setFilter(
                    "warehouse",
                    value === "all"
                      ? null
                      : value,
                  )
                }
                options={[
                  {
                    value: "all",
                    label: t(
                      "balances.filters.allWarehouses",
                    ),
                  },
                  ...lookups.pickableWarehouses.map(
                    (warehouse) => ({
                      value: warehouse.id,
                      label: warehouse.name,
                    }),
                  ),
                ]}
              />
            </FormField>
            <FormField
              id="counts-type"
              label={t("counts.filters.type")}
              className="gap-1"
            >
              <Select
                aria-label={t(
                  "counts.filters.type",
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
                      "counts.filters.allTypes",
                    ),
                  },
                  ...COUNT_TYPES.map(
                    (value) => ({
                      value,
                      label: t(
                        `counts.type.${value}.label`,
                      ),
                    }),
                  ),
                ]}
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
        onClearFilters={() => {
          list.clearAll();
        }}
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <ClipboardList
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("counts.empty.title"),
          description: t(
            "counts.empty.description",
          ),
          action: newButton,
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
              (count) => (
                <li
                  key={count.id}
                  className="space-y-2 px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      to={`/inventory/counts/${count.id}`}
                      dir="ltr"
                      className="font-mono font-semibold text-fg hover:text-brand-primary"
                    >
                      {count.number}
                    </Link>
                    <CountStatusBadge
                      status={count.status}
                    />
                  </div>
                  <p className="type-body-sm text-fg">
                    {count.warehouseName}
                    <span className="text-fg-muted">
                      {" · "}
                      {t(
                        `counts.type.${count.type}.label`,
                      )}
                      {" · "}
                      {formatDay(
                        count.createdAt.slice(0, 10),
                        locale,
                      )}
                    </span>
                  </p>
                  <Progress
                    count={count}
                  />
                </li>
              ),
            )}
          </ul>
        </div>
      </ListPageTemplate>

      {creating && (
        <NewCountSheet
          onOpenChange={setCreating}
          defaultWarehouseId={
            list.filters.warehouse ??
            undefined
          }
        />
      )}
    </>
  );
}

/*
 * ███████░░░  12 / 20
 */
function Progress({
  count,
}: {
  count: Count;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const done =
    count.linesTotal > 0 &&
    count.linesCounted >=
      count.linesTotal;

  return (
    <div className="flex min-w-32 items-center gap-2">
      <Meter
        value={count.linesCounted}
        max={Math.max(
          count.linesTotal,
          1,
        )}
        tone={
          done
            ? "success"
            : "brand"
        }
        label={t("counts.progressLabel", {
          counted: count.linesCounted,
          total: count.linesTotal,
        })}
        className="flex-1"
      />
      <span className="shrink-0 type-caption tabular-nums text-fg-secondary">
        {count.linesCounted}/{count.linesTotal}
      </span>
    </div>
  );
}
