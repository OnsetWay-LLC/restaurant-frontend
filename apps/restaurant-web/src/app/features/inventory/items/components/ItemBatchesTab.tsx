import {
  useState,
} from "react";

import {
  ArrowUpRight,
  Layers,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
  EmptyState,
  ErrorState,
  Skeleton,
  Switch,
} from "@onsetway/ui";

import {
  useBatches,
} from "../../batches/batches.queries";

import {
  BatchStatusBadge,
  ExpiryText,
} from "../../components/inventory-badges";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import type {
  Item,
} from "../items.types";

const SHOWN = 50;

/*
 * ==========================================
 * ITEM — BATCHES TAB
 * ==========================================
 *
 * GET /inventory/batches?item_id=
 * (inv.batch.view, Batches v1.2 §5): what is
 * left of each batch, per warehouse,
 * soonest expiry first — the order FEFO
 * takes them. "Show used up" adds the empty
 * ones. Each batch opens its page.
 */
export function ItemBatchesTab({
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

  const [
    includeDepleted,
    setIncludeDepleted,
  ] =
    useState(false);

  const query =
    useBatches({
      page: 1,
      limit: SHOWN,
      itemId: item.id,
      includeDepleted,
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body-sm text-fg-secondary">
          {t("items.batches.intro")}
        </p>
        <label className="flex items-center gap-3">
          <span className="type-body-sm text-fg">
            {t("batches.filters.includeDepleted")}
          </span>
          <Switch
            checked={includeDepleted}
            onCheckedChange={
              setIncludeDepleted
            }
          />
        </label>
      </div>

      {query.isPending ? (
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
      ) : query.isError ? (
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
      ) : query.data.items.length === 0 ? (
        <div className="rounded-card border border-dashed border-border py-10">
          <EmptyState
            icon={
              <Layers
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("items.batches.emptyTitle")}
            description={t(
              "items.batches.emptyDescription",
            )}
          />
        </div>
      ) : (
        <ul className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface">
          {query.data.items.map(
            (row, index) => (
              <li
                key={row.key}
                className="grid gap-3 px-4 py-3 transition-colors hover:bg-table-row-hover sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <Link
                    to={`/inventory/batches/${row.batchId}`}
                    dir="ltr"
                    className="block truncate rounded-sm font-mono font-semibold text-fg hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    {row.batchNo}
                  </Link>
                  <p className="truncate type-caption text-fg-muted">
                    {lookups.warehouseName(
                      row.warehouseId,
                    )}
                    {index === 0 &&
                      row.status !==
                        "depleted" && (
                        <span className="ms-2 font-medium text-brand-primary">
                          {t("movements.batch.first")}
                        </span>
                      )}
                  </p>
                </div>
                <ExpiryText
                  expiryDate={row.expiryDate}
                  daysToExpiry={row.daysToExpiry}
                  status={row.status}
                />
                <p className="font-bold tabular-nums text-fg sm:text-end">
                  {lookups.qtyWithUnit(
                    row.qtyOnHand,
                    row.baseUomId,
                  )}
                </p>
                <BatchStatusBadge
                  status={row.status}
                />
              </li>
            ),
          )}
        </ul>
      )}

      <div className="flex justify-end">
        <Link
          to={`/inventory/batches?item=${item.id}`}
          className={buttonVariants({
            variant: "outline",
            size: "sm",
          })}
        >
          {t("items.batches.all")}
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 rtl:-scale-x-100"
          />
        </Link>
      </div>
    </div>
  );
}
