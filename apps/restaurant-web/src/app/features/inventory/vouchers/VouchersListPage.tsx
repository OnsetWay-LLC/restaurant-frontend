import {
  useMemo,
} from "react";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  FileStack,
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
  buttonVariants,
  ChoiceChip,
  DataTable,
  FormField,
  Input,
  SegmentedControl,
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
  VoucherAutomaticBadge,
  VoucherStatusBadge,
} from "./components/voucher-badges";

import {
  useVoucherTypeLabel,
} from "./use-voucher-type-label";

import {
  sortVoucherTypes,
} from "./voucher-logic";

import {
  useVoucherCount,
  useVouchers,
  useVoucherTypes,
} from "./vouchers.queries";

import {
  VOUCHER_STATUSES,
  type Voucher,
  type VoucherDirection,
  type VoucherStatus,
} from "./vouchers.types";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * VOUCHERS — /inventory/vouchers
 * ==========================================
 *
 * GET /inventory/vouchers (inv.voucher.view,
 * Inventory Completion v1.5 §5.7), newest
 * first, filtered by the user's branches.
 *
 * - Out / In tabs (?direction=), with counts
 * - status chips, type, warehouse, from / to
 *   (created date), search by number or
 *   reference
 * - columns: number, type, warehouse,
 *   supplier, reference, lines, cost, status,
 *   date — the number opens the voucher
 * - "New stock-out" / "New stock-in"
 *   (inv.voucher.create) → the voucher form
 */
export function VouchersListPage() {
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

  const typeLabel =
    useVoucherTypeLabel();

  const canCreate =
    useCan(INV.voucherCreate);

  const lookups =
    useInventoryLookups({
      withItems: false,
      withUnits: false,
    });

  const list =
    useListUrlState([
      "direction",
      "status",
      "type",
      "warehouse",
      "from",
      "to",
    ]);

  const direction: VoucherDirection =
    list.filters.direction === "in"
      ? "in"
      : "out";

  const status =
    VOUCHER_STATUSES.includes(
      list.filters.status as VoucherStatus,
    )
      ? (list.filters.status as VoucherStatus)
      : undefined;

  const typesQuery =
    useVoucherTypes({
      direction,
      includeInactive: true,
    });

  const params = {
    direction,
    status,
    voucherTypeId:
      list.filters.type ?? undefined,
    warehouseId:
      list.filters.warehouse ?? undefined,
    search: list.search,
    dateFrom:
      list.filters.from ?? undefined,
    dateTo:
      list.filters.to ?? undefined,
  };

  const query =
    useVouchers({
      ...params,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const inCount =
    useVoucherCount({
      direction: "in",
    });

  const outCount =
    useVoucherCount({
      direction: "out",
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

  const typeName =
    (voucher: Voucher) =>
      typeLabel({
        code: voucher.typeCode,
        name: voucher.typeName,
      });

  const columns =
    useMemo<DataTableColumnDef<Voucher>[]>(
      () => [
        {
          id: "number",
          header: t("vouchers.columns.number"),
          cell: ({ row }) => (
            <Link
              to={`/inventory/vouchers/${row.original.id}`}
              dir="ltr"
              className="font-mono font-semibold text-fg transition-colors hover:text-brand-primary"
            >
              {row.original.number}
            </Link>
          ),
        },
        {
          id: "type",
          header: t("vouchers.columns.type"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg">
              {typeName(row.original)}
            </span>
          ),
        },
        {
          id: "warehouse",
          header: t("vouchers.columns.warehouse"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg">
              {row.original.warehouseName}
            </span>
          ),
        },
        {
          id: "party",
          header: t("vouchers.columns.supplierRef"),
          cell: ({ row }) => (
            <div className="min-w-0">
              {row.original.supplierName && (
                <p className="truncate type-body-sm text-fg">
                  {row.original.supplierName}
                </p>
              )}
              {row.original.referenceNo && (
                <p
                  dir="ltr"
                  className="truncate text-start type-caption text-fg-secondary"
                >
                  {row.original.referenceNo}
                </p>
              )}
              {!row.original.supplierName &&
                !row.original.referenceNo &&
                (row.original.isAutomatic ? (
                  <span className="type-caption text-fg-muted">
                    {t("vouchers.automatic.noReference")}
                  </span>
                ) : (
                  <span className="text-fg-muted">
                    —
                  </span>
                ))}
            </div>
          ),
        },
        {
          id: "lines",
          header: t("vouchers.columns.lines"),
          cell: ({ row }) => (
            <span className="type-body-sm tabular-nums text-fg">
              {row.original.linesCount}
            </span>
          ),
        },
        {
          id: "cost",
          header: t("vouchers.columns.cost"),
          cell: ({ row }) =>
            row.original.totalCost ? (
              <span className="type-body-sm font-semibold tabular-nums text-fg">
                {money.format(
                  row.original.totalCost,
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
          header: t("vouchers.columns.status"),
          cell: ({ row }) => (
            <div className="flex flex-wrap items-center gap-1.5">
              <VoucherStatusBadge
                status={row.original.status}
              />
              {row.original.isAutomatic && (
                <VoucherAutomaticBadge />
              )}
            </div>
          ),
        },
        {
          id: "date",
          header: t("vouchers.columns.date"),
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
      // typeName follows typeLabel
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, locale, money, typeLabel],
    );

  const newButtons =
    canCreate ? (
      <div className="flex flex-wrap gap-2">
        <Link
          to="/inventory/vouchers/new?direction=out"
          className={buttonVariants({
            variant:
              direction === "out"
                ? "primary"
                : "outline",
          })}
        >
          <ArrowUpFromLine
            aria-hidden="true"
            className="size-4"
          />
          {t("vouchers.newOut")}
        </Link>
        <Link
          to="/inventory/vouchers/new?direction=in"
          className={buttonVariants({
            variant:
              direction === "in"
                ? "primary"
                : "outline",
          })}
        >
          <ArrowDownToLine
            aria-hidden="true"
            className="size-4"
          />
          {t("vouchers.newIn")}
        </Link>
      </div>
    ) : null;

  const isFiltered =
    Boolean(list.search) ||
    Boolean(status) ||
    Boolean(list.filters.type) ||
    Boolean(list.filters.warehouse) ||
    Boolean(list.filters.from) ||
    Boolean(list.filters.to);

  return (
    <ListPageTemplate
      title={t("vouchers.title")}
      description={t(
        "vouchers.description",
      )}
      total={
        query.data
          ? total
          : undefined
      }
      primaryAction={newButtons}
      search={{
        value: list.search,
        onChange: list.setSearch,
        placeholder: t(
          "vouchers.search",
        ),
      }}
      filters={
        <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="w-full lg:w-72">
            <SegmentedControl
              aria-label={t(
                "vouchers.filters.direction",
              )}
              dir={i18n.dir()}
              size="sm"
              value={direction}
              onValueChange={(value) =>
                list.setFilters({
                  direction:
                    value === "out"
                      ? null
                      : value,
                  type: null,
                })
              }
              options={[
                {
                  value: "out",
                  label: t(
                    "vouchers.direction.out",
                  ),
                  count: outCount.data,
                },
                {
                  value: "in",
                  label: t(
                    "vouchers.direction.in",
                  ),
                  count: inCount.data,
                },
              ]}
            />
          </div>
          <div
            role="group"
            aria-label={t(
              "vouchers.filters.status",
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
              {t("vouchers.filters.allStatuses")}
            </ChoiceChip>
            {VOUCHER_STATUSES.map(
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
                    `vouchers.status.${value}`,
                  )}
                </ChoiceChip>
              ),
            )}
          </div>
        </div>
      }
      summary={
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <FormField
            id="vouchers-type"
            label={t("vouchers.filters.type")}
            className="gap-1"
          >
            <Select
              aria-label={t(
                "vouchers.filters.type",
              )}
              dir={i18n.dir()}
              value={
                list.filters.type ??
                "all"
              }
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
                    "vouchers.filters.allTypes",
                  ),
                },
                ...sortVoucherTypes(
                  typesQuery.data ?? [],
                  locale,
                ).map(
                  (type) => ({
                    value: type.id,
                    label: typeLabel(type),
                  }),
                ),
              ]}
            />
          </FormField>
          <FormField
            id="vouchers-warehouse"
            label={t("vouchers.filters.warehouse")}
            className="gap-1"
          >
            <Select
              aria-label={t(
                "vouchers.filters.warehouse",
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
            id="vouchers-from"
            label={t("vouchers.filters.from")}
            className="gap-1"
          >
            <Input
              id="vouchers-from"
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
            id="vouchers-to"
            label={t("vouchers.filters.to")}
            className="gap-1"
          >
            <Input
              id="vouchers-to"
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
      onClearFilters={() => {
        list.clearAll();
      }}
      isEmpty={
        rows.length === 0
      }
      empty={{
        icon: (
          <FileStack
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("vouchers.empty.title"),
        description: t(
          `vouchers.empty.${direction}`,
        ),
        action: newButtons,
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
            (voucher) => (
              <li
                key={voucher.id}
                className="space-y-1.5 px-4 py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <Link
                    to={`/inventory/vouchers/${voucher.id}`}
                    dir="ltr"
                    className="font-mono font-semibold text-fg hover:text-brand-primary"
                  >
                    {voucher.number}
                  </Link>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {voucher.isAutomatic && (
                      <VoucherAutomaticBadge />
                    )}
                    <VoucherStatusBadge
                      status={voucher.status}
                    />
                  </div>
                </div>
                <p className="type-body-sm text-fg">
                  {typeName(voucher)}
                  <span className="text-fg-muted">
                    {" · "}
                    {voucher.warehouseName}
                  </span>
                </p>
                <p className="type-caption text-fg-secondary">
                  {t("vouchers.linesCount", {
                    count:
                      voucher.linesCount,
                  })}
                  {voucher.totalCost
                    ? ` · ${money.format(
                        voucher.totalCost,
                      )}`
                    : ""}
                  {" · "}
                  {formatDay(
                    voucher.createdAt.slice(0, 10),
                    locale,
                  )}
                </p>
              </li>
            ),
          )}
        </ul>
      </div>
    </ListPageTemplate>
  );
}
