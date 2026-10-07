import {
  ArrowUpRight,
  History,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  formatRelativeTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../../../lib/money";

import {
  MovementTypeBadge,
} from "../../components/inventory-badges";

import {
  ShelfTag,
} from "../../locations/components/ShelfTag";

import {
  formatQty,
  parseQty,
} from "../../inventory-format";

import {
  useMovements,
} from "../../stock/stock.queries";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import type {
  Item,
} from "../items.types";

const SHOWN = 10;

/*
 * ==========================================
 * ITEM — MOVEMENTS TAB
 * ==========================================
 *
 * GET /inventory/movements?item_id=
 * (inv.movement.view, Stock §5): the latest
 * ten, newest first, in the item's base unit
 * (and how they were typed). The full,
 * filterable history is one click away
 * (/inventory/ledger?item=…).
 */
export function ItemMovementsTab({
  item,
  batchId,
}: {
  item: Pick<Item, "id" | "baseUomId">;

  /*
   * Only this batch's movements (Batches
   * v1.2 §5: ?batch_id=).
   */
  batchId?: string;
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

  const money =
    useMoney();

  const query =
    useMovements({
      page: 1,
      limit: SHOWN,
      itemId: item.id,
      batchId,
    });

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="space-y-2"
      >
        {[0, 1, 2].map((key) => (
          <Skeleton
            key={key}
            className="h-16 rounded-card"
          />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        title={tCommon("composite.errorTitle")}
        description={tCommon(
          "composite.errorDescription",
        )}
        retryLabel={tCommon("composite.retry")}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const movements =
    query.data.items;

  if (movements.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-border py-10">
        <EmptyState
          icon={
            <History
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("items.detail.noMovementsTitle")}
          description={t(
            "items.detail.noMovementsDescription",
          )}
        />
      </div>
    );
  }

  const unit =
    lookups.unitShort(
      item.baseUomId,
    );

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface">
        {movements.map(
          (movement) => {
            const qty =
              parseQty(
                movement.qtySigned,
              );

            const typedOther =
              movement.uomEnteredId !==
              item.baseUomId;

            return (
              <li
                key={movement.id}
                className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-table-row-hover"
              >
                <div className="min-w-0 space-y-1">
                  <MovementTypeBadge
                    type={movement.type}
                    isReversal={
                      movement.reversedMovementId !==
                      null
                    }
                  />
                  <p className="truncate type-body-sm text-fg">
                    {lookups.warehouseName(
                      movement.warehouseId,
                    )}
                    <span className="text-fg-muted">
                      {" · "}
                      <time
                        dateTime={
                          movement.receivedAt
                        }
                        title={formatDateTime(
                          movement.receivedAt,
                          lookups.locale,
                        )}
                      >
                        {formatRelativeTime(
                          movement.receivedAt,
                          lookups.locale,
                        )}
                      </time>
                    </span>
                  </p>
                  <ShelfTag
                    warehouseId={
                      movement.warehouseId
                    }
                    locationId={
                      movement.locationId
                    }
                  />
                  {movement.reason && (
                    <p className="truncate type-caption italic text-fg-muted">
                      {t("movements.reasonLine", {
                        reason: movement.reason,
                      })}
                    </p>
                  )}
                </div>

                <div className="shrink-0 text-end">
                  <p
                    className={`
                      text-lg
                      font-bold
                      tabular-nums
                      leading-tight
                      ${
                        qty > 0
                          ? "text-success"
                          : qty < 0
                            ? "text-warning"
                            : "text-fg"
                      }
                    `}
                  >
                    {formatQty(
                      movement.qtySigned,
                      lookups.locale,
                      {
                        signed: true,
                      },
                    )}{" "}
                    <span className="type-body-sm font-semibold">
                      {unit}
                    </span>
                  </p>
                  {typedOther && (
                    <p className="type-caption text-fg-muted">
                      {t("movements.enteredAs", {
                        qty: lookups.qtyWithUnit(
                          movement.qtyEntered,
                          movement.uomEnteredId,
                        ),
                      })}
                    </p>
                  )}
                  {movement.totalCost && (
                    <p className="type-caption tabular-nums text-fg-muted">
                      {t("movements.costLine", {
                        total: money.format(
                          movement.totalCost,
                          {
                            signed: true,
                          },
                        ),
                        currency:
                          money.currency ?? "",
                      })}
                    </p>
                  )}
                </div>
              </li>
            );
          },
        )}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-caption text-fg-muted">
          {t("items.detail.movementsShown", {
            shown: movements.length,
            total: query.data.total,
          })}
        </p>
        <Link
          to={
            batchId
              ? `/inventory/ledger?item=${item.id}&batch=${batchId}`
              : `/inventory/ledger?item=${item.id}`
          }
          className={buttonVariants({
            variant: "outline",
            size: "sm",
          })}
        >
          {t("items.detail.fullHistory")}
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 rtl:-scale-x-100"
          />
        </Link>
      </div>
    </div>
  );
}
