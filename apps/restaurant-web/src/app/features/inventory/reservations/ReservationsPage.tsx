import {
  useState,
} from "react";

import {
  Lock,
  PackageMinus,
  PackageOpen,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  DataTable,
  FormField,
  RowActionsMenu,
  Select,
  StatusBadge,
  type DataTableColumnDef,
} from "@onsetway/ui";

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
  ItemPicker,
} from "../items/components/ItemPicker";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  AvailableToPromiseCard,
} from "./components/AvailableToPromiseCard";

import {
  ReservationActionDialog,
} from "./components/ReservationActionDialog";

import {
  ReservationFormSheet,
} from "./components/ReservationFormSheet";

import {
  STATUS_TONE,
  canActOn,
  sourceLabelKey,
} from "./reservation-logic";

import {
  useReservations,
} from "./reservations.queries";

import {
  RESERVATION_STATUSES,
  type Reservation,
  type ReservationAction,
  type ReservationStatus,
} from "./reservations.types";

/*
 * ==========================================
 * STOCK RESERVATIONS — /inventory/reservations
 * ==========================================
 *
 * GET  /inventory/reservations   inv.reservation.view (≤ 500 rows)
 * POST /inventory/reservations   inv.reservation.create
 * POST …/:id/release | consume   inv.reservation.manage
 * GET  /inventory/available-to-promise?item_id
 *
 * Filters (in the URL): status (active by
 * default), warehouse, item. Picking an item
 * shows what can be promised per warehouse.
 * A reservation only holds stock; it never
 * moves it.
 */
export function ReservationsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const lookups =
    useInventoryLookups();

  const canCreate =
    useCan(INV.reservationCreate);

  const canManage =
    useCan(INV.reservationManage);

  const list =
    useListUrlState([
      "status",
      "warehouse",
      "item",
    ]);

  const status =
    list.filters.status === "all"
      ? undefined
      : RESERVATION_STATUSES.includes(list.filters.status as ReservationStatus)
        ? (list.filters.status as ReservationStatus)
        : "active";

  const itemId =
    list.filters.item ??
    "";

  const query =
    useReservations({
      status,
      warehouseId:
        list.filters.warehouse ??
        undefined,
      itemId:
        itemId ||
        undefined,
    });

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const [
    acting,
    setActing,
  ] =
    useState<{ reservation: Reservation; action: ReservationAction } | null>(null);

  const rows =
    query.data ?? [];

  const qty =
    (row: Reservation, value: string) =>
      lookups.qtyWithUnit(
        value,
        lookups.itemById.get(row.itemId)?.baseUomId,
      );

  const actionsFor =
    (row: Reservation) =>
      canManage && canActOn(row) ? (
        <RowActionsMenu
          label={t("common.actionsFor", {
            name: row.itemName ?? lookups.itemName(row.itemId),
          })}
          dir={i18n.dir()}
          items={[
            {
              id: "consume",
              label: t("reservations.actions.consume.button"),
              icon: <PackageMinus />,
              onSelect: () =>
                setActing({
                  reservation: row,
                  action: "consume",
                }),
            },
            {
              id: "release",
              label: t("reservations.actions.release.button"),
              icon: <PackageOpen />,
              destructive: true,
              onSelect: () =>
                setActing({
                  reservation: row,
                  action: "release",
                }),
            },
          ]}
        />
      ) : null;

  const columns: DataTableColumnDef<Reservation>[] =
    [
      {
        id: "item",
        header: t("reservations.item"),
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate type-body-sm font-medium text-fg">
              {row.original.itemName ?? lookups.itemName(row.original.itemId)}
            </p>
            <p className="type-caption text-fg-secondary">
              {t(sourceLabelKey(row.original.sourceType))}
            </p>
          </div>
        ),
      },
      {
        id: "warehouse",
        header: t("reservations.warehouse"),
        cell: ({ row }) => (
          <span className="type-body-sm text-fg">
            {row.original.warehouseName ?? lookups.warehouseName(row.original.warehouseId)}
          </span>
        ),
      },
      {
        id: "qty",
        header: t("reservations.held"),
        cell: ({ row }) => (
          <div className="type-body-sm tabular-nums">
            <p className="font-semibold text-fg">
              {qty(row.original, row.original.remainingQty)}
            </p>
            <p className="type-caption text-fg-secondary">
              {t("reservations.ofTotal", {
                qty: qty(row.original, row.original.qty),
              })}
            </p>
          </div>
        ),
      },
      {
        id: "expires",
        header: t("reservations.expiresAt"),
        cell: ({ row }) => (
          <span className="type-body-sm text-fg-secondary">
            {row.original.expiresAt
              ? formatDateTime(row.original.expiresAt, locale)
              : t("reservations.noExpiry")}
          </span>
        ),
      },
      {
        id: "status",
        header: t("reservations.status"),
        cell: ({ row }) => (
          <StatusBadge status={STATUS_TONE[row.original.status] ?? "inactive"}>
            {t(`reservations.statuses.${row.original.status}`)}
          </StatusBadge>
        ),
      },
      {
        id: "actions",
        header: () => (
          <span className="sr-only">
            {t("common.actions")}
          </span>
        ),
        cell: ({ row }) => actionsFor(row.original),
      },
    ];

  return (
    <>
      <ListPageTemplate
        title={t("reservations.title")}
        description={t(
          "reservations.description",
        )}
        total={
          query.data
            ? rows.length
            : undefined
        }
        primaryAction={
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
              {t("reservations.new")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="grid w-full gap-3 sm:grid-cols-3">
            <FormField
              id="reservations-status"
              label={t("reservations.status")}
              className="gap-1"
            >
              <Select
                aria-label={t("reservations.status")}
                dir={i18n.dir()}
                value={status ?? "all"}
                onValueChange={(value) =>
                  list.setFilter(
                    "status",
                    value === "active"
                      ? null
                      : value,
                  )
                }
                options={[
                  ...RESERVATION_STATUSES.map(
                    (entry) => ({
                      value: entry,
                      label: t(
                        `reservations.statuses.${entry}`,
                      ),
                    }),
                  ),
                  {
                    value: "all",
                    label: t("reservations.allStatuses"),
                  },
                ]}
              />
            </FormField>
            <FormField
              id="reservations-warehouse"
              label={t("reservations.warehouse")}
              className="gap-1"
            >
              <Select
                aria-label={t("reservations.warehouse")}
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
                    label: t("reservations.allWarehouses"),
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
              id="reservations-item"
              label={t("reservations.item")}
              className="gap-1"
            >
              <ItemPicker
                id="reservations-item"
                value={itemId}
                selected={
                  itemId
                    ? (lookups.itemById.get(itemId) ?? null)
                    : null
                }
                onSelect={(next) =>
                  list.setFilter(
                    "item",
                    next?.id ?? null,
                  )
                }
                placeholder={t("reservations.anyItem")}
              />
            </FormField>
          </div>
        }
        summary={
          itemId ? (
            <AvailableToPromiseCard
              itemId={itemId}
            />
          ) : undefined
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
          list.filters.status ||
            list.filters.warehouse ||
            list.filters.item,
        )}
        onClearFilters={() => {
          list.clearAll();
        }}
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <Lock
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("reservations.empty.title"),
          description: t(
            "reservations.empty.description",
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
                key={row.id}
                className="flex items-start justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate type-body-sm font-medium text-fg">
                    {row.itemName ?? lookups.itemName(row.itemId)}
                  </p>
                  <p className="type-caption text-fg-secondary">
                    {row.warehouseName ?? lookups.warehouseName(row.warehouseId)}
                    {" · "}
                    {qty(row, row.remainingQty)}
                  </p>
                  <StatusBadge status={STATUS_TONE[row.status] ?? "inactive"}>
                    {t(`reservations.statuses.${row.status}`)}
                  </StatusBadge>
                </div>
                {actionsFor(row)}
              </li>
            ),
          )}
        </ul>
      </ListPageTemplate>

      {creating && (
        <ReservationFormSheet
          defaultItem={
            itemId
              ? (lookups.itemById.get(itemId) ?? null)
              : null
          }
          defaultWarehouseId={
            list.filters.warehouse ??
            undefined
          }
          onOpenChange={setCreating}
        />
      )}

      {acting && (
        <ReservationActionDialog
          reservation={acting.reservation}
          action={acting.action}
          onOpenChange={(open) => {
            if (!open) {
              setActing(null);
            }
          }}
        />
      )}
    </>
  );
}
