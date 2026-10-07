import {
  useMemo,
} from "react";

import {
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
} from "../../items/components/ItemPicker";

import {
  useItem,
} from "../../items/items.queries";

import type {
  Location,
} from "../../locations/locations.types";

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
  TRANSFER_NOTES_MAX,
  type TransferFormValues,
  type TransferLineValues,
} from "../transfer-logic";

/*
 * ==========================================
 * ONE TRANSFER LINE
 * ==========================================
 *
 *   item · quantity · unit
 *   batch: automatic (nearest expiry, no
 *          blocked / expired) or one batch of
 *          the source warehouse
 *   shelf: any shelf, or one shelf of the
 *          source
 *   note
 *
 * A shortage from "Submit" (INSUFFICIENT_STOCK
 * → shortages) paints the card red with what
 * is available.
 */
export function TransferLineCard({
  form,
  index,
  sourceWarehouseId,
  shelves,
  picked,
  onPick,
  onRemove,
  canRemove,
  problem,
  lookups,
}: {
  form: UseFormReturn<TransferFormValues>;
  index: number;
  sourceWarehouseId: string;
  shelves: readonly Location[];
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
          : lookups.itemById.get(
              line.itemId,
            ))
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
    options: unitOptions,
  } =
    useItemUnitOptions(
      item,
      lookups,
    );

  const batchesQuery =
    useBatchesFor(
      item?.id ?? null,
      sourceWarehouseId || null,
      canViewBatches,
    );

  const batchOptions =
    useMemo(
      () => [
        {
          value: "auto",
          label: t("transfers.form.batchAuto"),
        },
        ...(batchesQuery.data?.items ?? [])
          .filter(
            (batch) =>
              Number(batch.qtyOnHand) > 0 ||
              batch.batchId ===
                line.batchId,
          )
          .map((batch) => ({
            value: batch.batchId,
            label: [
              batch.batchNo,
              formatDay(
                batch.expiryDate,
                lookups.locale,
              ),
              lookups.qtyWithUnit(
                batch.qtyOnHand,
                item?.baseUomId,
              ),
            ]
              .map(isolate)
              .join(" · "),
            disabled:
              batch.isBlocked ||
              batch.daysToExpiry < 0,
          })),
      ],
      [batchesQuery.data, line.batchId, lookups, item?.baseUomId, t],
    );

  const field =
    <TName extends keyof TransferLineValues>(name: TName) =>
      `lines.${index}.${name}` as `lines.${number}.${TName}`;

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
                onSelect={(next) => {
                  onPick(next);
                  itemField.onChange(
                    next?.id ?? "",
                  );
                  form.setValue(
                    field("uomId"),
                    next?.baseUomId ?? "",
                  );
                  form.setValue(
                    field("batchId"),
                    "",
                  );
                }}
                onBlur={itemField.onBlur}
                isInvalid={Boolean(
                  errors?.itemId,
                )}
                placeholder={t(
                  "movements.form.itemPlaceholder",
                )}
              />
            </FormField>
          )}
        />

        <FormField
          id={`trf-line-${index}-qty`}
          label={t("movements.form.qty")}
          required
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

      <div className="grid gap-3 sm:grid-cols-2">
        {canViewBatches && (
          <Controller
            control={form.control}
            name={field("batchId")}
            render={({ field: batchField }) => (
              <FormField
                id={`trf-line-${index}-batch`}
                label={t("transfers.form.batch")}
                description={t(
                  "transfers.form.batchHint",
                )}
              >
                <Select
                  aria-label={t(
                    "transfers.form.batch",
                  )}
                  dir={i18n.dir()}
                  disabled={
                    !item ||
                    !sourceWarehouseId
                  }
                  value={
                    batchField.value ||
                    "auto"
                  }
                  onValueChange={(next) =>
                    batchField.onChange(
                      next === "auto"
                        ? ""
                        : (next ?? ""),
                    )
                  }
                  options={batchOptions}
                />
              </FormField>
            )}
          />
        )}

        <Controller
          control={form.control}
          name={field("fromLocationId")}
          render={({ field: shelfField }) => (
            <FormField
              id={`trf-line-${index}-shelf`}
              label={t("transfers.form.fromShelf")}
              description={t(
                "transfers.form.fromShelfHint",
              )}
            >
              <Select
                aria-label={t(
                  "transfers.form.fromShelf",
                )}
                dir={i18n.dir()}
                disabled={
                  !sourceWarehouseId
                }
                value={
                  shelfField.value ||
                  "any"
                }
                onValueChange={(next) =>
                  shelfField.onChange(
                    next === "any"
                      ? ""
                      : (next ?? ""),
                  )
                }
                options={[
                  {
                    value: "any",
                    label: t(
                      "transfers.form.anyShelf",
                    ),
                  },
                  ...shelves.map(
                    (shelf) => ({
                      value: shelf.id,
                      label: `${shelf.code} — ${shelf.name}`,
                    }),
                  ),
                ]}
              />
            </FormField>
          )}
        />
      </div>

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
