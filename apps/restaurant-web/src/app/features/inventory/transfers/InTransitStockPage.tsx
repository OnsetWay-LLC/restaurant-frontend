import {
  useMemo,
} from "react";

import {
  Truck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  DataTable,
  FormField,
  Select,
  StatTile,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  fromUnits,
  sumUnits,
  useMoney,
} from "../../../lib/money";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  TransferRoute,
} from "./components/transfer-badges";

import {
  useInTransitStock,
} from "./transfers.queries";

import type {
  InTransitRow,
} from "./transfers.types";

/*
 * ==========================================
 * GOODS IN TRANSIT — /inventory/transfers/in-transit
 * ==========================================
 *
 * GET /transfers/in-transit-stock
 * (trf.in_transit_stock.view, v1.5 §4.9)
 *
 * What left a warehouse and hasn't arrived:
 * transfer, from → to, item, batch, quantity,
 * value, sent on, expected. Total value on
 * top (= the "Goods in transit" account).
 * Branch filter (source or destination).
 */
export function InTransitStockPage() {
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

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const {
    branches,
  } =
    useBranchContext();

  const list =
    useListUrlState([
      "branch",
    ]);

  const query =
    useInTransitStock({
      branchId:
        list.filters.branch ??
        undefined,
    });

  const rows =
    useMemo(
      () => query.data ?? [],
      [query.data],
    );

  const totalValue =
    useMemo(
      () =>
        fromUnits(
          sumUnits(
            rows.map(
              (row) => row.value,
            ),
          ),
        ),
      [rows],
    );

  const columns =
    useMemo<DataTableColumnDef<InTransitRow>[]>(
      () => [
        {
          id: "transfer",
          header: t("transfers.columns.number"),
          cell: ({ row }) => (
            <Link
              to={`/inventory/transfers/${row.original.transferId}`}
              dir="ltr"
              className="font-mono font-semibold text-fg hover:text-brand-primary"
            >
              {row.original.transferNumber}
            </Link>
          ),
        },
        {
          id: "route",
          header: t("transfers.columns.route"),
          cell: ({ row }) => (
            <TransferRoute
              from={lookups.warehouseName(
                row.original.sourceWarehouseId,
              )}
              to={lookups.warehouseName(
                row.original.destinationWarehouseId,
              )}
              className="type-body-sm text-fg"
            />
          ),
        },
        {
          id: "item",
          header: t("transfers.inTransit.item"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="truncate type-body-sm font-medium text-fg">
                {row.original.itemName}
              </p>
              {row.original.batchNo && (
                <p
                  dir="ltr"
                  className="text-start font-mono type-caption text-fg-secondary"
                >
                  {row.original.batchNo}
                </p>
              )}
            </div>
          ),
        },
        {
          id: "qty",
          header: t("transfers.inTransit.qtyColumn"),
          cell: ({ row }) => (
            <span className="type-body-sm font-semibold tabular-nums text-fg">
              {Number(row.original.qty).toLocaleString(locale, {
                maximumFractionDigits: 4,
              })}
            </span>
          ),
        },
        {
          id: "value",
          header: t("transfers.inTransit.value"),
          cell: ({ row }) => (
            <span className="type-body-sm tabular-nums text-fg">
              {money.format(
                row.original.value,
              )}
            </span>
          ),
        },
        {
          id: "issued",
          header: t("transfers.inTransit.issuedAt"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg-secondary">
              {row.original.issuedAt
                ? formatDateTime(
                    row.original.issuedAt,
                    locale,
                  )
                : "—"}
            </span>
          ),
        },
        {
          id: "arrival",
          header: t("transfers.columns.arrival"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg-secondary">
              {row.original.expectedArrivalAt
                ? formatDateTime(
                    row.original.expectedArrivalAt,
                    locale,
                  )
                : "—"}
            </span>
          ),
        },
      ],
      [t, locale, money, lookups],
    );

  return (
    <ListPageTemplate
      title={t("transfers.inTransit.title")}
      description={t(
        "transfers.inTransit.description",
      )}
      total={
        query.data
          ? rows.length
          : undefined
      }
      summary={
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            icon={<Truck />}
            label={t("transfers.inTransit.totalValue")}
            value={`${money.format(totalValue)} ${money.currency ?? ""}`}
          />
          {branches.length > 1 && (
            <FormField
              id="in-transit-branch"
              label={t("transfers.filters.branch")}
              className="gap-1"
            >
              <Select
                aria-label={t(
                  "transfers.filters.branch",
                )}
                dir={i18n.dir()}
                value={
                  list.filters.branch ??
                  "all"
                }
                onValueChange={(value) =>
                  list.setFilter(
                    "branch",
                    value === "all"
                      ? null
                      : value,
                  )
                }
                options={[
                  {
                    value: "all",
                    label: t(
                      "transfers.filters.allBranches",
                    ),
                  },
                  ...branches.map(
                    (branch) => ({
                      value: branch.id,
                      label: branch.name,
                    }),
                  ),
                ]}
              />
            </FormField>
          )}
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
      isFiltered={Boolean(
        list.filters.branch,
      )}
      onClearFilters={() => {
        list.clearAll();
      }}
      isEmpty={
        rows.length === 0
      }
      empty={{
        icon: (
          <Truck
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("transfers.inTransit.empty.title"),
        description: t(
          "transfers.inTransit.empty.description",
        ),
      }}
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
          (row) => (
            <li
              key={row.key}
              className="space-y-1 px-4 py-3"
            >
              <div className="flex items-center justify-between gap-3">
                <Link
                  to={`/inventory/transfers/${row.transferId}`}
                  dir="ltr"
                  className="font-mono font-semibold text-fg"
                >
                  {row.transferNumber}
                </Link>
                <span className="type-body-sm font-semibold tabular-nums text-fg">
                  {money.format(row.value)}
                </span>
              </div>
              <p className="type-body-sm text-fg">
                {row.itemName}
              </p>
              <TransferRoute
                from={lookups.warehouseName(
                  row.sourceWarehouseId,
                )}
                to={lookups.warehouseName(
                  row.destinationWarehouseId,
                )}
                className="type-caption text-fg-secondary"
              />
            </li>
          ),
        )}
      </ul>
    </ListPageTemplate>
  );
}
