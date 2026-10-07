import {
  useMemo,
  useState,
} from "react";

import {
  ArrowRight,
  Info,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../../lib/calendar-day";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../../lib/idempotency";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  REASON_MAX,
} from "../../batches/batch-logic";

import {
  formatQty,
  isolate,
  readQtyInput,
} from "../../inventory-format";

import {
  ItemPicker,
} from "../../items/components/ItemPicker";

import type {
  KnownItem,
} from "../../stock/stock.types";

import {
  useItemUnitOptions,
} from "../../uom/use-item-unit-options";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import type {
  Warehouse,
} from "../../warehouses/warehouses.types";

import {
  relocationFormSchema,
  sortLocations,
  toRelocationRequest,
  UNASSIGNED,
  type RelocationFormValues,
} from "../locations-logic";

import {
  useCreateRelocation,
  useLocationBalances,
  useLocations,
} from "../locations.queries";

/*
 * ==========================================
 * MOVE BETWEEN SHELVES
 * ==========================================
 *
 * POST /inventory/relocations
 * (inv.movement.create, v1.5 §1.6) with an
 * Idempotency-Key per opening.
 *
 * Same warehouse, another shelf — e.g. put
 * old stock (not on a shelf) on A-01, or tidy
 * up. No journal entry: the value doesn't
 * change.
 *
 * 1. Item (fixed when opened from a row)
 * 2. From: shelves that hold this item (with
 *    how much), or "Not on a shelf"
 * 3. Batch: automatic (nearest expiry first)
 *    or one batch on that shelf
 * 4. To: any other active shelf
 * 5. Quantity + unit, optional note
 *
 * Mounted per opening.
 */
export function RelocationSheet({
  warehouse,
  onOpenChange,
  defaults = {},
}: {
  warehouse: Warehouse;
  onOpenChange: (open: boolean) => void;
  defaults?: {
    item?: KnownItem;
    fromLocationId?: string;
    batchId?: string;
  };
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups();

  const relocate =
    useCreateRelocation();

  const {
    key: idempotencyKey,
    renew: renewIdempotencyKey,
  } =
    useIdempotencyKey();

  const [
    item,
    setItem,
  ] =
    useState<KnownItem | null>(
      defaults.item ?? null,
    );

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<RelocationFormValues>({
      schema:
        relocationFormSchema,
      defaultValues: {
        itemId:
          defaults.item?.id ?? "",
        fromLocationId:
          defaults.fromLocationId ?? "",
        toLocationId: "",
        batchId:
          defaults.batchId ?? "",
        qty: "",
        uomId:
          defaults.item?.baseUomId ?? "",
        reason: "",
      },
      fieldCodes: {
        SAME_LOCATION:
          "toLocationId",
        LOCATION_INACTIVE:
          "toLocationId",
        LOCATION_NOT_IN_WAREHOUSE:
          "toLocationId",
        BATCH_NOT_FOUND:
          "batchId",
        INCOMPATIBLE_UOM:
          "uomId",
        QTY_FRACTION_ON_INDIVISIBLE_UNIT:
          "qty",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({
      control:
        form.control,
    }) as RelocationFormValues;

  const shelvesQuery =
    useLocations(
      warehouse.id,
    );

  const shelves =
    useMemo(
      () =>
        sortLocations(
          shelvesQuery.data ?? [],
          lookups.locale,
        ),
      [shelvesQuery.data, lookups.locale],
    );

  /*
   * Where this item is now, shelf by shelf
   * and batch by batch.
   */
  const stockQuery =
    useLocationBalances(
      {
        warehouseId:
          warehouse.id,
        itemId:
          item?.id,
      },
      Boolean(item),
    );

  const stock =
    useMemo(
      () =>
        item
          ? (stockQuery.data ?? []).filter(
              (row) =>
                row.itemId ===
                item.id,
            )
          : [],
      [stockQuery.data, item],
    );

  const {
    options: unitOptions,
  } =
    useItemUnitOptions(
      item,
      lookups,
    );

  const baseUnit =
    item?.baseUomId;

  const qtyText =
    (qty: number) =>
      lookups.qtyWithUnit(
        qty,
        baseUnit,
      );

  /*
   * From: shelves that hold the item (+ "Not
   * on a shelf" when some is unassigned).
   */
  const fromOptions =
    useMemo(
      () => {
        const totals =
          new Map<string, number>();

        for (const row of stock) {
          const key =
            row.locationId ??
            UNASSIGNED;

          totals.set(
            key,
            (totals.get(key) ?? 0) +
              Number(row.qtyOnHand),
          );
        }

        return [...totals.entries()]
          .filter(
            ([, qty]) =>
              qty > 0,
          )
          .map(
            ([key, qty]) => {
              const shelf =
                shelves.find(
                  (entry) =>
                    entry.id === key,
                );

              const name =
                key === UNASSIGNED
                  ? t("locations.unassigned")
                  : shelf
                    ? `${shelf.code} — ${shelf.name}`
                    : t("locations.unknownShelf");

              return {
                value: key,
                label: `${isolate(name)} · ${isolate(qtyText(qty))}`,
              };
            },
          );
      },
      // qtyText follows lookups
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [stock, shelves, t, lookups],
    );

  /*
   * Batches on the chosen "from" shelf.
   */
  const batchOptions =
    useMemo(
      () => {
        const rows =
          stock.filter(
            (row) =>
              (row.locationId ??
                UNASSIGNED) ===
                values.fromLocationId &&
              Number(row.qtyOnHand) > 0,
          );

        return [
          {
            value: "auto",
            label: t("relocation.batchAuto"),
          },
          ...rows.map(
            (row) => ({
              value:
                row.batchId ?? "none",
              label: [
                row.batchNo ??
                  t("locations.noBatch"),
                row.expiryDate
                  ? formatDay(
                      row.expiryDate,
                      lookups.locale,
                    )
                  : null,
                qtyText(
                  Number(row.qtyOnHand),
                ),
              ]
                .filter(
                  (part): part is string =>
                    Boolean(part),
                )
                .map(isolate)
                .join(" · "),
            }),
          ).filter(
            (option) =>
              option.value !==
              "none",
          ),
        ];
      },
      // qtyText follows lookups
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [stock, values.fromLocationId, t, lookups],
    );

  const toOptions =
    shelves
      .filter(
        (shelf) =>
          shelf.isActive &&
          shelf.id !==
            values.fromLocationId,
      )
      .map(
        (shelf) => ({
          value: shelf.id,
          label: `${shelf.code} — ${shelf.name}`,
        }),
      );

  const fromName =
    values.fromLocationId === UNASSIGNED
      ? t("locations.unassigned")
      : (shelves.find(
          (shelf) =>
            shelf.id ===
            values.fromLocationId,
        )?.code ?? "");

  const toName =
    shelves.find(
      (shelf) =>
        shelf.id ===
        values.toLocationId,
    )?.code ?? "";

  const onSubmit =
    submit(
      async (form_) => {
        try {
          await relocate.mutateAsync({
            body: toRelocationRequest(
              form_,
              warehouse.id,
            ),
            idempotencyKey,
          });
        } catch (error) {
          if (
            !shouldKeepIdempotencyKey(
              error,
            )
          ) {
            renewIdempotencyKey();
          }

          throw error;
        }

        toast.success(
          t("relocation.success", {
            item: isolate(
              item?.name ?? "",
            ),
            qty: lookups.qtyWithUnit(
              readQtyInput(form_.qty) ?? 0,
              form_.uomId,
            ),
            from: isolate(fromName),
            to: isolate(toName),
          }),
        );

        onOpenChange(false);
      },
    );

  const activeShelves =
    shelves.filter(
      (shelf) =>
        shelf.isActive,
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("relocation.title")}
      description={t(
        "relocation.description",
        {
          warehouse:
            warehouse.name,
        },
      )}
      submitLabel={t(
        "relocation.submit",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      {shelvesQuery.isSuccess &&
        activeShelves.length < 2 &&
        !(
          values.fromLocationId ===
            UNASSIGNED &&
          activeShelves.length === 1
        ) && (
          <InfoBanner
            tone="info"
            icon={<Info />}
            title={t(
              "relocation.fewShelves.title",
            )}
            description={t(
              "relocation.fewShelves.description",
            )}
          />
        )}

      <Controller
        control={form.control}
        name="itemId"
        render={({ field }) => (
          <FormField
            id="relocation-item"
            label={t("movements.form.item")}
            required
            error={fieldErrorText(
              errors.itemId,
              t,
            )}
          >
            <ItemPicker
              id="relocation-item"
              value={field.value}
              selected={item}
              onSelect={(next) => {
                setItem(next);
                field.onChange(
                  next?.id ?? "",
                );
                form.setValue(
                  "uomId",
                  next?.baseUomId ?? "",
                );
                form.setValue(
                  "fromLocationId",
                  "",
                );
                form.setValue(
                  "batchId",
                  "",
                );
              }}
              onBlur={field.onBlur}
              isInvalid={Boolean(
                errors.itemId,
              )}
              placeholder={t(
                "movements.form.itemPlaceholder",
              )}
            />
          </FormField>
        )}
      />

      <div className="grid items-start gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <Controller
          control={form.control}
          name="fromLocationId"
          render={({ field }) => (
            <FormField
              id="relocation-from"
              label={t("relocation.from")}
              required
              description={
                item &&
                stockQuery.isSuccess &&
                fromOptions.length === 0
                  ? t("relocation.nothingHere")
                  : undefined
              }
              error={fieldErrorText(
                errors.fromLocationId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "relocation.from",
                )}
                dir={i18n.dir()}
                disabled={!item}
                value={
                  field.value ||
                  undefined
                }
                onValueChange={(next) => {
                  if (!next) {
                    return;
                  }

                  field.onChange(next);
                  form.setValue(
                    "batchId",
                    "",
                  );
                }}
                placeholder={t(
                  "relocation.fromPlaceholder",
                )}
                isInvalid={Boolean(
                  errors.fromLocationId,
                )}
                options={fromOptions}
              />
            </FormField>
          )}
        />

        <ArrowRight
          aria-hidden="true"
          className="mx-auto hidden size-5 text-brand-primary sm:mt-9 sm:block rtl:rotate-180"
        />

        <Controller
          control={form.control}
          name="toLocationId"
          render={({ field }) => (
            <FormField
              id="relocation-to"
              label={t("relocation.to")}
              required
              error={fieldErrorText(
                errors.toLocationId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "relocation.to",
                )}
                dir={i18n.dir()}
                value={
                  field.value ||
                  undefined
                }
                onValueChange={(next) => {
                  if (next) {
                    field.onChange(next);
                  }
                }}
                placeholder={t(
                  "relocation.toPlaceholder",
                )}
                isInvalid={Boolean(
                  errors.toLocationId,
                )}
                options={toOptions}
              />
            </FormField>
          )}
        />
      </div>

      {values.fromLocationId && (
        <Controller
          control={form.control}
          name="batchId"
          render={({ field }) => (
            <FormField
              id="relocation-batch"
              label={t("relocation.batch")}
              description={t(
                "relocation.batchHint",
              )}
              error={fieldErrorText(
                errors.batchId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "relocation.batch",
                )}
                dir={i18n.dir()}
                value={
                  field.value ||
                  "auto"
                }
                onValueChange={(next) => {
                  if (next) {
                    field.onChange(
                      next === "auto"
                        ? ""
                        : next,
                    );
                  }
                }}
                options={batchOptions}
              />
            </FormField>
          )}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-[1fr_minmax(0,13rem)]">
        <FormField
          id="relocation-qty"
          label={t("movements.form.qty")}
          required
          error={fieldErrorText(
            errors.qty,
            t,
          )}
        >
          <Input
            id="relocation-qty"
            inputMode="decimal"
            autoComplete="off"
            dir="ltr"
            placeholder="0"
            className="text-lg font-semibold tabular-nums"
            isInvalid={Boolean(
              errors.qty,
            )}
            {...form.register("qty")}
          />
        </FormField>

        <Controller
          control={form.control}
          name="uomId"
          render={({ field }) => (
            <FormField
              id="relocation-unit"
              label={t("movements.form.unit")}
              required
              error={fieldErrorText(
                errors.uomId,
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
                  field.value ||
                  undefined
                }
                onValueChange={(next) => {
                  if (next) {
                    field.onChange(next);
                  }
                }}
                placeholder={t(
                  "movements.form.unitPlaceholder",
                )}
                options={unitOptions}
              />
            </FormField>
          )}
        />
      </div>

      <FormField
        id="relocation-reason"
        label={t("movements.form.note")}
        description={t(
          "relocation.reasonHint",
        )}
        error={fieldErrorText(
          errors.reason,
          t,
        )}
      >
        <Textarea
          id="relocation-reason"
          rows={2}
          maxLength={REASON_MAX}
          {...form.register(
            "reason",
          )}
        />
      </FormField>

      {fromName &&
        toName &&
        readQtyInput(
          values.qty ?? "",
        ) && (
          <p
            aria-live="polite"
            className="rounded-card border border-brand-primary/25 bg-brand-soft px-4 py-3 type-body-sm text-fg"
          >
            {t("relocation.preview", {
              qty: isolate(
                `${formatQty(
                  readQtyInput(
                    values.qty ?? "",
                  ) ?? 0,
                  lookups.locale,
                )} ${lookups.unitShort(
                  values.uomId,
                )}`,
              ),
              from: isolate(fromName),
              to: isolate(toName),
            })}
          </p>
        )}
    </FormSheet>
  );
}
