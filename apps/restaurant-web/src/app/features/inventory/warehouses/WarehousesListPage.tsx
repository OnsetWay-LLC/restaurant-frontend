import {
  useMemo,
  useState,
} from "react";

import {
  Archive,
  Building2,
  CheckCircle2,
  MapPin,
  Plus,
  Snowflake,
  Warehouse as WarehouseIcon,
  Package,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  Can,
} from "@onsetway/access-control";

import {
  formatDate,
  formatRelativeTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ArchivedToggle,
  Badge,
  Button,
  DataTable,
  IconTile,
  RowActionsMenu,
  SegmentedControl,
  StatTile,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  StorageKindLabel,
  SystemWarehouseBadge,
  WarehouseStatusBadge,
  WarehouseTypeBadge,
} from "../components/inventory-badges";

import {
  STORAGE_KIND_ICON,
  WAREHOUSE_TYPE_ICON,
} from "../components/inventory-style";

import {
  INV,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  WarehouseFormSheet,
} from "./components/WarehouseFormSheet";

import {
  useWarehouseActions,
} from "./use-warehouse-actions";

import {
  countWarehouses,
  filterWarehouses,
  sortWarehouses,
} from "./warehouse-logic";

import {
  useArchivedWarehouses,
  useWarehouses,
} from "./warehouses.queries";

import {
  WAREHOUSE_STATUSES,
  type Warehouse,
  type WarehouseStatus,
} from "./warehouses.types";

/*
 * ==========================================
 * WAREHOUSES — /inventory/warehouses
 * ==========================================
 *
 * GET /inventory/warehouses (inv.warehouse.view)
 * — the server returns only what the user may
 * see (a branch manager: their branches).
 *
 * - summary tiles: how many, active, frozen,
 *   branches covered
 * - restaurant-wide warehouses first, then per
 *   branch; frozen rows show why
 * - search / status in the URL (the list is
 *   small: filtered in the browser)
 * - ⋯: open, edit, freeze / unfreeze
 * - "Show archived" (archive contract):
 *   ?status=archived, added dimmed after the
 *   live ones; ⋯ Restore brings one back
 * - "New warehouse" (inv.warehouse.create)
 */
export function WarehousesListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const navigate =
    useNavigate();

  const query =
    useWarehouses();

  const list =
    useListUrlState([
      "status",
      "archived",
    ]);

  const showArchived =
    list.filters.archived === "1";

  const archivedQuery =
    useArchivedWarehouses(
      showArchived,
    );

  const {
    branchName,
    locale,
  } =
    useInventoryLookups({
      withItems: false,
    });

  const statusFilter =
    WAREHOUSE_STATUSES.includes(
      list.filters.status as WarehouseStatus,
    )
      ? (list.filters.status as WarehouseStatus)
      : undefined;

  const [
    createOpen,
    setCreateOpen,
  ] =
    useState(false);

  const warehouses =
    useMemo(
      () => query.data ?? [],
      [query.data],
    );

  const actions =
    useWarehouseActions(
      warehouses,
    );

  /*
   * Archived ones come after the live ones
   * (search applies; the status tabs are for
   * live warehouses).
   */
  const rows =
    useMemo(
      () => [
        ...sortWarehouses(
          filterWarehouses(
            warehouses,
            {
              search:
                list.search,
              status:
                statusFilter,
            },
            branchName,
          ),
          branchName,
          locale,
        ),
        ...(showArchived
          ? sortWarehouses(
              filterWarehouses(
                archivedQuery.data ?? [],
                {
                  search:
                    list.search,
                },
                branchName,
              ),
              branchName,
              locale,
            )
          : []),
      ],
      [warehouses, archivedQuery.data, showArchived, list.search, statusFilter, branchName, locale],
    );

  const counts =
    useMemo(
      () =>
        countWarehouses(
          filterWarehouses(
            warehouses,
            {
              search:
                list.search,
            },
            branchName,
          ),
        ),
      [warehouses, list.search, branchName],
    );

  const totals =
    useMemo(
      () =>
        countWarehouses(
          warehouses,
        ),
      [warehouses],
    );

  const columns =
    useMemo<DataTableColumnDef<Warehouse>[]>(
      () => [
        {
          id: "name",
          header: t(
            "warehouses.columns.name",
          ),
          cell: ({ row }) => (
            <WarehouseNameCell
              warehouse={row.original}
              locale={locale}
            />
          ),
        },
        {
          id: "location",
          header: t(
            "warehouses.columns.location",
          ),
          cell: ({ row }) => (
            <div className="flex min-w-0 flex-col items-start gap-1">
              {!row.original.isSystem && (
                <WarehouseTypeBadge
                  type={row.original.type}
                />
              )}
              <span className="truncate type-body-sm text-fg-secondary">
                {branchName(
                  row.original.branchId,
                )}
              </span>
            </div>
          ),
        },
        {
          id: "status",
          header: t(
            "warehouses.columns.status",
          ),
          cell: ({ row }) =>
            row.original.archivedAt ? (
              <ArchivedBadge />
            ) : row.original.isSystem ? (
              <SystemWarehouseBadge />
            ) : (
              <WarehouseStatusBadge
                status={row.original.status}
              />
            ),
        },
        {
          id: "costing",
          header: t(
            "warehouses.columns.costing",
          ),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg-secondary">
              {t(
                `warehouses.costing.${row.original.costingMethod}`,
                {
                  defaultValue:
                    row.original.costingMethod,
                },
              )}
            </span>
          ),
        },
        {
          id: "actions",
          header: () => (
            <span className="sr-only">
              {t("common.actions")}
            </span>
          ),
          cell: ({ row }) => (
            <div className="flex justify-end">
              <RowActionsMenu
                dir={i18n.dir()}
                label={t(
                  "common.actionsFor",
                  {
                    name: row.original.name,
                  },
                )}
                items={actions.itemsFor(
                  row.original,
                )}
              />
            </div>
          ),
        },
      ],
      // itemsFor only changes with permissions
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, locale, branchName, actions.canUpdate, actions.canFreeze],
    );

  const createButton = (
    <Can permission={INV.warehouseCreate}>
      <Button
        onClick={() =>
          setCreateOpen(true)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("warehouses.add")}
      </Button>
    </Can>
  );

  return (
    <>
      <ListPageTemplate
          summary={
          query.data &&
          warehouses.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile
                icon={<WarehouseIcon />}
                label={t(
                  "warehouses.summary.total",
                )}
                value={totals.all}
              />
              <StatTile
                icon={<CheckCircle2 />}
                label={t(
                  "warehouses.summary.active",
                )}
                value={totals.active}
              />
              <StatTile
                icon={<Snowflake />}
                label={t(
                  "warehouses.summary.frozen",
                )}
                value={totals.frozen}
              />
              <StatTile
                icon={<MapPin />}
                label={t(
                  "warehouses.summary.branches",
                )}
                value={totals.branches}
              />
            </div>
          )
          }
          title={t("warehouses.title")}
          description={t(
            "warehouses.description",
          )}
          total={
            query.data
              ? rows.length
              : undefined
          }
          primaryAction={
            createButton
          }
          search={{
            value:
              list.search,
            onChange:
              list.setSearch,
            placeholder: t(
              "warehouses.search",
            ),
          }}
          filters={
            <div className="flex w-full flex-col gap-3 lg:w-auto lg:flex-row lg:items-center">
            <div className="w-full lg:w-96 lg:shrink-0">
              <SegmentedControl
                aria-label={t(
                  "warehouses.statusFilter",
                )}
                dir={i18n.dir()}
                size="sm"
                value={
                  statusFilter ??
                  "all"
                }
                onValueChange={(value) =>
                  list.setFilter(
                    "status",
                    value === "all"
                      ? null
                      : value,
                  )
                }
                options={[
                  "all",
                  ...WAREHOUSE_STATUSES,
                ].map(
                  (value) => ({
                    value,
                    label: t(
                      `warehouses.statusTabs.${value}`,
                    ),
                    count: query.data
                      ? counts[
                          value as
                            | "all"
                            | WarehouseStatus
                        ]
                      : undefined,
                  }),
                )}
              />
            </div>
            <ArchivedToggle
              checked={showArchived}
              onCheckedChange={(checked) =>
                list.setFilter(
                  "archived",
                  checked
                    ? "1"
                    : null,
                )
              }
              label={tCommon("archived.show")}
              hint={
                showArchived &&
                archivedQuery.data
                  ? `(${archivedQuery.data.length})`
                  : undefined
              }
              className="shrink-0"
            />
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
          isFiltered={
            Boolean(
              list.search,
            ) ||
            Boolean(
              statusFilter,
            ) ||
            showArchived
          }
          onClearFilters={
            list.clearAll
          }
          isEmpty={
            rows.length === 0
          }
          empty={{
            icon: (
              <WarehouseIcon
                aria-hidden="true"
                className="size-6"
              />
            ),
            title: t(
              "warehouses.empty.title",
            ),
            description: t(
              "warehouses.empty.description",
            ),
            action:
              createButton,
          }}
        >
          <div
            aria-busy={
              query.isFetching ||
              archivedQuery.isFetching
            }
          >
            {/* Desktop: table */}
            <div className="hidden md:block">
              <DataTable
                data={rows}
                columns={columns}
                enableSorting={false}
                className="rounded-none border-0"
              />
            </div>

            {/* Phones: cards */}
            <ul className="divide-y divide-table-divider md:hidden">
              {rows.map(
                (warehouse) => (
                  <li
                    key={warehouse.id}
                    className="space-y-2.5 px-4 py-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <WarehouseNameCell
                        warehouse={warehouse}
                        locale={locale}
                      />
                      <RowActionsMenu
                        dir={i18n.dir()}
                        label={t(
                          "common.actionsFor",
                          {
                            name: warehouse.name,
                          },
                        )}
                        items={actions.itemsFor(
                          warehouse,
                        )}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 ps-12">
                      {warehouse.archivedAt ? (
                        <ArchivedBadge />
                      ) : warehouse.isSystem ? (
                        <SystemWarehouseBadge />
                      ) : (
                        <WarehouseStatusBadge
                          status={warehouse.status}
                        />
                      )}
                      {!warehouse.isSystem && (
                        <WarehouseTypeBadge
                          type={warehouse.type}
                        />
                      )}
                      <span className="type-caption text-fg-secondary">
                        {branchName(
                          warehouse.branchId,
                        )}
                      </span>
                    </div>
                  </li>
                ),
              )}
            </ul>
          </div>
        </ListPageTemplate>

      <WarehouseFormSheet
        open={createOpen}
        onOpenChange={
          setCreateOpen
        }
        warehouse={null}
        warehouses={warehouses}
        onCreated={(warehouse) =>
          navigate(
            `/inventory/warehouses/${warehouse.id}`,
          )
        }
      />

      {actions.dialogs}
    </>
  );
}

/*
 * Icon (building = restaurant-wide, pin =
 * branch), name (link to the page) and, when
 * frozen, why and since when.
 */
function WarehouseNameCell({
  warehouse,
  locale,
}: {
  warehouse: Warehouse;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  /*
   * System warehouses: their kind's icon
   * (truck, bin).
   */
  const Icon =
    warehouse.isSystem
      ? (STORAGE_KIND_ICON[warehouse.storageKind] ?? Package)
      : (WAREHOUSE_TYPE_ICON[warehouse.type] ?? Package);

  const archived =
    Boolean(warehouse.archivedAt);

  const frozen =
    !archived &&
    warehouse.status ===
    "frozen";

  return (
    <div
      className={`flex min-w-0 items-center gap-3 ${
        archived ? "opacity-75" : ""
      }`}
    >
      <IconTile
        icon={
          archived ? (
            <Archive />
          ) : frozen ? (
            <Snowflake />
          ) : warehouse.type === "parent" &&
            !warehouse.isSystem ? (
            <Building2 />
          ) : (
            <Icon />
          )
        }
        size="md"
        shape="circle"
        className={
          archived
            ? "bg-surface-muted text-fg-muted ring-border"
            : frozen
            ? "bg-info/10 text-info ring-info/25"
            : warehouse.isSystem
              ? "bg-surface-muted text-fg-muted ring-border"
              : undefined
        }
      />

      <div className="min-w-0">
        <Link
          to={`/inventory/warehouses/${warehouse.id}`}
          className="
            block
            truncate
            rounded-sm
            font-semibold
            text-fg
            transition-colors
            hover:text-brand-primary
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
          "
        >
          {warehouse.name}
        </Link>

        {warehouse.archivedAt && (
          <p className="truncate type-caption text-fg-muted">
            {tCommon("archived.on", {
              date: formatDate(
                warehouse.archivedAt,
                locale,
              ),
            })}
          </p>
        )}

        {!frozen && !archived && (
          <StorageKindLabel
            kind={warehouse.storageKind}
            className="mt-0.5"
          />
        )}

        {frozen && (
          <p className="truncate type-caption text-info">
            {t(
              "warehouses.frozenSince",
              {
                reason:
                  warehouse.frozenReason ??
                  "—",
                time: warehouse.frozenAt
                  ? formatRelativeTime(
                      warehouse.frozenAt,
                      locale,
                    )
                  : "",
              },
            )}
          </p>
        )}
      </div>
    </div>
  );
}

function ArchivedBadge() {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

  return (
    <Badge variant="neutral">
      <Archive
        aria-hidden="true"
        className="size-3"
      />
      {t("archived.badge")}
    </Badge>
  );
}
