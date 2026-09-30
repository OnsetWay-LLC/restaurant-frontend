import {
  useState,
} from "react";

import {
  Boxes,
  Building2,
  CalendarClock,
  Calculator,
  Info,
  Link2,
  MapPin,
  Pencil,
  Plus,
  Snowflake,
  Sun,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  formatRelativeTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  InfoBanner,
  StatTile,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  WarehouseStatusBadge,
  WarehouseTypeBadge,
} from "../components/inventory-badges";

import {
  INV,
} from "../inventory-permissions";

import {
  BalancesTable,
} from "../stock/components/BalancesTable";

import {
  ItemBalanceSheet,
} from "../stock/components/ItemBalanceSheet";

import {
  MovementSheet,
} from "../stock/components/MovementSheet";

import {
  useBalances,
} from "../stock/stock.queries";

import type {
  KnownItem,
} from "../stock/stock.types";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  SupplyLinksTab,
} from "./components/SupplyLinksTab";

import {
  useWarehouseActions,
} from "./use-warehouse-actions";

import {
  useWarehouse,
} from "./warehouses.queries";

/*
 * ==========================================
 * WAREHOUSE — /inventory/warehouses/:id
 * ==========================================
 *
 * GET /inventory/warehouses/:id (inv.warehouse.view, §4)
 *
 * Header: name, type, status; Edit / Freeze
 * or Unfreeze / New movement (each behind
 * its code).
 * Frozen: a banner with why and since when —
 * nothing goes in or out until unfrozen.
 *
 * Tabs (in the URL):
 * - Overview: key facts
 * - Stock (inv.balance.view): what's in it
 *   (GET /inventory/balances?warehouse_id=)
 * - Supply links (inv.warehouse_supply_link.view)
 */
export function WarehouseDetailPage() {
  const {
    warehouseId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const query =
    useWarehouse(
      warehouseId,
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const warehouse =
    query.data;

  const actions =
    useWarehouseActions(
      lookups.warehouses,
      {
        includeOpen: false,
      },
    );

  const canViewBalances =
    useCan(INV.balanceView);

  const canViewLinks =
    useCan(INV.supplyLinkView);

  const canMove =
    useCan(INV.movementCreate);

  const [
    movementOpen,
    setMovementOpen,
  ] =
    useState(false);

  const notFound =
    query.isError &&
    (toApiError(query.error)
      .code ===
      "WAREHOUSE_NOT_FOUND" ||
      toApiError(query.error)
        .status === 404);

  const frozen =
    warehouse?.status ===
    "frozen";

  return (
    <>
      <DetailPageTemplate
        status={
          query.isPending
            ? "loading"
            : notFound
              ? "notFound"
              : query.isError || !warehouse
                ? "error"
                : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/inventory/warehouses",
          label: t("detail.back"),
        }}
        tabsLabel={t("detail.tabsLabel")}
        header={{
          title:
            warehouse?.name ?? "",
          subtitle: warehouse
            ? lookups.branchName(
                warehouse.branchId,
              )
            : undefined,
          badges: warehouse ? (
            <>
              <WarehouseTypeBadge
                type={warehouse.type}
              />
              <WarehouseStatusBadge
                status={warehouse.status}
              />
            </>
          ) : undefined,
          actions: warehouse ? (
            <div className="flex flex-wrap gap-2">
              {canMove && !frozen && (
                <Button
                  onClick={() =>
                    setMovementOpen(true)
                  }
                >
                  <Plus
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("movements.add")}
                </Button>
              )}
              {actions.canUpdate && (
                <Button
                  variant="outline"
                  onClick={() =>
                    actions.edit(warehouse)
                  }
                >
                  <Pencil
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("warehouses.actions.edit")}
                </Button>
              )}
              {actions.canFreeze &&
                !frozen && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      actions.freeze(warehouse)
                    }
                  >
                    <Snowflake
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t(
                      "warehouses.actions.freeze",
                    )}
                  </Button>
                )}
            </div>
          ) : undefined,
        }}
        notices={
          warehouse && frozen ? (
            <InfoBanner
              tone="info"
              icon={<Snowflake />}
              title={t(
                "detail.frozen.title",
                {
                  time: warehouse.frozenAt
                    ? formatRelativeTime(
                        warehouse.frozenAt,
                        lookups.locale,
                      )
                    : "",
                },
              )}
              description={t(
                "detail.frozen.description",
                {
                  reason:
                    warehouse.frozenReason ??
                    "—",
                },
              )}
              action={
                actions.canFreeze ? (
                  <Button
                    size="sm"
                    onClick={() =>
                      actions.unfreeze(
                        warehouse,
                      )
                    }
                  >
                    <Sun
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t(
                      "warehouses.actions.unfreeze",
                    )}
                  </Button>
                ) : undefined
              }
            />
          ) : undefined
        }
        tabs={
          warehouse
            ? [
                {
                  value: "overview",
                  label: t("detail.tabs.overview"),
                  icon: (
                    <Info
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <Overview
                      warehouseId={
                        warehouse.id
                      }
                    />
                  ),
                },
                {
                  value: "stock",
                  label: t("detail.tabs.stock"),
                  icon: (
                    <Boxes
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewBalances,
                  content: (
                    <StockTab
                      warehouseId={
                        warehouse.id
                      }
                    />
                  ),
                },
                {
                  value: "links",
                  label: t("detail.tabs.links"),
                  icon: (
                    <Link2
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewLinks,
                  content: (
                    <SupplyLinksTab
                      warehouse={warehouse}
                      warehouses={
                        lookups.warehouses
                      }
                    />
                  ),
                },
              ]
            : []
        }
      />

      {actions.dialogs}

      {movementOpen &&
        warehouse && (
          <MovementSheet
            onOpenChange={
              setMovementOpen
            }
            defaults={{
              warehouseId:
                warehouse.id,
            }}
          />
        )}
    </>
  );
}

/*
 * Key facts: type, where, costing, since
 * when, and the freeze details.
 */
function Overview({
  warehouseId,
}: {
  warehouseId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    data: warehouse,
  } =
    useWarehouse(
      warehouseId,
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  if (!warehouse) {
    return null;
  }

  const costing =
    t(
      `warehouses.costing.${warehouse.costingMethod}`,
      {
        defaultValue:
          warehouse.costingMethod,
      },
    );

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon={
            warehouse.type === "parent" ? (
              <Building2 />
            ) : (
              <MapPin />
            )
          }
          label={t("warehouses.fields.type")}
          value={t(
            `warehouses.types.${warehouse.type}.label`,
          )}
        />
        <StatTile
          icon={<MapPin />}
          label={t("warehouses.fields.branch")}
          value={lookups.branchName(
            warehouse.branchId,
          )}
        />
        <StatTile
          icon={<Calculator />}
          label={t("warehouses.fields.costing")}
          value={costing}
        />
        <StatTile
          icon={<CalendarClock />}
          label={t("warehouses.fields.createdAt")}
          value={formatDateTime(
            warehouse.createdAt,
            lookups.locale,
          )}
        />
      </div>

      <DescriptionList
        layout="rows"
        icon={<Info />}
        title={t("detail.info.title")}
        description={t(
          "detail.info.description",
        )}
      >
        <DescriptionItem
          icon={<Building2 />}
          label={t("warehouses.fields.name")}
          value={warehouse.name}
        />
        <DescriptionItem
          icon={<MapPin />}
          label={t("warehouses.fields.type")}
          value={t(
            `warehouses.types.${warehouse.type}.description`,
          )}
        />
        <DescriptionItem
          icon={<Calculator />}
          label={t("warehouses.fields.costing")}
          value={`${costing} — ${t(
            "warehouses.costingHint",
          )}`}
        />
        <DescriptionItem
          icon={<Snowflake />}
          label={t("warehouses.fields.status")}
          value={
            warehouse.status === "frozen"
              ? t("detail.info.frozenValue", {
                  reason:
                    warehouse.frozenReason ??
                    "—",
                  date: warehouse.frozenAt
                    ? formatDateTime(
                        warehouse.frozenAt,
                        lookups.locale,
                      )
                    : "—",
                })
              : t("warehouses.status.active")
          }
        />
        <DescriptionItem
          icon={<CalendarClock />}
          label={t("warehouses.fields.updatedAt")}
          value={formatDateTime(
            warehouse.updatedAt,
            lookups.locale,
          )}
        />
      </DescriptionList>
    </div>
  );
}

/*
 * What's in this warehouse (first 100 lines).
 */
function StockTab({
  warehouseId,
}: {
  warehouseId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const query =
    useBalances({
      page: 1,
      limit: 100,
      warehouseId,
    });

  const [
    openItem,
    setOpenItem,
  ] =
    useState<KnownItem | null>(null);

  const rows =
    query.data?.items ?? [];

  if (query.isPending) {
    return null;
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-border py-10">
        <EmptyState
          icon={
            <Boxes
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("detail.stock.emptyTitle")}
          description={t(
            "detail.stock.emptyDescription",
          )}
        />
      </div>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-sm dark:shadow-none">
        <BalancesTable
          rows={rows}
          showWarehouse={false}
          onOpenItem={(row) =>
            setOpenItem({
              id: row.itemId,
              name: row.itemName,
              sku: row.sku,
              baseUomId:
                row.baseUomId,
            })
          }
          warehouseName={
            lookups.warehouseName
          }
          branchName={
            lookups.branchName
          }
          locale={lookups.locale}
          unitShort={
            lookups.unitShort
          }
        />
      </div>

      {(query.data?.total ?? 0) >
        rows.length && (
        <p className="mt-3 type-caption text-fg-muted">
          {t("detail.stock.more", {
            shown: rows.length,
            total: query.data?.total,
          })}
        </p>
      )}

      <ItemBalanceSheet
        item={openItem}
        onOpenChange={(open) => {
          if (!open) {
            setOpenItem(null);
          }
        }}
        warehouseName={
          lookups.warehouseName
        }
        branchName={
          lookups.branchName
        }
        locale={lookups.locale}
        unitShort={
          lookups.unitShort
        }
      />
    </>
  );
}
