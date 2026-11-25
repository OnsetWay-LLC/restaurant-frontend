import {
  useState,
} from "react";

import {
  ArrowLeftRight,
  Banknote,
  Boxes,
  CalendarClock,
  CalendarPlus,
  CircleSlash,
  Hash,
  History,
  Info,
  Lock,
  LockOpen,
  Package,
  Trash2,
  Truck,
  Warehouse,
} from "lucide-react";

import {
  Link,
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
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  DescriptionItem,
  DescriptionList,
  InfoBanner,
  StatTile,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useMoney,
} from "../../../lib/money";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  BatchStatusBadge,
  ExpiryText,
} from "../components/inventory-badges";

import {
  isolate,
  parseQty,
} from "../inventory-format";

import {
  INV,
  TRF,
} from "../inventory-permissions";

import {
  ItemMovementsTab,
} from "../items/components/ItemMovementsTab";

import {
  BatchTransfersTab,
} from "../transfers/components/BatchTransfersTab";

import {
  MovementSheet,
} from "../stock/components/MovementSheet";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  useBatch,
} from "./batches.queries";

import type {
  BatchDetail,
} from "./batches.types";

import {
  BlockBatchDialog,
  UnblockBatchDialog,
} from "./components/BlockBatchDialogs";

/*
 * ==========================================
 * BATCH — /inventory/batches/:batchId
 * ==========================================
 *
 * GET /inventory/batches/:id (inv.batch.view,
 * Batches v1.2 §5). Quantities count only the
 * warehouses the user may see.
 *
 * Header: number, item, status; actions:
 * - Block (inv.batch.block): FEFO stops
 *   taking it — a reason is required
 * - Unblock (inv.batch.block)
 * - Record as waste (inv.movement.create):
 *   opens a waste movement with this batch
 *   picked (the contract's way to clear an
 *   expired batch)
 *
 * Tabs: Overview · Warehouses · Movements
 * (GET /inventory/movements?batch_id=).
 */
export function BatchDetailPage() {
  const {
    batchId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const query =
    useBatch(batchId);

  const batch =
    query.data;

  const lookups =
    useInventoryLookups();

  const canBlock =
    useCan(INV.batchBlock);

  const canMove =
    useCan(INV.movementCreate);

  const canViewMovements =
    useCan(INV.movementView);

  const canTrace =
    useCan(TRF.batchTrace);

  const [
    dialog,
    setDialog,
  ] =
    useState<"block" | "unblock" | "waste" | null>(
      null,
    );

  const notFound =
    query.isError &&
    (toApiError(query.error)
      .code ===
      "BATCH_NOT_FOUND" ||
      toApiError(query.error)
        .status === 404);

  const blocked =
    batch?.isBlocked ||
    batch?.status ===
      "blocked";

  const hasStock =
    batch
      ? parseQty(
          batch.qtyOnHand,
        ) > 0
      : false;

  /*
   * Waste goes from one warehouse: the only
   * one holding it, else people choose.
   */
  const wasteWarehouse =
    batch
      ? batch.warehouses.filter(
          (row) =>
            parseQty(
              row.qtyOnHand,
            ) > 0,
        )
      : [];

  const itemLink =
    batch &&
    lookups.canListItems ? (
      <Link
        to={`/inventory/items/${batch.itemId}`}
        className="rounded-sm font-medium text-fg underline-offset-4 hover:text-brand-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        {batch.itemName}
      </Link>
    ) : (
      batch?.itemName
    );

  return (
    <>
      <DetailPageTemplate
        status={
          query.isPending
            ? "loading"
            : notFound
              ? "notFound"
              : query.isError || !batch
                ? "error"
                : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/inventory/batches",
          label: t("batches.detail.back"),
        }}
        tabsLabel={t(
          "batches.detail.tabsLabel",
        )}
        header={{
          title: batch ? (
            <span
              dir="ltr"
              className="font-mono"
            >
              {batch.batchNo}
            </span>
          ) : (
            ""
          ),
          avatarName:
            batch?.itemName,
          subtitle: batch ? (
            <span className="inline-flex items-center gap-1.5">
              <Package
                aria-hidden="true"
                className="size-3.5"
              />
              {itemLink}
            </span>
          ) : undefined,
          badges: batch ? (
            <>
              <BatchStatusBadge
                status={batch.status}
              />
              {batch.supplierRef && (
                <Badge>
                  {t("batches.supplierRefShort", {
                    ref: isolate(batch.supplierRef),
                  })}
                </Badge>
              )}
            </>
          ) : undefined,
          actions: batch ? (
            <div className="flex flex-wrap gap-2">
              {canMove &&
                hasStock && (
                  <Button
                    variant={
                      batch.status ===
                      "expired"
                        ? "primary"
                        : "outline"
                    }
                    onClick={() =>
                      setDialog("waste")
                    }
                  >
                    <Trash2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("batches.actions.waste")}
                  </Button>
                )}
              {canBlock &&
                (blocked ? (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setDialog("unblock")
                    }
                  >
                    <LockOpen
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("batches.actions.unblock")}
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setDialog("block")
                    }
                  >
                    <Lock
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("batches.actions.block")}
                  </Button>
                ))}
            </div>
          ) : undefined,
        }}
        notices={
          batch ? (
            <BatchNotices
              batch={batch}
              locale={lookups.locale}
            />
          ) : undefined
        }
        tabs={
          batch
            ? [
                {
                  value: "overview",
                  label: t(
                    "batches.detail.tabs.overview",
                  ),
                  icon: (
                    <Info
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <Overview
                      batch={batch}
                    />
                  ),
                },
                {
                  value: "warehouses",
                  label: t(
                    "batches.detail.tabs.warehouses",
                  ),
                  icon: (
                    <Warehouse
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  count:
                    batch.warehouses.length,
                  content: (
                    <ul className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface">
                      {batch.warehouses.map(
                        (row) => (
                          <li
                            key={row.warehouseId}
                            className="flex items-center justify-between gap-4 px-4 py-3"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-fg">
                                {lookups.warehouseName(
                                  row.warehouseId,
                                )}
                              </p>
                              <p className="truncate type-caption text-fg-muted">
                                {lookups.branchName(
                                  row.branchId,
                                )}
                              </p>
                            </div>
                            <p className="shrink-0 font-bold tabular-nums text-fg">
                              {lookups.qtyWithUnit(
                                row.qtyOnHand,
                                batch.baseUomId,
                              )}
                            </p>
                          </li>
                        ),
                      )}
                    </ul>
                  ),
                },
                {
                  value: "movements",
                  label: t(
                    "batches.detail.tabs.movements",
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
                      item={{
                        id: batch.itemId,
                        baseUomId:
                          batch.baseUomId,
                      }}
                      batchId={batch.id}
                    />
                  ),
                },
                {
                  value: "transfers",
                  label: t(
                    "batches.detail.tabs.transfers",
                  ),
                  icon: (
                    <ArrowLeftRight
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !canTrace,
                  content: (
                    <BatchTransfersTab
                      batchId={batch.id}
                      baseUomId={
                        batch.baseUomId
                      }
                    />
                  ),
                },
              ]
            : []
        }
      />

      {batch &&
        dialog === "block" && (
          <BlockBatchDialog
            batch={batch}
            onOpenChange={(open) => {
              if (!open) {
                setDialog(null);
              }
            }}
          />
        )}

      {batch &&
        dialog === "unblock" && (
          <UnblockBatchDialog
            batch={batch}
            onOpenChange={(open) => {
              if (!open) {
                setDialog(null);
              }
            }}
          />
        )}

      {batch &&
        dialog === "waste" && (
          <MovementSheet
            onOpenChange={(open) => {
              if (!open) {
                setDialog(null);
              }
            }}
            defaults={{
              type: "waste",
              itemId: batch.itemId,
              warehouseId:
                wasteWarehouse.length === 1
                  ? wasteWarehouse[0].warehouseId
                  : undefined,
              batchId: batch.id,
            }}
          />
        )}
    </>
  );
}

/*
 * Blocked (with why and when), expired
 * ("waste only"), near expiry.
 */
function BatchNotices({
  batch,
  locale,
}: {
  batch: BatchDetail;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  if (
    batch.isBlocked ||
    batch.status === "blocked"
  ) {
    return (
      <InfoBanner
        tone="neutral"
        icon={<Lock />}
        title={t("batches.detail.blockedTitle")}
        description={[
          batch.blockedReason
            ? t("batches.detail.blockedReason", {
                reason: batch.blockedReason,
              })
            : null,
          batch.blockedAt
            ? t("batches.detail.blockedAt", {
                when: formatDateTime(
                  batch.blockedAt,
                  locale,
                ),
              })
            : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      />
    );
  }

  if (batch.status === "expired") {
    return (
      <InfoBanner
        tone="danger"
        icon={<CircleSlash />}
        title={t("batches.detail.expiredTitle")}
        description={t(
          "batches.detail.expiredDescription",
        )}
      />
    );
  }

  if (batch.status === "near_expiry") {
    return (
      <InfoBanner
        tone="warning"
        icon={<CalendarClock />}
        title={t("batches.detail.nearTitle", {
          count: batch.daysToExpiry,
        })}
        description={t(
          "batches.detail.nearDescription",
        )}
      />
    );
  }

  return null;
}

function Overview({
  batch,
}: {
  batch: BatchDetail;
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

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon={<Boxes />}
          label={t("batches.fields.onHand")}
          value={lookups.qtyWithUnit(
            batch.qtyOnHand,
            batch.baseUomId,
          )}
        />
        <StatTile
          icon={<Truck />}
          label={t("batches.fields.received")}
          value={lookups.qtyWithUnit(
            batch.qtyReceived,
            batch.baseUomId,
          )}
        />
        <StatTile
          icon={<CalendarClock />}
          label={t("batches.fields.expiry")}
          value={
            <ExpiryText
              expiryDate={batch.expiryDate}
              daysToExpiry={batch.daysToExpiry}
              status={batch.status}
            />
          }
        />
        <StatTile
          icon={<Banknote />}
          label={t("batches.fields.unitCost", {
            unit: lookups.unitShort(
              batch.baseUomId,
            ),
          })}
          value={
            batch.unitCost
              ? `${money.format(batch.unitCost)} ${money.currency ?? ""}`
              : "—"
          }
        />
      </div>

      <DescriptionList
        layout="rows"
        icon={<Info />}
        title={t("batches.detail.info.title")}
        description={t(
          "batches.detail.info.description",
        )}
      >
        <DescriptionItem
          icon={<Hash />}
          label={t("batches.fields.batchNo")}
          value={batch.batchNo}
          dir="ltr"
        />
        <DescriptionItem
          icon={<Hash />}
          label={t("batches.fields.supplierRef")}
          value={
            batch.supplierRef ?? "—"
          }
          dir="ltr"
        />
        <DescriptionItem
          icon={<CalendarClock />}
          label={t("batches.fields.expiry")}
          value={formatDay(
            batch.expiryDate,
            lookups.locale,
            {
              dateStyle: "full",
            },
          )}
        />
        <DescriptionItem
          icon={<CalendarPlus />}
          label={t("batches.fields.receivedAt")}
          value={formatDateTime(
            batch.receivedAt,
            lookups.locale,
          )}
        />
        <DescriptionItem
          icon={<Truck />}
          label={t("batches.fields.source")}
          value={
            batch.receiveKind === "supplier" && batch.supplierName ? (
              batch.supplierId ? (
                <Link to={`/purchasing/suppliers/${batch.supplierId}`} className="font-medium text-brand-primary hover:underline">
                  {t("batches.receiveKinds.supplierNamed", { name: batch.supplierName })}
                </Link>
              ) : (
                t("batches.receiveKinds.supplierNamed", { name: batch.supplierName })
              )
            ) : batch.receiveKind ? (
              t(`batches.receiveKinds.${batch.receiveKind}`)
            ) : (
              t(`batches.source.${batch.sourceType}`, { defaultValue: batch.sourceType })
            )
          }
        />
      </DescriptionList>
    </div>
  );
}
