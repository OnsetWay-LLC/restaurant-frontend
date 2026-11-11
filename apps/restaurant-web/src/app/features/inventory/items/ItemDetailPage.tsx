import {
  Archive,
  Barcode,
  Trash2,
  ArchiveRestore,
  ArrowDownToLine,
  Boxes,
  Building2,
  Calculator,
  CalendarClock,
  CheckCircle2,
  Circle,
  Coins,
  Hash,
  History,
  Info,
  LayoutGrid,
  Layers,
  MapPin,
  Pencil,
  Ruler,
  Sparkles,
  Target,
  TrendingDown,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  buttonVariants,
  DescriptionItem,
  DescriptionList,
  InfoBanner,
  StatTile,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../../lib/money";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  ItemStatusBadge,
} from "../components/inventory-badges";

import {
  formatQty,
} from "../inventory-format";

import {
  INV,
  UOM,
} from "../inventory-permissions";

import {
  ItemDefaultLocationsTab,
} from "../locations/components/ItemDefaultLocationsTab";

import {
  ItemReorderTab,
} from "../reorder/components/ItemReorderTab";

import {
  ItemBalanceView,
} from "../stock/components/ItemBalanceSheet";

import {
  useItemBalance,
  useMovements,
} from "../stock/stock.queries";

import {
  currentLinks,
} from "../uom/uom-logic";

import {
  useItemUnits,
} from "../uom/uom.queries";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  ItemBatchesTab,
} from "./components/ItemBatchesTab";

import {
  ItemMovementsTab,
} from "./components/ItemMovementsTab";

import {
  ItemValueTab,
} from "./components/ItemValueTab";

import {
  ItemUnitsTab,
} from "./components/units/ItemUnitsTab";
import {
  PurchaseBarcodesPanel,
} from "../../purchasing/barcodes/BarcodesPanel";
import {
  PUR,
} from "../../purchasing/purchasing-permissions";

import {
  useItem,
} from "./items.queries";

import type {
  Item,
} from "./items.types";

import {
  useItemActions,
} from "./use-item-actions";

/*
 * ==========================================
 * ITEM — /inventory/items/:itemId
 * ==========================================
 *
 * GET /inventory/items/:id (inv.item.configure,
 * Items §4)
 *
 * Header: name, SKU, status, where it's used;
 * Record movement (active only) / Edit /
 * Archive or Restore.
 * Archived: a banner — history kept, no new
 * movements, one click to restore.
 *
 * Tabs (in the URL):
 * - Overview: key facts + "getting started"
 *   (units, first delivery) for new items
 * - Stock (inv.balance.view): per warehouse
 * - Movements (inv.movement.view): latest
 * - Units (uom.item-unit.view): see
 *   ItemUnitsTab
 */
export function ItemDetailPage() {
  const {
    itemId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const query =
    useItem(itemId);

  const item =
    query.data;

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const navigate =
    useNavigate();

  const actions =
    useItemActions({
      includeOpen: false,
      onDeleted: () =>
        navigate(
          "/inventory/items",
        ),
    });

  const canViewBalance =
    useCan(INV.balanceView);

  const canViewMovements =
    useCan(INV.movementView);

  const canViewUnits =
    useCan(UOM.itemUnitView);

  const canViewPurchaseBarcodes =
    useCan(PUR.barcodeScan);

  const canViewBatches =
    useCan(INV.batchView);

  const canViewValue =
    useCan(INV.valuationView);

  const canViewWarehouses =
    useCan(INV.warehouseView);

  const canViewReorder =
    useCan(INV.reorderAlertView);

  const notFound =
    query.isError &&
    (toApiError(query.error)
      .code ===
      "ITEM_NOT_FOUND" ||
      toApiError(query.error)
        .status === 404);

  const archived =
    item?.status ===
    "archived";

  const baseUnit =
    item
      ? lookups.unitOf(
          item.baseUomId,
        )
      : null;

  return (
    <>
      <DetailPageTemplate
        status={
          query.isPending
            ? "loading"
            : notFound
              ? "notFound"
              : query.isError || !item
                ? "error"
                : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/inventory/items",
          label: t("items.detail.back"),
        }}
        tabsLabel={t("items.detail.tabsLabel")}
        header={{
          title:
            item?.name ?? "",
          avatarName:
            item?.name,
          subtitle: item ? (
            <span
              dir="ltr"
              className="inline-flex items-center gap-1 font-mono"
            >
              <Hash
                aria-hidden="true"
                className="size-3.5"
              />
              {item.sku}
            </span>
          ) : undefined,
          badges: item ? (
            <>
              <ItemStatusBadge
                status={item.status}
              />
              {baseUnit && (
                <Badge variant="primary">
                  {t("items.detail.baseBadge", {
                    unit: baseUnit.name,
                  })}
                </Badge>
              )}
              <Badge>
                {lookups.branchName(
                  item.branchId,
                )}
              </Badge>
            </>
          ) : undefined,
          actions: item ? (
            <div className="flex flex-wrap gap-2">
              {actions.canMove &&
                !archived && (
                  <Button
                    onClick={() =>
                      actions.move(item)
                    }
                  >
                    <ArrowDownToLine
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("items.actions.move")}
                  </Button>
                )}
              {actions.canConfigure && (
                <Button
                  variant="outline"
                  onClick={() =>
                    actions.edit(item)
                  }
                >
                  <Pencil
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("items.actions.edit")}
                </Button>
              )}
              {actions.canConfigure &&
                !archived && (
                  <Button
                    variant="destructive-outline"
                    onClick={() =>
                      actions.remove(item)
                    }
                  >
                    <Trash2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("items.remove.button")}
                  </Button>
                )}
            </div>
          ) : undefined,
        }}
        notices={
          item && archived ? (
            <InfoBanner
              tone="neutral"
              icon={<Archive />}
              title={t(
                "items.detail.archivedTitle",
              )}
              description={t(
                "items.detail.archivedDescription",
              )}
              action={
                actions.canConfigure ? (
                  <Button
                    size="sm"
                    onClick={() =>
                      actions.restore(item)
                    }
                  >
                    <ArchiveRestore
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t(
                      "items.actions.restore",
                    )}
                  </Button>
                ) : undefined
              }
            />
          ) : undefined
        }
        tabs={
          item
            ? [
                {
                  value: "overview",
                  label: t(
                    "items.detail.tabs.overview",
                  ),
                  icon: (
                    <Info
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <Overview
                      item={item}
                      onMove={() =>
                        actions.move(item)
                      }
                      canMove={
                        actions.canMove &&
                        !archived
                      }
                    />
                  ),
                },
                {
                  value: "stock",
                  label: t(
                    "items.detail.tabs.stock",
                  ),
                  icon: (
                    <Boxes
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewBalance,
                  content: (
                    <ItemBalanceView
                      itemId={item.id}
                      warehouseName={
                        lookups.warehouseName
                      }
                      branchName={
                        lookups.branchName
                      }
                      unitShort={
                        lookups.unitShort
                      }
                      locale={
                        lookups.locale
                      }
                    />
                  ),
                },
                {
                  value: "movements",
                  label: t(
                    "items.detail.tabs.movements",
                  ),
                  icon: (
                    <History
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewMovements,
                  content: (
                    <ItemMovementsTab
                      item={item}
                    />
                  ),
                },
                {
                  value: "batches",
                  label: t(
                    "items.detail.tabs.batches",
                  ),
                  icon: (
                    <Layers
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewBatches,
                  content: (
                    <ItemBatchesTab
                      item={item}
                    />
                  ),
                },
                {
                  value: "shelves",
                  label: t(
                    "items.detail.tabs.shelves",
                  ),
                  icon: (
                    <LayoutGrid
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewWarehouses,
                  content: (
                    <ItemDefaultLocationsTab
                      item={item}
                    />
                  ),
                },
                {
                  value: "reorder",
                  label: t(
                    "items.detail.tabs.reorder",
                  ),
                  icon: (
                    <Target
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewReorder,
                  content: (
                    <ItemReorderTab
                      item={item}
                    />
                  ),
                },
                {
                  value: "value",
                  label: t(
                    "items.detail.tabs.value",
                  ),
                  icon: (
                    <Coins
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewValue,
                  content: (
                    <ItemValueTab
                      item={item}
                    />
                  ),
                },
                {
                  value: "units",
                  label: t(
                    "items.detail.tabs.units",
                  ),
                  icon: (
                    <Ruler
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewUnits,
                  content: (
                    <ItemUnitsTab
                      item={item}
                    />
                  ),
                },
                {
                  value: "purchase-barcodes",
                  label: t(
                    "items.detail.tabs.purchaseBarcodes",
                  ),
                  icon: (
                    <Barcode
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canViewPurchaseBarcodes,
                  content: (
                    <PurchaseBarcodesPanel
                      scope={{ kind: "item", itemId: item.id }}
                    />
                  ),
                },
              ]
            : []
        }
      />

      {actions.dialogs}
    </>
  );
}

/*
 * Key facts, and for a new item the next
 * steps: add units → first delivery.
 */
function Overview({
  item,
  onMove,
  canMove,
}: {
  item: Item;
  onMove: () => void;
  canMove: boolean;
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

  const money =
    useMoney();

  const [params] =
    useSearchParams();

  const canViewBalance =
    useCan(INV.balanceView);

  const canViewMovements =
    useCan(INV.movementView);

  const canViewUnits =
    useCan(UOM.itemUnitView);

  const balance =
    useItemBalance(
      canViewBalance
        ? item.id
        : null,
    );

  const movements =
    useMovements(
      {
        page: 1,
        limit: 1,
        itemId: item.id,
      },
      canViewMovements,
    );

  const units =
    useItemUnits(
      item.id,
      canViewUnits,
    );

  const linkCount =
    currentLinks(
      units.data ?? [],
    ).length;

  const costing =
    t(
      `warehouses.costing.${item.costingMethod}`,
      {
        defaultValue:
          item.costingMethod,
      },
    );

  const baseUnit =
    lookups.unitOf(
      item.baseUomId,
    );

  /*
   * Getting started: shown right after
   * creating, or while nothing has moved.
   */
  const noMovements =
    movements.data?.total === 0;

  const showSteps =
    item.status === "active" &&
    (params.get("new") === "1" ||
      noMovements);

  const steps = [
    {
      key: "created",
      done: true,
      title: t("items.steps.created"),
      description: t(
        "items.steps.createdHint",
        {
          unit:
            baseUnit?.name ??
            t("balances.baseUnit"),
        },
      ),
    },
    ...(canViewUnits
      ? [
          {
            key: "units",
            done: linkCount > 1,
            title: t("items.steps.units"),
            description: t(
              "items.steps.unitsHint",
            ),
            action: (
              <Link
                to="?tab=units"
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                })}
              >
                <Layers
                  aria-hidden="true"
                  className="size-4"
                />
                {t("items.steps.unitsAction")}
              </Link>
            ),
          },
        ]
      : []),
    {
      key: "receive",
      done: !noMovements,
      title: t("items.steps.receive"),
      description: t(
        "items.steps.receiveHint",
      ),
      action: canMove ? (
        <Button
          size="sm"
          onClick={onMove}
        >
          <ArrowDownToLine
            aria-hidden="true"
            className="size-4"
          />
          {t("items.steps.receiveAction")}
        </Button>
      ) : undefined,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon={<Boxes />}
          label={t("items.fields.onHand")}
          value={
            canViewBalance &&
            balance.data
              ? `${formatQty(
                  balance.data.qtyOnHand,
                  lookups.locale,
                )} ${lookups.unitShort(
                  item.baseUomId,
                )}`
              : "—"
          }
        />
        <StatTile
          icon={<Ruler />}
          label={t("items.fields.baseUnit")}
          value={
            baseUnit
              ? `${baseUnit.name} (${baseUnit.short})`
              : "—"
          }
        />
        <StatTile
          icon={
            item.branchId ? (
              <MapPin />
            ) : (
              <Building2 />
            )
          }
          label={t("items.fields.scope")}
          value={lookups.branchName(
            item.branchId,
          )}
        />
        <StatTile
          icon={<Calculator />}
          label={t("items.fields.costing")}
          value={
            item.movingAvgCost ? (
              <span className="block min-w-0">
                <span className="block truncate">
                  {costing}
                </span>
                <span className="block truncate type-caption font-normal text-fg-muted">
                  {t("items.value.averageLine", {
                    cost: money.format(
                      item.movingAvgCost,
                    ),
                    currency:
                      money.currency ?? "",
                    unit: lookups.unitShort(
                      item.baseUomId,
                    ),
                  })}
                </span>
              </span>
            ) : (
              costing
            )
          }
        />
      </div>

      {showSteps && (
        <section className="rounded-card border border-brand-primary/25 bg-brand-soft/60 p-5">
          <header className="mb-4 flex items-center gap-2">
            <Sparkles
              aria-hidden="true"
              className="size-5 text-brand-primary"
            />
            <h3 className="type-body font-semibold text-fg">
              {t("items.steps.title")}
            </h3>
          </header>
          <ol className="space-y-3">
            {steps.map(
              (step, index) => (
                <li
                  key={step.key}
                  className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-3.5"
                >
                  {step.done ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="size-6 shrink-0 text-success"
                    />
                  ) : (
                    <Circle
                      aria-hidden="true"
                      className="size-6 shrink-0 text-fg-muted"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`
                        type-body-sm
                        font-semibold
                        ${
                          step.done
                            ? "text-fg-secondary line-through decoration-fg-muted/50"
                            : "text-fg"
                        }
                      `}
                    >
                      <span className="sr-only">
                        {step.done
                          ? t("items.steps.done")
                          : t("items.steps.todo")}{" "}
                      </span>
                      {index + 1}. {step.title}
                    </p>
                    <p className="type-caption text-fg-secondary">
                      {step.description}
                    </p>
                  </div>
                  {!step.done &&
                    "action" in step &&
                    step.action}
                </li>
              ),
            )}
          </ol>
        </section>
      )}

      <DescriptionList
        layout="rows"
        icon={<Info />}
        title={t("items.detail.info.title")}
        description={t(
          "items.detail.info.description",
        )}
      >
        <DescriptionItem
          icon={<Hash />}
          label={t("items.fields.sku")}
          value={item.sku}
          dir="ltr"
        />
        <DescriptionItem
          icon={<Ruler />}
          label={t("items.fields.baseUnit")}
          value={t(
            "items.detail.info.baseUnitValue",
            {
              unit:
                baseUnit?.name ??
                t("balances.baseUnit"),
            },
          )}
        />
        <DescriptionItem
          icon={<Calculator />}
          label={t("items.fields.costing")}
          value={`${costing} — ${t(
            `items.costing.${item.costingMethod}`,
            {
              defaultValue: "",
            },
          )}`}
        />
        {/*
          * Batches v1.2 §1.4: always on now.
          */}
        <DescriptionItem
          icon={<Layers />}
          label={t("items.fields.batches")}
          value={t("items.detail.info.batchesOn")}
        />
        <DescriptionItem
          icon={<TrendingDown />}
          label={t("items.fields.allowNegative")}
          value={
            item.allowNegativeStock
              ? t("items.detail.info.negativeOn")
              : t("items.detail.info.negativeOff")
          }
        />
        <DescriptionItem
          icon={<CalendarClock />}
          label={t("items.fields.createdAt")}
          value={formatDateTime(
            item.createdAt,
            lookups.locale,
          )}
        />
        <DescriptionItem
          icon={<CalendarClock />}
          label={t("items.fields.updatedAt")}
          value={
            item.updatedAt
              ? formatDateTime(
                  item.updatedAt,
                  lookups.locale,
                )
              : "—"
          }
        />
      </DescriptionList>
    </div>
  );
}
