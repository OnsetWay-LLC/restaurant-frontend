import {
  useMemo,
  useState,
} from "react";

import {
  LayoutGrid,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Warehouse as WarehouseIcon,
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
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  INV,
} from "../../inventory-permissions";

import type {
  Item,
} from "../../items/items.types";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import type {
  Warehouse,
} from "../../warehouses/warehouses.types";

import {
  sortLocations,
} from "../locations-logic";

import {
  useDefaultLocations,
  useLocations,
  useRemoveDefaultLocation,
  useSetDefaultLocation,
} from "../locations.queries";

import type {
  DefaultLocation,
} from "../locations.types";

import {
  useItemWarehouses,
} from "../../items/items.queries";

/*
 * ==========================================
 * DEFAULT SHELVES (item page, ?tab=shelves)
 * ==========================================
 *
 * GET    /inventory/items/:id/default-locations   inv.warehouse.view
 * PUT    /inventory/items/:id/default-locations   inv.item.configure
 * DELETE …/default-locations/:warehouseId         inv.item.configure
 * (v1.5 §1.3)
 *
 * Where this item normally goes in each
 * warehouse. A receipt without a shelf lands
 * there, and the movement form picks it
 * first.
 *
 * One row per warehouse people move stock in
 * (no system ones; for a branch item only
 * that branch's warehouses — plus any
 * warehouse that holds the item, after-test
 * §E1): its default shelf, or "None" with
 * "Set".
 */
export function ItemDefaultLocationsTab({
  item,
}: {
  item: Item;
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

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const canConfigure =
    useCan(INV.itemConfigure);

  const query =
    useDefaultLocations(
      item.id,
    );

  const [
    editing,
    setEditing,
  ] =
    useState<Warehouse | null>(null);

  const [
    removing,
    setRemoving,
  ] =
    useState<DefaultLocation | null>(null);

  /*
   * Where the item is now — e.g. a branch
   * item that was sent to a main warehouse
   * still needs a shelf there.
   */
  const stockedQuery =
    useItemWarehouses(
      item.id,
    );

  const warehouses =
    useMemo(
      () => {
        const holding =
          new Set(
            (stockedQuery.data ?? []).map(
              (row) => row.warehouseId,
            ),
          );

        return lookups.pickableWarehouses.filter(
          (warehouse) =>
            !item.branchId ||
            warehouse.branchId ===
              item.branchId ||
            holding.has(warehouse.id),
        );
      },
      [lookups.pickableWarehouses, item.branchId, stockedQuery.data],
    );

  const byWarehouse =
    useMemo(
      () =>
        new Map(
          (query.data ?? []).map(
            (entry) => [
              entry.warehouseId,
              entry,
            ],
          ),
        ),
      [query.data],
    );

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="space-y-2"
      >
        {[0, 1, 2].map(
          (index) => (
            <Skeleton
              key={index}
              className="h-16 rounded-card"
            />
          ),
        )}
      </div>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        title={tCommon(
          "composite.errorTitle",
        )}
        description={tCommon(
          "composite.errorDescription",
        )}
        retryLabel={tCommon(
          "composite.retry",
        )}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="max-w-2xl type-body-sm text-fg-secondary">
        {t("locations.defaults.intro")}
      </p>

      {warehouses.length === 0 ? (
        <div className="rounded-card border border-dashed border-border py-10">
          <EmptyState
            icon={
              <WarehouseIcon
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t(
              "locations.defaults.noWarehouses",
            )}
          />
        </div>
      ) : (
        <ul className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
          {warehouses.map(
            (warehouse) => {
              const entry =
                byWarehouse.get(
                  warehouse.id,
                );

              return (
                <li
                  key={warehouse.id}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/inventory/warehouses/${warehouse.id}?tab=shelves`}
                      className="block truncate font-semibold text-fg transition-colors hover:text-brand-primary"
                    >
                      {warehouse.name}
                    </Link>
                    <p className="inline-flex items-center gap-1 type-caption text-fg-secondary">
                      <MapPin
                        aria-hidden="true"
                        className="size-3.5"
                      />
                      {lookups.branchName(
                        warehouse.branchId,
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {entry ? (
                      <span className="inline-flex items-center gap-2 rounded-input border border-brand-primary/30 bg-brand-soft px-2.5 py-1 type-body-sm text-fg">
                        <LayoutGrid
                          aria-hidden="true"
                          className="size-4 text-brand-primary"
                        />
                        <span
                          dir="ltr"
                          className="font-mono font-bold text-brand-primary"
                        >
                          {entry.locationCode}
                        </span>
                        {entry.locationName}
                      </span>
                    ) : (
                      <span className="type-body-sm text-fg-muted">
                        {t("locations.defaults.none")}
                      </span>
                    )}

                    {canConfigure && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setEditing(
                              warehouse,
                            )
                          }
                        >
                          {entry ? (
                            <Pencil
                              aria-hidden="true"
                              className="size-4"
                            />
                          ) : (
                            <Plus
                              aria-hidden="true"
                              className="size-4"
                            />
                          )}
                          {entry
                            ? t("locations.defaults.change")
                            : t("locations.defaults.set")}
                        </Button>

                        {entry && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setRemoving(entry)
                            }
                          >
                            <Trash2
                              aria-hidden="true"
                              className="size-4"
                            />
                            {t("locations.defaults.remove")}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            },
          )}
        </ul>
      )}

      {editing && (
        <SetDefaultDialog
          key={editing.id}
          itemId={item.id}
          itemName={item.name}
          warehouse={editing}
          currentId={
            byWarehouse.get(
              editing.id,
            )?.locationId ?? ""
          }
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}

      {removing && (
        <RemoveDefaultDialog
          key={removing.warehouseId}
          itemId={item.id}
          entry={removing}
          onOpenChange={(open) => {
            if (!open) {
              setRemoving(null);
            }
          }}
        />
      )}
    </div>
  );
}

function useShowError() {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  return (error: unknown) => {
    const mapped =
      mapServerError(
        error,
      );

    toast.error(
      t(
        mapped.alert?.messageKey ??
          "server.GENERIC",
        mapped.alert?.values,
      ),
    );
  };
}

/*
 * PUT …/default-locations
 * { warehouse_id, location_id } — replaces
 * the one for that warehouse.
 */
function SetDefaultDialog({
  itemId,
  itemName,
  warehouse,
  currentId,
  onOpenChange,
}: {
  itemId: string;
  itemName: string;
  warehouse: Warehouse;
  currentId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
    i18n: { resolvedLanguage },
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const showError =
    useShowError();

  const shelvesQuery =
    useLocations(
      warehouse.id,
    );

  const save =
    useSetDefaultLocation(
      itemId,
    );

  const [
    locationId,
    setLocationId,
  ] =
    useState(currentId);

  const shelves =
    sortLocations(
      (shelvesQuery.data ?? []).filter(
        (shelf) =>
          shelf.isActive,
      ),
      resolvedLanguage,
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        "locations.defaults.dialogTitle",
        {
          warehouse:
            warehouse.name,
        },
      )}
      description={t(
        "locations.defaults.dialogDescription",
        {
          item: itemName,
        },
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("common.save")}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      confirmDisabled={
        !locationId ||
        locationId === currentId
      }
      onConfirm={async () => {
        await save.mutateAsync({
          warehouse_id:
            warehouse.id,
          location_id:
            locationId,
        });

        toast.success(
          t("locations.defaults.saved"),
        );
      }}
      onConfirmError={showError}
    >
      {shelvesQuery.isSuccess &&
      shelves.length === 0 ? (
        <EmptyState
          icon={
            <LayoutGrid
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t(
            "locations.defaults.noShelves",
          )}
          action={
            <Link
              to={`/inventory/warehouses/${warehouse.id}?tab=shelves`}
              className="type-body-sm font-semibold text-brand-primary hover:underline"
            >
              {t("locations.defaults.addShelves")}
            </Link>
          }
        />
      ) : (
        <FormField
          id="default-shelf"
          label={t("locations.defaults.shelf")}
          required
        >
          <Select
            aria-label={t(
              "locations.defaults.shelf",
            )}
            dir={i18n.dir()}
            value={
              locationId ||
              undefined
            }
            onValueChange={(next) => {
              if (next) {
                setLocationId(next);
              }
            }}
            placeholder={t(
              "relocation.toPlaceholder",
            )}
            options={shelves.map(
              (shelf) => ({
                value: shelf.id,
                label: `${shelf.code} — ${shelf.name}`,
              }),
            )}
          />
        </FormField>
      )}
    </ConfirmDialog>
  );
}

function RemoveDefaultDialog({
  itemId,
  entry,
  onOpenChange,
}: {
  itemId: string;
  entry: DefaultLocation;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const showError =
    useShowError();

  const remove =
    useRemoveDefaultLocation(
      itemId,
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        "locations.defaults.removeTitle",
        {
          warehouse:
            entry.warehouseName,
        },
      )}
      description={t(
        "locations.defaults.removeDescription",
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "locations.defaults.remove",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="destructive"
      onConfirm={async () => {
        await remove.mutateAsync(
          entry.warehouseId,
        );

        toast.success(
          t("locations.defaults.removed"),
        );
      }}
      onConfirmError={showError}
    />
  );
}
