import {
  useState,
} from "react";

import {
  Banknote,
  Boxes,
  Calculator,
  Coins,
  Info,
  Pencil,
  TriangleAlert,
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
  ErrorState,
  InfoBanner,
  SelectableCardGroup,
  Skeleton,
  StatTile,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../../lib/calendar-day";

import {
  fromUnits,
  sumUnits,
  toUnits,
  useMoney,
} from "../../../../lib/money";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  parseQty,
} from "../../inventory-format";

import {
  INV,
} from "../../inventory-permissions";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  useChangeCostingMethod,
  useItemValuation,
} from "../items.queries";

import {
  COSTING_METHODS,
  type CostingMethod,
  type Item,
} from "../items.types";

/*
 * ==========================================
 * ITEM — VALUE TAB (Costing v1.3 §3, §4)
 * ==========================================
 *
 * GET /inventory/items/:id/valuation
 * (inv.valuation.view; only the warehouses
 * the user may see):
 *
 *   Stock value · Average cost · On hand ·
 *   Costing method [Change]
 *
 *   Batch   Expires   Qty   Cost/unit   Value
 *   Y1      1 Mar     3     2.000       6.000
 *   Y2      1 Jun     20    3.500       70.000
 *   Old stock (no batch) — at the average
 *
 * fifo: value = Σ batch qty × its cost.
 * weighted average: qty × average.
 *
 * Change method (inv.item.configure):
 * PATCH …/costing-method — for the coming
 * movements only (said before confirming).
 */
export function ItemValueTab({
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

  const money =
    useMoney();

  const canConfigure =
    useCan(INV.itemConfigure);

  const canViewBatches =
    useCan(INV.batchView);

  const query =
    useItemValuation(item.id);

  const [
    changing,
    setChanging,
  ] =
    useState(false);

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="space-y-3"
      >
        <Skeleton className="h-20 rounded-card" />
        <Skeleton className="h-40 rounded-card" />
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

  const valuation =
    query.data;

  const method =
    (valuation.costingMethod ||
      item.costingMethod) as CostingMethod;

  const unit =
    lookups.unitShort(
      item.baseUomId,
    );

  const currency =
    money.currency ?? "";

  /*
   * Old stock's value = what the batches
   * don't explain (exact, no floats).
   */
  const unbatched =
    parseQty(
      valuation.unbatchedQty,
    ) > 0;

  const unbatchedValue =
    unbatched
      ? fromUnits(
          (toUnits(
            valuation.totalValue,
          ) ?? 0n) -
            sumUnits(
              valuation.layers.map(
                (layer) =>
                  layer.value,
              ),
            ),
        )
      : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon={<Coins />}
          label={t("items.value.total")}
          value={`${money.format(
            valuation.totalValue,
          )} ${currency}`}
        />
        <StatTile
          icon={<Banknote />}
          label={t("items.value.average", {
            unit,
          })}
          value={
            valuation.movingAvgCost
              ? `${money.format(
                  valuation.movingAvgCost,
                )} ${currency}`
              : "—"
          }
        />
        <StatTile
          icon={<Boxes />}
          label={t("items.fields.onHand")}
          value={lookups.qtyWithUnit(
            valuation.qtyOnHand,
            item.baseUomId,
          )}
        />
        <div className="flex min-w-0 items-center justify-between gap-2 rounded-card border border-border bg-surface px-4 py-3.5 shadow-xs dark:bg-surface-muted/40 dark:shadow-none">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 type-caption font-semibold uppercase tracking-wider text-fg-muted">
              <Calculator
                aria-hidden="true"
                className="size-3.5"
              />
              {t("items.fields.costing")}
            </p>
            <p className="truncate font-semibold text-fg">
              {t(
                `warehouses.costing.${method}`,
                {
                  defaultValue:
                    method,
                },
              )}
            </p>
          </div>
          {canConfigure && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setChanging(true)
              }
            >
              <Pencil
                aria-hidden="true"
                className="size-4"
              />
              {t("items.value.change")}
            </Button>
          )}
        </div>
      </div>

      <InfoBanner
        tone="info"
        icon={<Info />}
        title={t(
          `items.value.howTitle.${method}`,
          {
            defaultValue: "",
          },
        )}
        description={t(
          `items.value.how.${method}`,
          {
            defaultValue: "",
          },
        )}
      />

      {valuation.layers.length === 0 &&
      !unbatched ? (
        <p className="rounded-card border border-dashed border-border px-4 py-8 text-center type-body-sm text-fg-secondary">
          {t("items.value.empty")}
        </p>
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface">
          <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-border bg-surface-muted/60 px-4 py-2.5 type-caption font-semibold uppercase tracking-wider text-fg-muted md:grid">
            <span>{t("batches.columns.batch")}</span>
            <span>{t("batches.columns.expiry")}</span>
            <span className="text-end">
              {t("batches.columns.qty")}
            </span>
            <span className="text-end">
              {t("items.value.unitCost", {
                unit,
              })}
            </span>
            <span className="text-end">
              {t("items.value.value")}
            </span>
          </div>
          <ul className="divide-y divide-table-divider">
            {valuation.layers.map(
              (layer) => (
                <li
                  key={layer.batchId}
                  className="grid grid-cols-2 gap-x-3 gap-y-1 px-4 py-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] md:items-center"
                >
                  {canViewBatches ? (
                    <Link
                      to={`/inventory/batches/${layer.batchId}`}
                      dir="ltr"
                      className="truncate rounded-sm font-mono font-semibold text-fg hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      {layer.batchNo}
                    </Link>
                  ) : (
                    <span
                      dir="ltr"
                      className="truncate font-mono font-semibold text-fg"
                    >
                      {layer.batchNo}
                    </span>
                  )}
                  <span className="type-body-sm text-fg-secondary md:text-start text-end">
                    {formatDay(
                      layer.expiryDate,
                      lookups.locale,
                    )}
                  </span>
                  <span className="tabular-nums text-fg md:text-end">
                    {lookups.qtyWithUnit(
                      layer.qtyOnHand,
                      item.baseUomId,
                    )}
                  </span>
                  <span className="tabular-nums text-fg-secondary text-end">
                    {layer.unitCost
                      ? money.format(
                          layer.unitCost,
                        )
                      : "—"}
                  </span>
                  <span className="col-span-2 font-bold tabular-nums text-fg text-end md:col-span-1">
                    {money.format(
                      layer.value,
                    )}{" "}
                    <span className="type-caption font-normal text-fg-muted">
                      {currency}
                    </span>
                  </span>
                </li>
              ),
            )}
            {unbatched && (
              <li className="grid grid-cols-2 gap-x-3 gap-y-1 bg-surface-muted/40 px-4 py-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] md:items-center">
                <span className="font-semibold text-fg">
                  {t("movements.result.oldStock")}
                </span>
                <span className="type-caption text-fg-muted text-end md:text-start">
                  {t("items.value.atAverage")}
                </span>
                <span className="tabular-nums text-fg md:text-end">
                  {lookups.qtyWithUnit(
                    valuation.unbatchedQty,
                    item.baseUomId,
                  )}
                </span>
                <span className="tabular-nums text-fg-secondary text-end">
                  {valuation.movingAvgCost
                    ? money.format(
                        valuation.movingAvgCost,
                      )
                    : "—"}
                </span>
                <span className="col-span-2 font-bold tabular-nums text-fg text-end md:col-span-1">
                  {money.format(
                    unbatchedValue,
                  )}{" "}
                  <span className="type-caption font-normal text-fg-muted">
                    {currency}
                  </span>
                </span>
              </li>
            )}
          </ul>
          <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-muted/60 px-4 py-3">
            <span className="font-semibold text-fg">
              {t("items.value.total")}
            </span>
            <span className="text-lg font-bold tabular-nums text-fg">
              {money.format(
                valuation.totalValue,
              )}{" "}
              <span className="type-caption font-normal text-fg-muted">
                {currency}
              </span>
            </span>
          </div>
        </div>
      )}

      {changing && (
        <ChangeCostingDialog
          item={item}
          current={method}
          onOpenChange={setChanging}
        />
      )}
    </div>
  );
}

/*
 * PATCH /inventory/items/:id/costing-method
 * (inv.item.configure). Same method → the
 * button stays off (the server would say
 * NOTHING_TO_UPDATE).
 */
function ChangeCostingDialog({
  item,
  current,
  onOpenChange,
}: {
  item: Item;
  current: CostingMethod;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const change =
    useChangeCostingMethod(
      item.id,
    );

  const [
    method,
    setMethod,
  ] =
    useState<CostingMethod>(
      current,
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("items.value.changeTitle", {
        name: item.name,
      })}
      description={t(
        "items.value.changeDescription",
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "items.value.changeConfirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      confirmDisabled={
        method === current
      }
      onConfirm={async () => {
        await change.mutateAsync(
          method,
        );

        toast.success(
          t("items.value.changed", {
            method: t(
              `warehouses.costing.${method}`,
            ),
          }),
        );
      }}
      onConfirmError={(error) => {
        const mapped =
          mapServerError(error);

        toast.error(
          tErrors(
            mapped.alert?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        );
      }}
    >
      <div className="space-y-3">
        <SelectableCardGroup
          aria-label={t(
            "items.fields.costing",
          )}
          dir={i18n.dir()}
          value={method}
          onValueChange={(value) =>
            setMethod(
              value as CostingMethod,
            )
          }
          className="grid gap-2"
          options={COSTING_METHODS.map(
            (option) => ({
              value: option,
              title:
                option === current
                  ? t("items.value.currentOption", {
                      method: t(
                        `warehouses.costing.${option}`,
                      ),
                    })
                  : t(
                      `warehouses.costing.${option}`,
                    ),
              description: t(
                `items.costing.${option}`,
              ),
            }),
          )}
        />
        <p className="flex items-start gap-2 type-body-sm text-warning">
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          {t("items.value.futureOnly")}
        </p>
      </div>
    </ConfirmDialog>
  );
}
