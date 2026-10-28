import {
  useMemo,
  useState,
} from "react";

import {
  CirclePause,
  CirclePlay,
  Info,
  LayoutGrid,
  PackageOpen,
  Pencil,
  Plus,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import {
  DeleteEntityDialog,
} from "@onsetway/app-kit";

import {
  useSearchParams,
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
  EmptyState,
  ErrorState,
  InfoBanner,
  RowActionsMenu,
  Skeleton,
  StatusBadge,
  ArchivedToggle,
  type RowActionItem,
} from "@onsetway/ui";

import {
  formatQty,
  parseQty,
} from "../../inventory-format";

import {
  INV,
} from "../../inventory-permissions";

import type {
  Warehouse,
} from "../../warehouses/warehouses.types";

import {
  sortLocations,
} from "../locations-logic";

import {
  useLocations,
  useDeleteLocation,
} from "../locations.queries";

import type {
  Location,
} from "../locations.types";

import {
  LocationFormSheet,
} from "./LocationFormSheet";

import {
  LocationStatusDialog,
} from "./LocationStatusDialog";

/*
 * ==========================================
 * SHELVES TAB (warehouse page, ?tab=shelves)
 * ==========================================
 *
 * GET /inventory/warehouses/:id/locations
 * (inv.warehouse.view, v1.5 §1.2)
 *
 * - every shelf as a card: label, name, how
 *   much is on it (in each item's base unit),
 *   stopped ones greyed
 * - "Show stopped" switch
 *   (?include_inactive=true)
 * - ⋯: see what's on it (Stock by shelf tab),
 *   edit, stop / reactivate
 * - Add shelf (inv.warehouse.update)
 * - no shelves yet: a clear warning — receipts
 *   need a shelf (WAREHOUSE_HAS_NO_LOCATIONS)
 * - system warehouses (in transit, scrap):
 *   read-only (SYSTEM_WAREHOUSE_LOCKED)
 */
export function LocationsTab({
  warehouse,
}: {
  warehouse: Warehouse;
}) {
  const {
    t,
    i18n: { resolvedLanguage },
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

  const locale =
    resolvedLanguage ??
    "en";

  const [
    , setParams,
  ] =
    useSearchParams();

  const canUpdate =
    useCan(INV.warehouseUpdate) &&
    !warehouse.isSystem;

  const [
    showStopped,
    setShowStopped,
  ] =
    useState(false);

  /*
   * Always every shelf (stopped too): labels
   * must stay unique when adding one.
   */
  const query =
    useLocations(
      warehouse.id,
      {
        includeInactive: true,
      },
    );

  const [
    editing,
    setEditing,
  ] =
    useState<Location | null | undefined>(
      undefined,
    );

  const [
    toggling,
    setToggling,
  ] =
    useState<Location | null>(null);

  /*
   * After-test §A: delete (archived when it
   * has history; refused while stock is on it).
   */
  const [
    deleting,
    setDeleting,
  ] =
    useState<Location | null>(null);

  const removeLocation =
    useDeleteLocation();

  const all =
    useMemo(
      () =>
        sortLocations(
          query.data ?? [],
          locale,
        ),
      [query.data, locale],
    );

  const active =
    all.filter(
      (location) =>
        location.isActive,
    );

  const shown =
    showStopped
      ? all
      : active;

  const stoppedCount =
    all.length -
    active.length;

  const showStock =
    (location: Location) =>
      setParams(
        (current) => {
          const next =
            new URLSearchParams(
              current,
            );

          next.set(
            "tab",
            "shelf-stock",
          );
          next.set(
            "shelf",
            location.id,
          );

          return next;
        },
        {
          replace: true,
        },
      );

  const addButton =
    canUpdate ? (
      <Button
        onClick={() =>
          setEditing(null)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("locations.add")}
      </Button>
    ) : null;

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
      >
        {[0, 1, 2].map(
          (index) => (
            <Skeleton
              key={index}
              className="h-24 rounded-card"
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

  const itemsFor =
    (location: Location): RowActionItem[] => {
      const items: RowActionItem[] = [
        {
          id: "stock",
          label: t("locations.actions.stock"),
          icon: <PackageOpen />,
          onSelect: () =>
            showStock(location),
        },
      ];

      if (canUpdate) {
        items.push(
          {
            id: "edit",
            label: t("locations.actions.edit"),
            icon: <Pencil />,
            onSelect: () =>
              setEditing(location),
          },
          location.isActive
            ? {
                id: "stop",
                label: t("locations.actions.stop"),
                icon: <CirclePause />,
                destructive: true,
                separatorBefore: true,
                onSelect: () =>
                  setToggling(location),
              }
            : {
                id: "activate",
                label: t("locations.actions.activate"),
                icon: <CirclePlay />,
                separatorBefore: true,
                onSelect: () =>
                  setToggling(location),
              },
          {
            id: "delete",
            label: t("locations.remove.button"),
            icon: <Trash2 />,
            destructive: true,
            onSelect: () =>
              setDeleting(location),
          },
        );
      }

      return items;
    };

  return (
    <div className="space-y-5">
      {warehouse.isSystem && (
        <InfoBanner
          tone="neutral"
          icon={<Info />}
          title={t("locations.system.title")}
          description={t(
            "locations.system.description",
          )}
        />
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl type-body-sm text-fg-secondary">
          {t("locations.intro")}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          {stoppedCount > 0 && (
            <ArchivedToggle
              checked={showStopped}
              onCheckedChange={
                setShowStopped
              }
              label={tCommon("archived.show")}
              hint={`(${stoppedCount})`}
            />
          )}
          {addButton}
        </div>
      </div>

      {active.length === 0 &&
        !warehouse.isSystem && (
          <InfoBanner
            tone="warning"
            icon={<TriangleAlert />}
            title={t(
              "locations.noneWarning.title",
            )}
            description={t(
              "locations.noneWarning.description",
            )}
          />
        )}

      {shown.length === 0 ? (
        <div className="rounded-card border border-dashed border-border py-10">
          <EmptyState
            icon={
              <LayoutGrid
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("locations.empty.title")}
            description={t(
              "locations.empty.description",
            )}
            action={addButton}
          />
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map(
            (location) => {
              const qty =
                parseQty(
                  location.qtyOnHand,
                );

              return (
                <li
                  key={location.id}
                  className={`
                    flex
                    items-start
                    gap-3
                    rounded-card
                    border
                    border-border
                    bg-surface
                    p-4
                    shadow-xs
                    dark:shadow-none
                    ${
                      location.isActive
                        ? ""
                        : "opacity-70"
                    }
                  `}
                >
                  <span
                    dir="ltr"
                    className="inline-flex min-w-12 shrink-0 items-center justify-center rounded-input border border-brand-primary/30 bg-brand-soft px-2 py-1.5 font-mono text-sm font-bold tracking-wider text-brand-primary"
                  >
                    {location.code}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate font-semibold text-fg">
                      {location.name}
                    </p>

                    <p className="type-caption text-fg-secondary">
                      {qty > 0
                        ? t("locations.onShelf", {
                            qty: formatQty(
                              qty,
                              locale,
                            ),
                          })
                        : t("locations.emptyShelf")}
                    </p>

                    {!location.isActive && (
                      <StatusBadge
                        status="inactive"
                        icon={<CirclePause />}
                      >
                        {t("locations.status.stopped")}
                      </StatusBadge>
                    )}
                  </div>

                  <RowActionsMenu
                    dir={i18n.dir()}
                    label={t(
                      "common.actionsFor",
                      {
                        name: location.code,
                      },
                    )}
                    items={itemsFor(
                      location,
                    )}
                  />
                </li>
              );
            },
          )}
        </ul>
      )}

      <LocationFormSheet
        open={editing !== undefined}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(undefined);
          }
        }}
        warehouseId={warehouse.id}
        location={editing ?? null}
        locations={all}
      />

      {deleting && (
        <DeleteEntityDialog
          key={deleting.id}
          open
          onOpenChange={(open) => {
            if (!open) {
              setDeleting(null);
            }
          }}
          name={`${deleting.code} — ${deleting.name}`}
          description={t("locations.remove.description")}
          request={() =>
            removeLocation.mutateAsync(
              deleting.id,
            )
          }
          blockerAction={(blocker) =>
            blocker.key.startsWith("stock") ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  const shelf = deleting;

                  setDeleting(null);
                  showStock(shelf);
                }}
              >
                {t("locations.actions.stock")}
              </Button>
            ) : undefined
          }
        />
      )}

      {toggling && (
        <LocationStatusDialog
          key={toggling.id}
          location={toggling}
          onOpenChange={(open) => {
            if (!open) {
              setToggling(null);
            }
          }}
          onShowStock={() =>
            showStock(toggling)
          }
        />
      )}
    </div>
  );
}
