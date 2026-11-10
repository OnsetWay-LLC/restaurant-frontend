import {
  PackageCheck,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Skeleton,
} from "@onsetway/ui";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  atpTotals,
} from "../reservation-logic";

import {
  useAvailableToPromise,
} from "../reservations.queries";

/*
 * ==========================================
 * AVAILABLE TO PROMISE (one item)
 * ==========================================
 *
 * GET /inventory/available-to-promise?item_id
 * — per warehouse: on hand − reserved −
 * held for transfers = available. Base unit.
 */
export function AvailableToPromiseCard({
  itemId,
}: {
  itemId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups();

  const query =
    useAvailableToPromise(itemId);

  const baseUomId =
    lookups.itemById.get(itemId)?.baseUomId;

  const qty =
    (value: string) =>
      lookups.qtyWithUnit(
        value,
        baseUomId,
      );

  if (query.isPending) {
    return <Skeleton className="h-28 w-full rounded-card" />;
  }

  if (query.isError || query.data.length === 0) {
    return null;
  }

  const totals =
    atpTotals(query.data);

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-xs dark:shadow-none">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 type-body font-semibold text-fg">
          <PackageCheck
            aria-hidden="true"
            className="size-4 text-brand-primary"
          />
          {t("reservations.atp.title", {
            name: lookups.itemName(itemId),
          })}
        </h2>
        <span className="type-body-sm font-semibold text-success">
          {t("reservations.atp.totalAvailable", {
            qty: qty(totals.available),
          })}
        </span>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] type-body-sm">
          <thead>
            <tr className="text-start type-caption text-fg-secondary">
              <th className="py-1.5 text-start font-medium">{t("reservations.warehouse")}</th>
              <th className="py-1.5 text-end font-medium">{t("reservations.atp.onHand")}</th>
              <th className="py-1.5 text-end font-medium">{t("reservations.atp.reserved")}</th>
              <th className="py-1.5 text-end font-medium">{t("reservations.atp.forTransfers")}</th>
              <th className="py-1.5 text-end font-medium">{t("reservations.atp.available")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-table-divider">
            {query.data.map(
              (row) => (
                <tr key={row.warehouseId}>
                  <td className="py-2 text-fg">
                    {row.warehouseName ?? lookups.warehouseName(row.warehouseId)}
                  </td>
                  <td className="py-2 text-end tabular-nums text-fg">{qty(row.onHandQty)}</td>
                  <td className="py-2 text-end tabular-nums text-fg-secondary">{qty(row.reservedQty)}</td>
                  <td className="py-2 text-end tabular-nums text-fg-secondary">{qty(row.transferReservedQty)}</td>
                  <td className="py-2 text-end font-semibold tabular-nums text-fg">{qty(row.availableQty)}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
