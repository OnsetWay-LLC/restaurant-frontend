import {
  useMemo,
} from "react";

import {
  Info,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import {
  Controller,
  useWatch,
  type UseFormReturn,
} from "react-hook-form";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  IconButton,
  Input,
  Select,
} from "@onsetway/ui";

import {
  formatDay,
  todayDay,
} from "../../../../lib/calendar-day";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  useBatchesFor,
} from "../../batches/batches.queries";

import {
  isolate,
} from "../../inventory-format";

import {
  INV,
} from "../../inventory-permissions";

import {
  ItemPicker,
  type StockPickList,
} from "../../items/components/ItemPicker";

import {
  useItem,
} from "../../items/items.queries";

import type {
  KnownItem,
} from "../../stock/stock.types";

import {
  useItemUnitOptions,
} from "../../uom/use-item-unit-options";

import type {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  batchesOnShelf,
  exceedsAvailable,
  shelvesForItem,
  TRANSFER_NOTES_MAX,
  type ShelfStockRow,
  type TransferFormValues,
  type TransferIntent,
  type TransferLineValues,
} from "../transfer-logic";

/*
 * ==========================================
 * ONE TRANSFER LINE
 * ==========================================
 *
 *   item · quantity · unit · note
 *
 * "Request" (goods for my warehouse): items
 * the sending warehouse can give, each with
 * what's available. No shelf, no batch — the
 * sender's issue takes them.
 *
 * "Send" (from my warehouse): items on hand
 * there; the shelf is required, and the batch
 * too when that shelf holds batches (nearest
 * expiry first; blocked / expired can't be
 * picked).
 *
 * More than is available → a warning (the
 * real check is on "Submit").
 * A shortage from "Submit" (INSUFFICIENT_STOCK
 * → shortages) paints the card red with what
 * is available.
 */
export function TransferLineCard({
  form,
  index,
  mode,
  sourceWarehouseId,
  stock,
  availableOf,
  shelfRows,
  picked,
  onPick,
  onRemove,
  canRemove,
  problem,
  lookups,
}: {
  form: UseFormReturn<TransferFormValues>;
  index: number;
  mode: TransferIntent;
  sourceWarehouseId: string;

  /*
   * The items to pick from (undefined = the
   * usual item list).
   */
  stock?: StockPickList;

  /*
   * "Request": what the sender can give of an
   * item (base unit), and as "10 kg".
   */
  availableOf: (itemId: string) => { qty: string; label: string; unitName: string | null } | undefined;

  /*
   * "Send": the warehouse's stock per shelf
   * and batch.
   */
  shelfRows: readonly ShelfStockRow[];
  picked: KnownItem | null;
  onPick: (item: KnownItem | null) => void;
  onRemove: () => void;
  canRemove: boolean;
  problem: string | null;
  lookups: ReturnType<typeof useInventoryLookups>;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const canViewBatches =
    useCan(INV.batchView);

  const sending =
    mode === "send";

  const line =
    useWatch({
      control:
        form.control,
      name: `lines.${index}`,
    });

  const errors =
    form.formState.errors.lines?.[index];

  const known =
    line.itemId
      ? (picked?.id === line.itemId
          ? picked
          : (lookups.itemById.get(
              line.itemId,
            ) ??
            stock?.items.find(
              (option) =>
                option.id === line.itemId,
            )))
      : undefined;

  const itemQuery =
    useItem(
      line.itemId || null,
      lookups.canListItems &&
        Boolean(line.itemId) &&
        !known,
    );

  const item: KnownItem | null =
    known ??
    (itemQuery.data
      ? {
          id: itemQuery.data.id,
          name: itemQuery.data.name,
          sku: itemQuery.data.sku,
          baseUomId:
            itemQuery.data.baseUomId,
          status:
            itemQuery.data.status,
        }
      : null);

  const {
    options: knownUnitOptions,
    links: unitLinks,
  } =
    useItemUnitOptions(
      item,
      lookups,
    );

  /*
   * "Request": the sender's base unit name
   * (the requester may not see the unit list).
   */
  const serverUnitName =
    !sending && item
      ? availableOf(item.id)?.unitName
      : null;

  const unitOptions =
    serverUnitName
      ? knownUnitOptions.map(
          (option) =>
            option.value === item?.baseUomId
              ? {
                  ...option,
                  label: t("movements.form.unitBase", {
                    name: serverUnitName,
                  }),
                }
              : option,
        )
      : knownUnitOptions;

  /*
   * Blocked batches (the shelf list doesn't
   * say).
   */
  const batchesQuery =
    useBatchesFor(
      item?.id ?? null,
      sourceWarehouseId || null,
      sending &&
        canViewBatches,
    );

  const blocked =
    useMemo(
      () =>
        new Set(
          (batchesQuery.data?.items ?? [])
            .filter(
              (batch) =>
                batch.isBlocked,
            )
            .map(
              (batch) =>
                batch.batchId,
            ),
        ),
      [batchesQuery.data],
    );

  const shelfInfo =
    useMemo(
      () =>
        sending && line.itemId
          ? shelvesForItem(
              shelfRows,
              line.itemId,
              lookups.locale,
            )
          : { shelves: [], unassignedQty: 0 },
      [sending, shelfRows, line.itemId, lookups.locale],
    );

  const onShelves =
    shelfInfo.shelves.length > 0;

  const batches =
    useMemo(
      () =>
        sending && line.itemId
          ? batchesOnShelf(
              shelfRows,
              line.itemId,
              onShelves
                ? line.fromLocationId || "__none__"
                : null,
            )
          : [],
      [sending, shelfRows, line.itemId, line.fromLocationId, onShelves],
    );

  const today =
    todayDay();

  const usable =
    (batch: { id: string; expiryDate: string | null }) =>
      !blocked.has(batch.id) &&
      !(batch.expiryDate && batch.expiryDate < today);

  const field =
    <TName extends keyof TransferLineValues>(name: TName) =>
      `lines.${index}.${name}` as `lines.${number}.${TName}`;

  /*
   * One shelf / one usable batch: chosen for
   * them.
   */
  const pickSources =
    (itemId: string, locationId?: string) => {
      const shelves =
        shelvesForItem(
          shelfRows,
          itemId,
        ).shelves;

      const shelfId =
        locationId ??
        (shelves.length === 1
          ? shelves[0].id
          : "");

      form.setValue(
        field("fromLocationId"),
        shelfId,
      );

      const options =
        batchesOnShelf(
          shelfRows,
          itemId,
          shelves.length > 0
            ? shelfId || "__none__"
            : null,
        ).filter(usable);

      form.setValue(
        field("batchId"),
        options.length === 1
          ? options[0].id
          : "",
      );
    };

  /*
   * How much can go out of what's chosen
   * (base unit).
   */
  const limit =
    useMemo(
      () => {
        if (!line.itemId) {
          return undefined;
        }

        if (!sending) {
          return availableOf(line.itemId)?.qty;
        }

        const batch =
          batches.find(
            (option) =>
              option.id === line.batchId,
          );

        if (batch) {
          return String(batch.qty);
        }

        const shelf =
          shelfInfo.shelves.find(
            (option) =>
              option.id === line.fromLocationId,
          );

        return shelf
          ? String(shelf.qty)
          : undefined;
      },
      [sending, line.itemId, line.batchId, line.fromLocationId, batches, shelfInfo, availableOf],
    );

  const factor =
    line.uomId &&
    item &&
    line.uomId !== item.baseUomId
      ? Number(
          unitLinks.find(
            (link) =>
              link.unitId ===
              line.uomId,
          )?.factorToBase ?? 1,
        )
      : 1;

  const tooMuch =
    limit !== undefined &&
    exceedsAvailable(
      line.qty,
      factor,
      limit,
    );

  const limitLabel =
    limit !== undefined && item
      ? sending
        ? lookups.qtyWithUnit(
            limit,
            item.baseUomId,
          )
        : (availableOf(item.id)?.label ?? "")
      : "";

  return (
    <li
      className={`
        space-y-4
        rounded-card
        border
        bg-surface
        p-4
        shadow-xs
        dark:shadow-none
        ${
          problem
            ? "border-danger/50 ring-1 ring-danger/30"
            : "border-border"
        }
      `}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex size-7 items-center justify-center rounded-full bg-brand-soft type-caption font-bold tabular-nums text-brand-primary">
          {index + 1}
        </span>
        {canRemove && (
          <IconButton
            variant="ghost"
            size="sm"
            icon={<Trash2 />}
            aria-label={t(
              "transfers.form.removeLine",
              {
                line: index + 1,
              },
            )}
            onClick={onRemove}
          />
        )}
      </div>

      {problem && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-input border border-danger/30 bg-danger/10 px-3 py-2 type-body-sm text-danger"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          {problem}
        </p>
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)_minmax(0,1fr)]">
        <Controller
          control={form.control}
          name={field("itemId")}
          render={({ field: itemField }) => (
            <FormField
              id={`trf-line-${index}-item`}
              label={t("movements.form.item")}
              required
              error={fieldErrorText(
                errors?.itemId,
                t,
              )}
            >
              <ItemPicker
                id={`trf-line-${index}-item`}
                value={itemField.value}
                selected={item}
                stock={stock}
                disabled={!sourceWarehouseId}
                onSelect={(next) => {
                  onPick(next);
                  itemField.onChange(
                    next?.id ?? "",
                  );
                  form.setValue(
                    field("uomId"),
                    next?.baseUomId ?? "",
                  );
                  form.clearErrors([
                    field("fromLocationId"),
                    field("batchId"),
                  ]);

                  if (sending && next) {
                    pickSources(next.id);
                  } else {
                    form.setValue(
                      field("fromLocationId"),
                      "",
                    );
                    form.setValue(
                      field("batchId"),
                      "",
                    );
                  }
                }}
                onBlur={itemField.onBlur}
                isInvalid={Boolean(
                  errors?.itemId,
                )}
                placeholder={
                  sourceWarehouseId
                    ? t("movements.form.itemPlaceholder")
                    : t("transfers.form.lineSource.sourceFirst")
                }
              />
            </FormField>
          )}
        />

        <FormField
          id={`trf-line-${index}-qty`}
          label={t("movements.form.qty")}
          required
          description={
            limitLabel && !tooMuch
              ? t("transfers.form.available", {
                  qty: limitLabel,
                })
              : undefined
          }
          error={fieldErrorText(
            errors?.qty,
            t,
          )}
        >
          <Input
            id={`trf-line-${index}-qty`}
            inputMode="decimal"
            autoComplete="off"
            dir="ltr"
            placeholder="0"
            className="font-semibold tabular-nums"
            isInvalid={Boolean(
              errors?.qty,
            )}
            {...form.register(
              field("qty"),
            )}
          />
        </FormField>

        <Controller
          control={form.control}
          name={field("uomId")}
          render={({ field: unitField }) => (
            <FormField
              id={`trf-line-${index}-unit`}
              label={t("movements.form.unit")}
              required
              error={fieldErrorText(
                errors?.uomId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "movements.form.unit",
                )}
                dir={i18n.dir()}
                disabled={!item}
                value={
                  unitField.value ||
                  undefined
                }
                onValueChange={(next) => {
                  if (next) {
                    unitField.onChange(next);
                  }
                }}
                placeholder={t(
                  "movements.form.unitPlaceholder",
                )}
                isInvalid={Boolean(
                  errors?.uomId,
                )}
                options={unitOptions}
              />
            </FormField>
          )}
        />
      </div>

      {tooMuch && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-input border border-warning/30 bg-warning/10 px-3 py-2 type-body-sm text-fg"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-warning"
          />
          {t("transfers.form.overAvailable", {
            qty: limitLabel,
          })}
        </p>
      )}

      {sending ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Controller
            control={form.control}
            name={field("fromLocationId")}
            render={({ field: shelfField }) => (
              <FormField
                id={`trf-line-${index}-shelf`}
                label={t("transfers.form.fromShelf")}
                required={onShelves}
                description={
                  line.itemId && !onShelves
                    ? t("transfers.form.lineSource.notOnShelf")
                    : undefined
                }
                error={fieldErrorText(
                  errors?.fromLocationId,
                  t,
                )}
              >
                <Select
                  aria-label={t(
                    "transfers.form.fromShelf",
                  )}
                  dir={i18n.dir()}
                  disabled={
                    !line.itemId ||
                    !onShelves
                  }
                  value={
                    shelfField.value ||
                    undefined
                  }
                  onValueChange={(next) => {
                    if (!next || !line.itemId) {
                      return;
                    }

                    shelfField.onChange(next);
                    form.clearErrors([
                      field("fromLocationId"),
                      field("batchId"),
                    ]);
                    pickSources(
                      line.itemId,
                      next,
                    );
                  }}
                  placeholder={
                    !line.itemId
                      ? t("transfers.form.lineSource.itemFirst")
                      : onShelves
                        ? t("transfers.form.lineSource.pickShelf")
                        : t("transfers.form.lineSource.noShelf")
                  }
                  isInvalid={Boolean(
                    errors?.fromLocationId,
                  )}
                  options={shelfInfo.shelves.map(
                    (shelf) => ({
                      value: shelf.id,
                      label: [
                        `${shelf.code} — ${shelf.name}`,
                        item
                          ? lookups.qtyWithUnit(
                              shelf.qty,
                              item.baseUomId,
                            )
                          : "",
                      ]
                        .filter(Boolean)
                        .map(isolate)
                        .join(" · "),
                    }),
                  )}
                />
              </FormField>
            )}
          />

          <Controller
            control={form.control}
            name={field("batchId")}
            render={({ field: batchField }) => (
              <FormField
                id={`trf-line-${index}-batch`}
                label={t("transfers.form.batch")}
                required={batches.length > 0}
                error={fieldErrorText(
                  errors?.batchId,
                  t,
                )}
              >
                <Select
                  aria-label={t(
                    "transfers.form.batch",
                  )}
                  dir={i18n.dir()}
                  disabled={
                    batches.length === 0
                  }
                  value={
                    batchField.value ||
                    undefined
                  }
                  onValueChange={(next) => {
                    if (next) {
                      batchField.onChange(next);
                      form.clearErrors(
                        field("batchId"),
                      );
                    }
                  }}
                  placeholder={
                    !line.itemId ||
                    (onShelves &&
                      !line.fromLocationId)
                      ? t("transfers.form.lineSource.shelfFirst")
                      : batches.length > 0
                        ? t("transfers.form.lineSource.pickBatch")
                        : t("transfers.form.noBatch")
                  }
                  isInvalid={Boolean(
                    errors?.batchId,
                  )}
                  options={batches.map(
                    (batch) => ({
                      value: batch.id,
                      label: [
                        batch.batchNo,
                        batch.expiryDate
                          ? formatDay(
                              batch.expiryDate,
                              lookups.locale,
                            )
                          : "",
                        item
                          ? lookups.qtyWithUnit(
                              batch.qty,
                              item.baseUomId,
                            )
                          : "",
                      ]
                        .filter(Boolean)
                        .map(isolate)
                        .join(" · "),
                      disabled:
                        !usable(batch),
                    }),
                  )}
                />
              </FormField>
            )}
          />
        </div>
      ) : (
        <p className="flex items-start gap-2 rounded-input bg-surface-muted px-3 py-2 type-caption text-fg-secondary">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 text-fg-muted"
          />
          {t("transfers.form.lineSource.byIssuer")}
        </p>
      )}

      <FormField
        id={`trf-line-${index}-notes`}
        label={t("transfers.form.lineNote")}
        error={fieldErrorText(
          errors?.notes,
          t,
        )}
      >
        <Input
          id={`trf-line-${index}-notes`}
          autoComplete="off"
          maxLength={TRANSFER_NOTES_MAX}
          {...form.register(
            field("notes"),
          )}
        />
      </FormField>
    </li>
  );
}
