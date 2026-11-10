import {
  useState,
} from "react";

import {
  Archive,
  Boxes,
  Building2,
  CalendarClock,
  Calculator,
  ClipboardList,
  Info,
  KeyRound,
  LayoutGrid,
  Link2,
  Lock,
  MapPin,
  PackageSearch,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Snowflake,
  Sun,
  Trash2,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  NewCountSheet,
} from "../counts/components/NewCountSheet";

import {
  useOpenCount,
} from "../counts/counts.queries";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  formatDateTime,
  formatRelativeTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  buttonVariants,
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
  SystemWarehouseBadge,
  WarehouseStatusBadge,
  WarehouseTypeBadge,
} from "../components/inventory-badges";

import {
  STORAGE_KIND_ICON,
} from "../components/inventory-style";

import {
  INV,
} from "../inventory-permissions";

import {
  LocationBalancesTab,
} from "../locations/components/LocationBalancesTab";

import {
  LocationsTab,
} from "../locations/components/LocationsTab";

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
  WarehouseAccessTab,
} from "./components/WarehouseAccessTab";

import {
  WarehouseRulesTab,
} from "./components/WarehouseRulesTab";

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
 * - Shelves (v1.5 §1.2): the warehouse's
 *   shelves — add, edit, stop
 * - Stock by shelf (inv.balance.view, §1.4):
 *   what's on each shelf + move between them
 * - Supply links (inv.warehouse_supply_link.view)
 * - Rules (W4 §8): occupancy, temperature,
 *   capacity, allowed items, negative stock
 * - Access (inv.warehouse.access.view): who
 *   may operate a restricted warehouse
 *
 * Archived (archive contract): a banner with
 * "Restore" and no other actions.
 *
 * System warehouses (in transit, scrap — v1.5
 * §1.1): a "System" badge, no Edit / Freeze /
 * New movement (SYSTEM_WAREHOUSE_LOCKED).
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

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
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

  const navigate =
    useNavigate();

  const actions =
    useWarehouseActions(
      lookups.warehouses,
      {
        includeOpen: false,
        onDeleted: () =>
          navigate(
            "/inventory/warehouses",
          ),
      },
    );

  const canViewBalances =
    useCan(INV.balanceView);

  const canViewLinks =
    useCan(INV.supplyLinkView);

  /*
   * W4 §8: rules use the warehouse view code;
   * access grants their own.
   */
  const canViewAccess =
    useCan(INV.warehouseAccessView);

  const canMove =
    useCan(INV.movementCreate);

  const [
    movementOpen,
    setMovementOpen,
  ] =
    useState(false);

  const canCount =
    useCan(INV.countUpdate);

  const canStartCount =
    useCan(INV.countCreate);

  const [
    countOpen,
    setCountOpen,
  ] =
    useState(false);

  /*
   * One open count per warehouse (v1.5 §2.2):
   * a full one is why it is frozen.
   */
  const openCount =
    useOpenCount(
      warehouseId,
      canCount &&
        !(query.data?.isSystem ?? true) &&
        !query.data?.archivedAt,
    );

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

  const isSystem =
    warehouse?.isSystem ??
    false;

  const archived =
    Boolean(warehouse?.archivedAt);

  const restoreButton =
    warehouse && actions.canUpdate ? (
      <Button
        size="sm"
        onClick={() =>
          actions.restore(warehouse)
        }
      >
        <RotateCcw
          aria-hidden="true"
          className="size-4"
        />
        {t("warehouses.restore.confirm")}
      </Button>
    ) : undefined;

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
              {isSystem ? (
                <SystemWarehouseBadge />
              ) : (
                <WarehouseTypeBadge
                  type={warehouse.type}
                />
              )}
              {archived ? (
                <Badge variant="neutral">
                  <Archive
                    aria-hidden="true"
                    className="size-3"
                  />
                  {tCommon("archived.badge")}
                </Badge>
              ) : (
                <WarehouseStatusBadge
                  status={warehouse.status}
                />
              )}
            </>
          ) : undefined,
          actions: warehouse && !isSystem && !archived ? (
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
              {canStartCount &&
                openCount.isSuccess &&
                !openCount.data && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setCountOpen(true)
                    }
                  >
                    <ClipboardList
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("counts.new")}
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
              {actions.canUpdate &&
                !isSystem && (
                  <Button
                    variant="destructive-outline"
                    onClick={() =>
                      actions.remove(warehouse)
                    }
                  >
                    <Trash2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t(
                      "warehouses.remove.button",
                    )}
                  </Button>
                )}
            </div>
          ) : undefined,
        }}
        notices={
          warehouse && archived ? (
            <InfoBanner
              tone="neutral"
              icon={<Archive />}
              title={t(
                "warehouses.restore.bannerTitle",
              )}
              description={[
                warehouse.archivedAt
                  ? tCommon("archived.on", {
                      date: formatDate(
                        warehouse.archivedAt,
                        lookups.locale,
                      ),
                    })
                  : null,
                t("warehouses.restore.bannerHint"),
              ]
                .filter(Boolean)
                .join(" · ")}
              action={restoreButton}
            />
          ) : warehouse && isSystem ? (
            <InfoBanner
              tone="neutral"
              icon={<Lock />}
              title={t(
                `warehouses.system.${warehouse.storageKind === "scrap" ? "scrap" : "inTransit"}.title`,
              )}
              description={t(
                `warehouses.system.${warehouse.storageKind === "scrap" ? "scrap" : "inTransit"}.description`,
              )}
            />
          ) : warehouse && openCount.data ? (
            <InfoBanner
              tone="info"
              icon={
                openCount.data.frozeWarehouse ? (
                  <Snowflake />
                ) : (
                  <ClipboardList />
                )
              }
              title={t(
                "counts.warehouseBanner.title",
                {
                  number:
                    openCount.data.number,
                },
              )}
              description={t(
                openCount.data.frozeWarehouse
                  ? "counts.warehouseBanner.frozen"
                  : "counts.warehouseBanner.spot",
                {
                  counted:
                    openCount.data.linesCounted,
                  total:
                    openCount.data.linesTotal,
                },
              )}
              action={
                <Link
                  to={`/inventory/counts/${openCount.data.id}`}
                  className={buttonVariants({
                    size: "sm",
                  })}
                >
                  {t(
                    "counts.warehouseBanner.open",
                  )}
                </Link>
              }
            />
          ) : warehouse && frozen ? (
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
                  value: "shelves",
                  label: t("detail.tabs.shelves"),
                  icon: (
                    <LayoutGrid
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <LocationsTab
                      warehouse={warehouse}
                    />
                  ),
                },
                {
                  value: "shelf-stock",
                  label: t("detail.tabs.shelfStock"),
                  icon: (
                    <PackageSearch
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewBalances,
                  content: (
                    <LocationBalancesTab
                      warehouse={warehouse}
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
                    !canViewLinks ||
                    isSystem,
                  content: (
                    <SupplyLinksTab
                      warehouse={warehouse}
                    />
                  ),
                },
                {
                  value: "rules",
                  label: t("warehouseRules.tab"),
                  icon: (
                    <ShieldCheck
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    isSystem,
                  content: (
                    <WarehouseRulesTab
                      warehouse={warehouse}
                    />
                  ),
                },
                {
                  value: "access",
                  label: t("warehouseAccess.tab"),
                  icon: (
                    <KeyRound
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewAccess ||
                    isSystem,
                  content: (
                    <WarehouseAccessTab
                      warehouse={warehouse}
                    />
                  ),
                },
              ]
            : []
        }
      />

      {actions.dialogs}

      {countOpen &&
        warehouse && (
          <NewCountSheet
            onOpenChange={
              setCountOpen
            }
            defaultWarehouseId={
              warehouse.id
            }
          />
        )}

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

  const StorageIcon =
    STORAGE_KIND_ICON[
      warehouse.storageKind
    ];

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
          icon={<StorageIcon />}
          label={t("warehouses.fields.storageKind")}
          value={t(
            `warehouses.storage.${warehouse.storageKind}.label`,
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
            warehouse.archivedAt
              ? t("archived.on", {
                  ns: "common",
                  date: formatDate(
                    warehouse.archivedAt,
                    lookups.locale,
                  ),
                })
              : warehouse.status === "frozen"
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
          label={t("warehouses.fields.createdAt")}
          value={formatDateTime(
            warehouse.createdAt,
            lookups.locale,
          )}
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
