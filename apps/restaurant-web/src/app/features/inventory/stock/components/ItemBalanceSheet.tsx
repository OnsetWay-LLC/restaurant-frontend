import {
  Boxes,
  PackageOpen,
  Warehouse as WarehouseIcon,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  ErrorState,
  IconTile,
  Meter,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
} from "@onsetway/ui";

import {
  formatQty,
  parseQty,
} from "../../inventory-format";

import {
  useItemBalance,
} from "../stock.queries";

import type {
  KnownItem,
} from "../stock.types";

/*
 * ==========================================
 * ITEM BALANCE (side panel)
 * ==========================================
 *
 * GET /inventory/items/:id/balance
 * (inv.balance.view, §6)
 *
 *   Olive oil · OLIVE-001
 *   ┌───────────────────────┐
 *   │ 139            total  │
 *   └───────────────────────┘
 *   Central store   ██████████░░  100
 *   Abdoun store    ████░░░░░░░░   39
 *
 * Totals are over the warehouses THIS user
 * can see (§0.1). Base unit only: unit names
 * need the units contract.
 */
export function ItemBalanceSheet({
  item,
  onOpenChange,
  warehouseName,
  branchName,
  locale,
}: {
  /*
   * null = closed.
   */
  item: KnownItem | null;
  onOpenChange: (open: boolean) => void;
  warehouseName: (id: string) => string;
  branchName: (id: string | null) => string;
  locale: string;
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

  const query =
    useItemBalance(
      item?.id ?? null,
    );

  const balance =
    query.data;

  const rows =
    [...(balance?.warehouses ?? [])].sort(
      (a, b) =>
        parseQty(b.qtyOnHand) -
        parseQty(a.qtyOnHand),
    );

  const max =
    Math.max(
      0,
      ...rows.map((row) =>
        parseQty(row.qtyOnHand),
      ),
    );

  return (
    <Sheet
      open={item !== null}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        title={item?.name ?? ""}
        description={
          item?.sku
            ? t("balances.sheet.sku", {
                sku: item.sku,
              })
            : t("balances.sheet.description")
        }
        closeLabel={tCommon(
          "overlay.close",
        )}
        size="md"
      >
        <SheetBody className="space-y-6">
          {query.isPending ? (
            <div
              aria-busy="true"
              className="space-y-4"
            >
              <Skeleton className="h-24 rounded-card" />
              <Skeleton className="h-12 rounded-card" />
              <Skeleton className="h-12 rounded-card" />
            </div>
          ) : query.isError || !balance ? (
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
          ) : (
            <>
              {/* Total */}
              <div
                className="
                  relative
                  overflow-hidden
                  rounded-card
                  border
                  border-brand-primary/25
                  bg-brand-soft
                  p-5
                "
              >
                <div className="flex items-center gap-4">
                  <IconTile
                    icon={<Boxes />}
                    size="lg"
                    shape="circle"
                    className="bg-surface"
                  />
                  <div>
                    <p className="type-caption font-semibold uppercase tracking-wider text-fg-secondary">
                      {t("balances.sheet.total")}
                    </p>
                    <p className="text-3xl font-bold tabular-nums leading-tight text-fg">
                      {formatQty(
                        balance.qtyOnHand,
                        locale,
                      )}
                    </p>
                    <p className="type-caption text-fg-secondary">
                      {t("balances.baseUnit")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Per warehouse */}
              <section className="space-y-3">
                <h3 className="type-body-sm font-semibold text-fg">
                  {t("balances.sheet.perWarehouse", {
                    count: rows.length,
                  })}
                </h3>

                {rows.length === 0 ? (
                  <EmptyState
                    icon={
                      <PackageOpen
                        aria-hidden="true"
                        className="size-6"
                      />
                    }
                    title={t(
                      "balances.sheet.noStock",
                    )}
                  />
                ) : (
                  <ul className="space-y-2.5">
                    {rows.map(
                      (row) => {
                        const qty =
                          parseQty(
                            row.qtyOnHand,
                          );

                        const name =
                          warehouseName(
                            row.warehouseId,
                          );

                        return (
                          <li
                            key={
                              row.warehouseId
                            }
                            className="rounded-card border border-border bg-surface p-3.5"
                          >
                            <div className="mb-2 flex items-center justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <IconTile
                                  icon={
                                    <WarehouseIcon />
                                  }
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="truncate type-body-sm font-semibold text-fg">
                                    {name}
                                  </p>
                                  <p className="truncate type-caption text-fg-muted">
                                    {branchName(
                                      row.branchId,
                                    )}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`
                                  shrink-0
                                  type-body
                                  font-bold
                                  tabular-nums
                                  ${
                                    qty <= 0
                                      ? "text-danger"
                                      : "text-fg"
                                  }
                                `}
                              >
                                {formatQty(
                                  row.qtyOnHand,
                                  locale,
                                )}
                              </span>
                            </div>

                            <Meter
                              value={Math.max(0, qty)}
                              max={max}
                              label={name}
                              tone={
                                qty <= 0
                                  ? "danger"
                                  : "brand"
                              }
                            />
                          </li>
                        );
                      },
                    )}
                  </ul>
                )}
              </section>
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
