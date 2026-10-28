import {
  useMemo,
} from "react";

import {
  CalendarClock,
  Layers,
  Settings2,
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
  buttonVariants,
  ChoiceChip,
  Combobox,
  DataTable,
  FormField,
  Select,
  Switch,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  BatchStatusBadge,
  ExpiryText,
} from "../components/inventory-badges";

import {
  isolate,
} from "../inventory-format";

import {
  INV,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  BATCH_STATUS_STYLE,
} from "./batch-logic";

import {
  useBatches,
} from "./batches.queries";

import {
  BATCH_STATUSES,
  type BatchRow,
  type BatchStatus,
} from "./batches.types";

const PAGE_SIZE = 20;

const WITHIN_DAYS = [
  "7",
  "14",
  "30",
  "60",
  "90",
] as const;

/*
 * ==========================================
 * BATCHES — /inventory/batches
 * ==========================================
 *
 * GET /inventory/batches (inv.batch.view,
 * Batches v1.2 §5) — one row per batch and
 * warehouse, soonest expiry first, only in
 * the user's branches.
 *
 * Filters (all in the URL, so a link from
 * the home card opens the same list):
 * - status chips: active / near expiry /
 *   expired / blocked (+ used up, shown only
 *   with "include used up")
 * - "ending within N days" (expired ones
 *   with stock too)
 * - item, warehouse; the header's branch
 * - "include used up" (hidden by default)
 *
 * The batch number opens the batch page.
 * "Near expiry" = the alert window from the
 * inventory settings (shown, with a link
 * for whoever may change it).
 */
export function BatchesListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const list =
    useListUrlState([
      "status",
      "within",
      "item",
      "warehouse",
      "depleted",
    ]);

  const {
    selectedBranchId,
  } =
    useBranchContext();

  const branchId =
    selectedBranchId &&
    selectedBranchId !== ALL_BRANCHES
      ? selectedBranchId
      : undefined;

  const lookups =
    useInventoryLookups();

  const canConfigure =
    useCan(INV.settingsConfigure);

  const includeDepleted =
    list.filters.depleted === "1";

  const status =
    BATCH_STATUSES.includes(
      list.filters.status as BatchStatus,
    ) &&
    (includeDepleted ||
      list.filters.status !== "depleted")
      ? (list.filters.status as BatchStatus)
      : undefined;

  const within =
    WITHIN_DAYS.includes(
      list.filters.within as (typeof WITHIN_DAYS)[number],
    )
      ? Number(list.filters.within)
      : undefined;

  const query =
    useBatches({
      page: list.page,
      limit: PAGE_SIZE,
      status,
      expiringWithinDays: within,
      itemId:
        list.filters.item,
      warehouseId:
        list.filters.warehouse,
      branchId,
      includeDepleted,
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
    useMemo<DataTableColumnDef<BatchRow>[]>(
      () => [
        {
          id: "batch",
          header: t("batches.columns.batch"),
          cell: ({ row }) => (
            <BatchLink row={row.original} />
          ),
        },
        {
          id: "item",
          header: t("batches.columns.item"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="truncate font-semibold text-fg">
                {row.original.itemName}
              </p>
              {row.original.sku && (
                <p
                  dir="ltr"
                  className="truncate type-caption font-mono text-fg-muted"
                >
                  {row.original.sku}
                </p>
              )}
            </div>
          ),
        },
        {
          id: "warehouse",
          header: t("batches.columns.warehouse"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="truncate type-body-sm text-fg">
                {lookups.warehouseName(
                  row.original.warehouseId,
                )}
              </p>
              <p className="truncate type-caption text-fg-muted">
                {lookups.branchName(
                  row.original.branchId,
                )}
              </p>
            </div>
          ),
        },
        {
          id: "expiry",
          header: t("batches.columns.expiry"),
          cell: ({ row }) => (
            <ExpiryText
              expiryDate={row.original.expiryDate}
              daysToExpiry={row.original.daysToExpiry}
              status={row.original.status}
            />
          ),
        },
        {
          id: "qty",
          header: () => (
            <span className="block text-end">
              {t("batches.columns.qty")}
            </span>
          ),
          cell: ({ row }) => (
            <div className="text-end">
              <p className="font-bold tabular-nums text-fg">
                {lookups.qtyWithUnit(
                  row.original.qtyOnHand,
                  row.original.baseUomId,
                )}
              </p>
              <p className="type-caption text-fg-muted">
                {t("batches.ofReceived", {
                  qty: lookups.qtyWithUnit(
                    row.original.qtyReceived,
                    row.original.baseUomId,
                  ),
                })}
              </p>
            </div>
          ),
        },
        {
          id: "status",
          header: t("batches.columns.status"),
          cell: ({ row }) => (
            <BatchStatusBadge
              status={row.original.status}
            />
          ),
        },
      ],
      [t, lookups],
    );

  const isFiltered =
    Boolean(status) ||
    Boolean(within) ||
    Boolean(list.filters.item) ||
    Boolean(list.filters.warehouse) ||
    includeDepleted;

  const chips =
    BATCH_STATUSES.filter(
      (value) =>
        value !== "depleted" ||
        includeDepleted,
    );

  return (
    <ListPageTemplate
      title={t("batches.title")}
      description={t(
        "batches.description",
      )}
      total={
        query.data
          ? total
          : undefined
      }
      primaryAction={
        canConfigure ? (
          <Link
            to="/settings/inventory"
            className={buttonVariants({
              variant: "outline",
            })}
          >
            <Settings2
              aria-hidden="true"
              className="size-4"
            />
            {t("batches.alertSettings")}
          </Link>
        ) : undefined
      }
      summary={
        <div className="space-y-3">
          {query.data && (
            <p className="flex items-center gap-2 type-body-sm text-fg-secondary">
              <CalendarClock
                aria-hidden="true"
                className="size-4 text-warning"
              />
              {t("batches.alertWindow", {
                count:
                  query.data
                    .nearExpiryAlertDays,
              })}
            </p>
          )}

          <div
            role="group"
            aria-label={t(
              "batches.filters.status",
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
              {t("batches.filters.allStatuses")}
            </ChoiceChip>
            {chips.map(
              (value) => {
                const Icon =
                  BATCH_STATUS_STYLE[value]
                    .icon;

                return (
                  <ChoiceChip
                    key={value}
                    selected={
                      status === value
                    }
                    icon={<Icon />}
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
                      `batches.status.${value}`,
                    )}
                  </ChoiceChip>
                );
              },
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <FormField
              id="batches-item"
              label={t("batches.filters.item")}
              className="gap-1"
            >
              <Combobox
                id="batches-item"
                options={[
                  {
                    value: "",
                    label: t(
                      "balances.filters.allItems",
                    ),
                  },
                  ...lookups.items.map(
                    (item) => ({
                      value: item.id,
                      label: item.name,
                      keywords: item.sku
                        ? [item.sku]
                        : [],
                    }),
                  ),
                ]}
                value={
                  list.filters.item ??
                  ""
                }
                onValueChange={(value) =>
                  list.setFilter(
                    "item",
                    value || null,
                  )
                }
                placeholder={t(
                  "balances.filters.allItems",
                )}
                emptyLabel={t(
                  "common.noMatches",
                )}
              />
            </FormField>
            <FormField
              id="batches-warehouse"
              label={t(
                "batches.filters.warehouse",
              )}
              className="gap-1"
            >
              <Combobox
                id="batches-warehouse"
                options={[
                  {
                    value: "",
                    label: t(
                      "balances.filters.allWarehouses",
                    ),
                  },
                  ...lookups.warehouses.map(
                    (warehouse) => ({
                      value:
                        warehouse.id,
                      label:
                        warehouse.name,
                    }),
                  ),
                ]}
                value={
                  list.filters.warehouse ??
                  ""
                }
                onValueChange={(value) =>
                  list.setFilter(
                    "warehouse",
                    value || null,
                  )
                }
                placeholder={t(
                  "balances.filters.allWarehouses",
                )}
                emptyLabel={t(
                  "common.noMatches",
                )}
              />
            </FormField>
            <FormField
              id="batches-within"
              label={t(
                "batches.filters.within",
              )}
              className="gap-1"
            >
              <Select
                aria-label={t(
                  "batches.filters.within",
                )}
                value={
                  within
                    ? String(within)
                    : "any"
                }
                onValueChange={(value) =>
                  list.setFilter(
                    "within",
                    value === "any"
                      ? null
                      : value,
                  )
                }
                options={[
                  {
                    value: "any",
                    label: t(
                      "batches.filters.anyTime",
                    ),
                  },
                  ...WITHIN_DAYS.map(
                    (days) => ({
                      value: days,
                      label: t(
                        "batches.filters.withinDays",
                        {
                          count:
                            Number(days),
                        },
                      ),
                    }),
                  ),
                ]}
              />
            </FormField>
            <label className="flex items-center justify-between gap-3 self-end rounded-input border border-border px-3 py-2.5">
              <span className="type-body-sm text-fg">
                {t("batches.filters.includeDepleted")}
              </span>
              <Switch
                checked={includeDepleted}
                onCheckedChange={(checked) =>
                  list.setFilter(
                    "depleted",
                    checked
                      ? "1"
                      : null,
                  )
                }
              />
            </label>
          </div>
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
          <Layers
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("batches.empty.title"),
        description: t(
          "batches.empty.description",
        ),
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
            (row) => (
              <li
                key={row.key}
                className="space-y-2 px-4 py-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <BatchLink row={row} />
                    <p className="truncate font-semibold text-fg">
                      {row.itemName}
                    </p>
                    <p className="truncate type-caption text-fg-muted">
                      {lookups.warehouseName(
                        row.warehouseId,
                      )}
                    </p>
                  </div>
                  <div className="shrink-0 space-y-1 text-end">
                    <BatchStatusBadge
                      status={row.status}
                    />
                    <p className="font-bold tabular-nums text-fg">
                      {lookups.qtyWithUnit(
                        row.qtyOnHand,
                        row.baseUomId,
                      )}
                    </p>
                  </div>
                </div>
                <ExpiryText
                  expiryDate={row.expiryDate}
                  daysToExpiry={row.daysToExpiry}
                  status={row.status}
                />
              </li>
            ),
          )}
        </ul>
      </div>
    </ListPageTemplate>
  );
}

/*
 * Batch number (+ the supplier's) → the
 * batch page.
 */
function BatchLink({
  row,
}: {
  row: Pick<BatchRow, "batchId" | "batchNo" | "supplierRef">;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return (
    <div className="min-w-0">
      <Link
        to={`/inventory/batches/${row.batchId}`}
        dir="ltr"
        className="
          block
          max-w-full
          truncate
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
        {row.batchNo}
      </Link>
      {row.supplierRef && (
        <p className="truncate type-caption text-fg-muted">
          {t("batches.supplierRefShort", {
            ref: isolate(row.supplierRef),
          })}
        </p>
      )}
    </div>
  );
}
