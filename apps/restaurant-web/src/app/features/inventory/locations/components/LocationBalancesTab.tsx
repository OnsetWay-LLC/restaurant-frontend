import {
  useMemo,
  useState,
} from "react";

import {
  ArrowRightLeft,
  LayoutGrid,
  PackageSearch,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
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
  Select,
  Skeleton,
  Switch,
} from "@onsetway/ui";

import {
  daysBetween,
  todayDay,
} from "../../../../lib/calendar-day";

import {
  ExpiryText,
} from "../../components/inventory-badges";

import {
  INV,
} from "../../inventory-permissions";

import type {
  KnownItem,
} from "../../stock/stock.types";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import type {
  Warehouse,
} from "../../warehouses/warehouses.types";

import {
  groupBalancesByLocation,
  sortLocations,
  UNASSIGNED,
  type LocationGroup,
} from "../locations-logic";

import {
  useLocationBalances,
  useLocations,
} from "../locations.queries";

import type {
  LocationBalance,
} from "../locations.types";

import {
  RelocationSheet,
} from "./RelocationSheet";

/*
 * ==========================================
 * STOCK BY SHELF (warehouse page,
 * ?tab=shelf-stock&shelf=…)
 * ==========================================
 *
 * GET /inventory/location-balances
 * (inv.balance.view, v1.5 §1.4)
 *
 * - Filter: every shelf, one shelf, or "Not
 *   on a shelf" (?unassigned=true); "Show
 *   empty" (include_zero)
 * - One card per shelf: label, name, lines
 *   (item, batch + expiry, quantity in the
 *   item's base unit)
 * - "Not on a shelf" (stock from before
 *   shelves) last, in amber, each line with
 *   "Put on a shelf"
 * - "Move between shelves" (inv.movement.create)
 *   → POST /inventory/relocations
 */
export function LocationBalancesTab({
  warehouse,
}: {
  warehouse: Warehouse;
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
    useInventoryLookups();

  const [
    params,
    setParams,
  ] =
    useSearchParams();

  const shelfFilter =
    params.get("shelf") ??
    "all";

  const [
    includeZero,
    setIncludeZero,
  ] =
    useState(false);

  const canMove =
    useCan(INV.movementCreate) &&
    !warehouse.isSystem &&
    warehouse.status !==
      "frozen";

  const [
    moving,
    setMoving,
  ] =
    useState<{
      item?: KnownItem;
      fromLocationId?: string;
      batchId?: string;
    } | null>(null);

  const shelvesQuery =
    useLocations(
      warehouse.id,
      {
        includeInactive: true,
      },
    );

  const shelves =
    useMemo(
      () =>
        sortLocations(
          shelvesQuery.data ?? [],
          lookups.locale,
        ),
      [shelvesQuery.data, lookups.locale],
    );

  const query =
    useLocationBalances({
      warehouseId:
        warehouse.id,
      locationId:
        shelfFilter !== "all" &&
        shelfFilter !== UNASSIGNED
          ? shelfFilter
          : undefined,
      unassigned:
        shelfFilter ===
        UNASSIGNED,
      includeZero,
    });

  const groups =
    useMemo(
      () =>
        groupBalancesByLocation(
          query.data ?? [],
          lookups.locale,
        ),
      [query.data, lookups.locale],
    );

  const setShelf =
    (value: string) =>
      setParams(
        (current) => {
          const next =
            new URLSearchParams(
              current,
            );

          if (value === "all") {
            next.delete("shelf");
          } else {
            next.set(
              "shelf",
              value,
            );
          }

          return next;
        },
        {
          replace: true,
        },
      );

  const toItem =
    (row: LocationBalance): KnownItem => {
      const known =
        lookups.itemById.get(
          row.itemId,
        );

      return (
        known ?? {
          id: row.itemId,
          name: row.itemName,
          sku: row.itemSku,
          baseUomId: "",
        }
      );
    };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="grid gap-1.5 sm:w-72">
            <p className="type-label font-medium text-fg">
              {t("locations.filters.shelf")}
            </p>
            <Select
              aria-label={t(
                "locations.filters.shelf",
              )}
              dir={i18n.dir()}
              value={shelfFilter}
              onValueChange={(value) => {
                if (value) {
                  setShelf(value);
                }
              }}
              options={[
                {
                  value: "all",
                  label: t(
                    "locations.filters.all",
                  ),
                },
                ...shelves.map(
                  (shelf) => ({
                    value: shelf.id,
                    label: shelf.isActive
                      ? `${shelf.code} — ${shelf.name}`
                      : t("locations.filters.stoppedOption", {
                          name: `${shelf.code} — ${shelf.name}`,
                        }),
                  }),
                ),
                {
                  value: UNASSIGNED,
                  label: t(
                    "locations.unassigned",
                  ),
                },
              ]}
            />
          </div>

          <label className="inline-flex items-center gap-2 pb-2 type-body-sm text-fg-secondary">
            <Switch
              checked={includeZero}
              onCheckedChange={
                setIncludeZero
              }
            />
            {t("locations.filters.includeZero")}
          </label>
        </div>

        {canMove &&
          shelves.some(
            (shelf) =>
              shelf.isActive,
          ) && (
            <Button
              variant="outline"
              onClick={() =>
                setMoving({})
              }
            >
              <ArrowRightLeft
                aria-hidden="true"
                className="size-4"
              />
              {t("relocation.open")}
            </Button>
          )}
      </div>

      {query.isPending ? (
        <div
          aria-busy="true"
          className="space-y-3"
        >
          {[0, 1].map(
            (index) => (
              <Skeleton
                key={index}
                className="h-32 rounded-card"
              />
            ),
          )}
        </div>
      ) : query.isError ? (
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
      ) : groups.length === 0 ? (
        <div className="rounded-card border border-dashed border-border py-10">
          <EmptyState
            icon={
              <PackageSearch
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t(
              "locations.stockEmpty.title",
            )}
            description={t(
              "locations.stockEmpty.description",
            )}
          />
        </div>
      ) : (
        <div
          aria-busy={query.isFetching}
          className="space-y-4"
        >
          {groups.map(
            (group) => (
              <ShelfCard
                key={group.key}
                group={group}
                lookups={lookups}
                canMove={canMove}
                onMove={(row) =>
                  setMoving({
                    item: toItem(row),
                    fromLocationId:
                      row.locationId ??
                      UNASSIGNED,
                    batchId:
                      row.batchId ??
                      undefined,
                  })
                }
              />
            ),
          )}
        </div>
      )}

      {moving && (
        <RelocationSheet
          warehouse={warehouse}
          defaults={moving}
          onOpenChange={(open) => {
            if (!open) {
              setMoving(null);
            }
          }}
        />
      )}
    </div>
  );
}

/*
 * One shelf: header (label, name, lines)
 * then its lines. "Not on a shelf" in amber.
 */
function ShelfCard({
  group,
  lookups,
  canMove,
  onMove,
}: {
  group: LocationGroup;
  lookups: ReturnType<typeof useInventoryLookups>;
  canMove: boolean;
  onMove: (row: LocationBalance) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const unassigned =
    group.locationId ===
    null;

  const today =
    todayDay();

  return (
    <section
      className={`
        overflow-hidden
        rounded-card
        border
        bg-surface
        shadow-xs
        dark:shadow-none
        ${
          unassigned
            ? "border-warning/40"
            : "border-border"
        }
      `}
    >
      <header
        className={`
          flex
          flex-wrap
          items-center
          gap-3
          border-b
          px-4
          py-3
          ${
            unassigned
              ? "border-warning/30 bg-warning/10"
              : "border-border bg-surface-muted/50"
          }
        `}
      >
        {unassigned ? (
          <TriangleAlert
            aria-hidden="true"
            className="size-5 text-warning"
          />
        ) : (
          <span
            dir="ltr"
            className="inline-flex items-center gap-1.5 rounded-input border border-brand-primary/30 bg-brand-soft px-2 py-1 font-mono text-sm font-bold tracking-wider text-brand-primary"
          >
            <LayoutGrid
              aria-hidden="true"
              className="size-3.5"
            />
            {group.code}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-fg">
            {unassigned
              ? t("locations.unassigned")
              : group.name}
          </h3>
          {unassigned && (
            <p className="type-caption text-fg-secondary">
              {t("locations.unassignedHint")}
            </p>
          )}
        </div>

        <span className="type-caption font-semibold text-fg-muted">
          {t("locations.lines", {
            count: group.rows.length,
          })}
        </span>
      </header>

      <ul className="divide-y divide-table-divider">
        {group.rows.map(
          (row) => {
            const item =
              lookups.itemById.get(
                row.itemId,
              );

            return (
              <li
                key={`${row.itemId}-${row.batchId ?? "none"}`}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/inventory/items/${row.itemId}`}
                    className="block truncate font-medium text-fg transition-colors hover:text-brand-primary"
                  >
                    {row.itemName}
                  </Link>

                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 type-caption text-fg-secondary">
                    {row.batchId ? (
                      <Link
                        to={`/inventory/batches/${row.batchId}`}
                        dir="ltr"
                        className="font-mono transition-colors hover:text-brand-primary"
                      >
                        {row.batchNo}
                      </Link>
                    ) : (
                      <span>
                        {t("locations.noBatch")}
                      </span>
                    )}

                    {row.expiryDate && (
                      <ExpiryText
                        expiryDate={
                          row.expiryDate
                        }
                        daysToExpiry={daysBetween(
                          today,
                          row.expiryDate,
                        )}
                        compact
                      />
                    )}
                  </div>
                </div>

                <span className="shrink-0 text-base font-bold tabular-nums text-fg">
                  {lookups.qtyWithUnit(
                    row.qtyOnHand,
                    item?.baseUomId,
                  )}
                </span>

                {canMove &&
                  Number(row.qtyOnHand) > 0 && (
                    <Button
                      size="sm"
                      variant={
                        unassigned
                          ? "primary"
                          : "ghost"
                      }
                      onClick={() =>
                        onMove(row)
                      }
                    >
                      <ArrowRightLeft
                        aria-hidden="true"
                        className="size-4"
                      />
                      {unassigned
                        ? t("locations.putOnShelf")
                        : t("locations.move")}
                    </Button>
                  )}
              </li>
            );
          },
        )}
      </ul>
    </section>
  );
}
