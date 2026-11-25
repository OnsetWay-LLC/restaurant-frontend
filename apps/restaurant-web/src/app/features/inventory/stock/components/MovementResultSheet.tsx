import {
  useEffect,
} from "react";

import {
  BookOpen,
  CheckCircle2,
  FileText,
  LayoutGrid,
  Layers,
  Plus,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../../lib/calendar-day";

import {
  sumUnits,
  fromUnits,
  useMoney,
} from "../../../../lib/money";

import {
  MovementTypeBadge,
} from "../../components/inventory-badges";

import {
  isolate,
} from "../../inventory-format";

import {
  ACC,
} from "../../../accounting/accounting-permissions";

import {
  INV,
} from "../../inventory-permissions";

import {
  useLocations,
} from "../../locations/locations.queries";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import type {
  KnownItem,
  MovementGroup,
} from "../stock.types";

import {
  directionOf,
  splitMovementReason,
  voucherSearchPath,
} from "../stock-logic";

import {
  useHeadOfficeCan,
} from "../../../../lib/use-head-office-can";

/*
 * ==========================================
 * MOVEMENT SAVED — WHERE IT WENT
 * ==========================================
 *
 * From the POST answer (Batches v1.2 §1.2):
 *
 *   ✓ Issue saved — Rice, Main store   −7 kg
 *   ┌─────────────────────────────────────┐
 *   │ A-001  expires 15 Oct 2026    −5 kg │
 *   │ B-001  expires 31 Jan 2027    −2 kg │
 *   └─────────────────────────────────────┘
 *   Value  −13.000 JOD   (Costing v1.3 §2)
 *
 *   [Record another]              [Done]
 *
 * A batch number opens the batch page
 * (inv.batch.view). "Old stock" = stock from
 * before batches (batch_id null).
 */
export function MovementResultSheet({
  group,
  item,
  onDone,
  onAnother,
}: {
  group: MovementGroup;
  item: KnownItem;
  onDone: () => void;
  onAnother: () => void;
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

  const canViewBatches =
    useCan(INV.batchView);

  const canViewWarehouses =
    useCan(INV.warehouseView);

  const canViewEntries =
    useHeadOfficeCan(ACC.entryView);

  const canViewVouchers =
    useCan(INV.voucherView);

  /*
   * Its number starts the movements' note.
   */
  const voucherNumber =
    group.movements
      .map((movement) => splitMovementReason(movement.reason).voucherNumber)
      .find(Boolean) ?? null;

  /*
   * Shelf labels (v1.5 §1.5 allocations
   * carry location_id).
   */
  const shelvesQuery =
    useLocations(
      group.warehouseId,
      {
        includeInactive: true,
        enabled:
          canViewWarehouses &&
          group.allocations.some(
            (allocation) =>
              allocation.locationId,
          ),
      },
    );

  const shelfLabel =
    (locationId: string | null) => {
      if (!locationId) {
        return null;
      }

      const shelf =
        shelvesQuery.data?.find(
          (entry) =>
            entry.id ===
            locationId,
        );

      return shelf
        ? isolate(
            `${shelf.code} — ${shelf.name}`,
          )
        : null;
    };

  const typeLabel =
    t(
      `movements.types.${group.type}.label`,
    );

  useEffect(() => {
    toast.success(
      t("movements.form.saved", {
        type: typeLabel,
        item: item.name,
      }),
    );
    // once, when saved
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const costs =
    group.movements
      .map(
        (movement) =>
          movement.totalCost,
      )
      .filter(
        (cost): cost is string =>
          cost !== null,
      );

  const totalValue =
    costs.length > 0
      ? fromUnits(
          sumUnits(costs),
        )
      : null;

  const unit =
    item.baseUomId;

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) {
          onDone();
        }
      }}
    >
      <SheetContent
        size="md"
        title={t("movements.result.title")}
        description={t(
          "movements.result.description",
        )}
        closeLabel={tCommon(
          "overlay.close",
        )}
      >
        <SheetBody className="space-y-5">
          <div className="flex items-start gap-3 rounded-card border border-success/25 bg-success/10 p-4">
            <CheckCircle2
              aria-hidden="true"
              className="mt-0.5 size-6 shrink-0 text-success"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <MovementTypeBadge
                type={group.type}
              />
              <p className="truncate type-body font-semibold text-fg">
                {item.name}
              </p>
              <p className="truncate type-body-sm text-fg-secondary">
                {lookups.warehouseName(
                  group.warehouseId,
                )}
              </p>
            </div>
            <p className="shrink-0 text-2xl font-bold tabular-nums text-fg">
              {lookups.qtyWithUnit(
                group.qtySignedTotal,
                unit,
                {
                  signed: true,
                },
              )}
            </p>
          </div>

          <section
            aria-labelledby="movement-result-batches"
            className="space-y-2"
          >
            <h3
              id="movement-result-batches"
              className="flex items-center gap-2 type-body-sm font-semibold text-fg"
            >
              <Layers
                aria-hidden="true"
                className="size-4 text-brand-primary"
              />
              {group.allocations.length > 1
                ? t("movements.result.split", {
                    count:
                      group.allocations.length,
                  })
                : t("movements.result.batch")}
            </h3>

            <ul className="divide-y divide-border rounded-card border border-border bg-surface">
              {group.allocations.map(
                (allocation) => (
                  <li
                    key={
                      allocation.movementId
                    }
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      {allocation.batchId &&
                      allocation.batchNo ? (
                        canViewBatches ? (
                          <Link
                            to={`/inventory/batches/${allocation.batchId}`}
                            dir="ltr"
                            className="block truncate rounded-sm font-mono font-semibold text-fg underline-offset-4 hover:text-brand-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                          >
                            {allocation.batchNo}
                          </Link>
                        ) : (
                          <span
                            dir="ltr"
                            className="block truncate font-mono font-semibold text-fg"
                          >
                            {allocation.batchNo}
                          </span>
                        )
                      ) : (
                        <span className="block truncate font-semibold text-fg">
                          {t("movements.result.oldStock")}
                        </span>
                      )}
                      {allocation.expiryDate && (
                        <span className="block type-caption text-fg-muted">
                          {t("movements.batch.expires", {
                            date: formatDay(
                              allocation.expiryDate,
                              lookups.locale,
                            ),
                          })}
                        </span>
                      )}
                      {shelfLabel(
                        allocation.locationId,
                      ) && (
                        <span className="flex items-center gap-1 type-caption text-fg-secondary">
                          <LayoutGrid
                            aria-hidden="true"
                            className="size-3.5"
                          />
                          {t("movements.result.shelf", {
                            shelf: shelfLabel(
                              allocation.locationId,
                            ),
                          })}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums text-fg">
                      {lookups.qtyWithUnit(
                        allocation.qtySigned,
                        unit,
                        {
                          signed: true,
                        },
                      )}
                    </span>
                  </li>
                ),
              )}
            </ul>
          </section>

          {/* 2026-11-19: the POSTED voucher it made by itself */}
          {voucherNumber && (
            <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface px-4 py-3">
              <span className="flex items-center gap-2 type-body-sm font-medium text-fg-secondary">
                <FileText
                  aria-hidden="true"
                  className="size-4 text-brand-primary"
                />
                {t("movements.result.voucher")}
              </span>
              {canViewVouchers ? (
                <Link
                  to={voucherSearchPath(
                    voucherNumber,
                    directionOf(group.type, group.qtySignedTotal),
                  )}
                  dir="ltr"
                  className="rounded-sm font-mono font-semibold text-brand-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {voucherNumber}
                </Link>
              ) : (
                <span
                  dir="ltr"
                  className="font-mono font-semibold text-fg"
                >
                  {voucherNumber}
                </span>
              )}
            </div>
          )}

          {/* v1.2 §2.2: the journal entry it posted */}
          {group.journalEntry && (
            <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface px-4 py-3">
              <span className="flex items-center gap-2 type-body-sm font-medium text-fg-secondary">
                <BookOpen
                  aria-hidden="true"
                  className="size-4 text-brand-primary"
                />
                {t("movements.result.entry")}
              </span>
              {canViewEntries ? (
                <Link
                  to={`/accounting/journal-entries/${group.journalEntry.id}`}
                  dir="ltr"
                  className="rounded-sm font-mono font-semibold text-brand-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {group.journalEntry.entryNumber}
                </Link>
              ) : (
                <span
                  dir="ltr"
                  className="font-mono font-semibold text-fg"
                >
                  {group.journalEntry.entryNumber}
                </span>
              )}
            </div>
          )}

          {totalValue !== null && (
            <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface-muted/60 px-4 py-3">
              <span className="type-body-sm font-medium text-fg-secondary">
                {t("movements.result.value")}
              </span>
              <span className="font-bold tabular-nums text-fg">
                {money.format(
                  totalValue,
                  {
                    signed: true,
                  },
                )}{" "}
                <span className="type-caption text-fg-muted">
                  {money.currency}
                </span>
              </span>
            </div>
          )}
        </SheetBody>

        <SheetFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onAnother}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("movements.result.another")}
          </Button>
          <Button
            type="button"
            onClick={onDone}
          >
            {t("movements.result.done")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
