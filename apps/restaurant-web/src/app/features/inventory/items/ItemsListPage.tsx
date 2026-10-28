import {
  useMemo,
  useState,
} from "react";

import {
  Archive,
  Building2,
  CheckCircle2,
  MapPin,
  Package,
  Plus,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  Can,
} from "@onsetway/access-control";

import {
  formatRelativeTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Avatar,
  Badge,
  Button,
  DataTable,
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
  ItemStatusBadge,
} from "../components/inventory-badges";

import {
  INV,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  ItemFormSheet,
} from "./components/ItemFormSheet";

import {
  useItemCount,
  useItems,
} from "./items.queries";

import {
  ITEM_STATUSES,
  type Item,
  type ItemStatus,
} from "./items.types";

import {
  useItemActions,
} from "./use-item-actions";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * ITEMS — /inventory/items
 * ==========================================
 *
 * GET /inventory/items (inv.item.configure,
 * Items §3) — sorted by name, paged and
 * searched on the server (name or SKU).
 *
 * - tiles: active, archived, all
 * - Active | Archived (default active, §3
 *   suggestion); search — both in the URL
 * - each row: name + SKU, base unit, where
 *   it's used, status, last change; ⋯ open,
 *   record movement, units, edit, archive /
 *   restore
 * - "New item" (inv.item.configure)
 */
export function ItemsListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const navigate =
    useNavigate();

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const list =
    useListUrlState([
      "status",
    ]);

  const status: ItemStatus =
    list.filters.status ===
    "archived"
      ? "archived"
      : "active";

  const query =
    useItems({
      page: list.page,
      limit: PAGE_SIZE,
      search: list.search,
      status,
    });

  const activeCount =
    useItemCount({
      status: "active",
      search: list.search,
    });

  const archivedCount =
    useItemCount({
      status: "archived",
      search: list.search,
    });

  const activeTotal =
    useItemCount({
      status: "active",
    });

  const archivedTotal =
    useItemCount({
      status: "archived",
    });

  const actions =
    useItemActions();

  const [
    createOpen,
    setCreateOpen,
  ] =
    useState(false);

  const rows =
    useMemo(
      () => query.data?.items ?? [],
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
    useMemo<DataTableColumnDef<Item>[]>(
      () => [
        {
          id: "name",
          header: t("items.columns.item"),
          cell: ({ row }) => (
            <ItemNameCell
              item={row.original}
            />
          ),
        },
        {
          id: "unit",
          header: t("items.columns.baseUnit"),
          cell: ({ row }) => {
            const unit =
              lookups.unitOf(
                row.original.baseUomId,
              );

            return unit ? (
              <span className="inline-flex items-center gap-2">
                <span className="type-body-sm font-medium text-fg">
                  {unit.name}
                </span>
                <Badge>{unit.short}</Badge>
              </span>
            ) : (
              <span className="type-body-sm text-fg-muted">
                —
              </span>
            );
          },
        },
        {
          id: "scope",
          header: t("items.columns.scope"),
          cell: ({ row }) => (
            <span className="inline-flex items-center gap-1.5 type-body-sm text-fg-secondary">
              {row.original.branchId ? (
                <MapPin
                  aria-hidden="true"
                  className="size-3.5"
                />
              ) : (
                <Building2
                  aria-hidden="true"
                  className="size-3.5"
                />
              )}
              {lookups.branchName(
                row.original.branchId,
              )}
            </span>
          ),
        },
        {
          id: "status",
          header: t("items.columns.status"),
          cell: ({ row }) => (
            <ItemStatusBadge
              status={row.original.status}
            />
          ),
        },
        {
          id: "updated",
          header: t("items.columns.updated"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg-secondary">
              {formatRelativeTime(
                row.original.updatedAt ??
                  row.original.createdAt,
                lookups.locale,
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
      [t, lookups, actions.canConfigure, actions.canMove],
    );

  const createButton = (
    <Can permission={INV.itemConfigure}>
      <Button
        onClick={() =>
          setCreateOpen(true)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("items.add")}
      </Button>
    </Can>
  );

  const hasAny =
    (activeTotal.data ?? 0) +
      (archivedTotal.data ?? 0) >
    0;

  return (
    <>
      <ListPageTemplate
        title={t("items.title")}
        description={t(
          "items.description",
        )}
        total={
          query.data
            ? total
            : undefined
        }
        primaryAction={
          createButton
        }
        summary={
          hasAny && (
            <div className="grid gap-3 sm:grid-cols-3">
              <StatTile
                icon={<CheckCircle2 />}
                label={t(
                  "items.summary.active",
                )}
                value={
                  activeTotal.data ?? "—"
                }
              />
              <StatTile
                icon={<Archive />}
                label={t(
                  "items.summary.archived",
                )}
                value={
                  archivedTotal.data ?? "—"
                }
              />
              <StatTile
                icon={<Package />}
                label={t(
                  "items.summary.total",
                )}
                value={
                  (activeTotal.data ?? 0) +
                  (archivedTotal.data ?? 0)
                }
              />
            </div>
          )
        }
        search={{
          value:
            list.search,
          onChange:
            list.setSearch,
          placeholder: t(
            "items.search",
          ),
        }}
        filters={
          <div className="w-full lg:w-80 lg:shrink-0">
            <SegmentedControl
              aria-label={t(
                "items.statusFilter",
              )}
              dir={i18n.dir()}
              size="sm"
              value={status}
              onValueChange={(value) =>
                list.setFilter(
                  "status",
                  value === "active"
                    ? null
                    : value,
                )
              }
              options={ITEM_STATUSES.map(
                (value) => ({
                  value,
                  label: t(
                    `items.statusTabs.${value}`,
                  ),
                  count:
                    value === "active"
                      ? activeCount.data
                      : archivedCount.data,
                }),
              )}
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
          Boolean(list.search) ||
          (status === "archived" &&
            hasAny)
        }
        onClearFilters={
          list.clearAll
        }
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <Package
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(
            "items.empty.title",
          ),
          description: t(
            "items.empty.description",
          ),
          action:
            createButton,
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
              (item) => {
                const unit =
                  lookups.unitOf(
                    item.baseUomId,
                  );

                return (
                  <li
                    key={item.id}
                    className="space-y-2.5 px-4 py-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <ItemNameCell
                        item={item}
                      />
                      <RowActionsMenu
                        dir={i18n.dir()}
                        label={t(
                          "common.actionsFor",
                          {
                            name: item.name,
                          },
                        )}
                        items={actions.itemsFor(
                          item,
                        )}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 ps-12">
                      <ItemStatusBadge
                        status={item.status}
                      />
                      {unit && (
                        <Badge>
                          {unit.name}
                        </Badge>
                      )}
                      <span className="type-caption text-fg-secondary">
                        {lookups.branchName(
                          item.branchId,
                        )}
                      </span>
                    </div>
                  </li>
                );
              },
            )}
          </ul>
        </div>
      </ListPageTemplate>

      <ItemFormSheet
        open={createOpen}
        onOpenChange={
          setCreateOpen
        }
        item={null}
        onCreated={(item) =>
          navigate(
            `/inventory/items/${item.id}?new=1`,
          )
        }
      />

      {actions.dialogs}
    </>
  );
}

/*
 * Initials, name (link to the page) and the
 * SKU in mono.
 */
function ItemNameCell({
  item,
}: {
  item: Item;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar
        name={item.name}
        size="md"
      />

      <div className="min-w-0">
        <Link
          to={`/inventory/items/${item.id}`}
          className={`
            block
            truncate
            rounded-sm
            font-semibold
            transition-colors
            hover:text-brand-primary
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
            ${
              item.status === "archived"
                ? "text-fg-secondary"
                : "text-fg"
            }
          `}
        >
          {item.name}
        </Link>

        <p
          dir="ltr"
          className="truncate font-mono type-caption text-fg-muted rtl:text-end"
        >
          {item.sku}
        </p>
      </div>
    </div>
  );
}
