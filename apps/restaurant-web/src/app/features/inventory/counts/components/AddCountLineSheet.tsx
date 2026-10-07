import {
  useMemo,
  useState,
} from "react";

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
  Input,
  Select,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../../lib/calendar-day";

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
  useBatchesFor,
} from "../../batches/batches.queries";

import {
  isolate,
} from "../../inventory-format";

import {
  ItemPicker,
} from "../../items/components/ItemPicker";

import {
  sortLocations,
} from "../../locations/locations-logic";

import {
  useLocations,
} from "../../locations/locations.queries";

import type {
  KnownItem,
} from "../../stock/stock.types";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  addCountLineSchema,
  toAddCountLineRequest,
  type AddCountLineValues,
} from "../count-logic";

import {
  useAddCountLine,
} from "../counts.queries";

import type {
  Count,
} from "../counts.types";

/*
 * ==========================================
 * ADD STOCK WE FOUND
 * ==========================================
 *
 * POST /inventory/stock-counts/:id/lines
 * (inv.count.update, v1.5 §2.4)
 *
 * Stock on the shelf that the books don't
 * have: item, shelf (the count's shelf on a
 * one-shelf count), batch (optional) and the
 * counted quantity in the base unit. Book
 * quantity = 0, so it becomes a surplus.
 *
 * Already a line? COUNT_LINE_DUPLICATE —
 * type the quantity on that line instead.
 *
 * Mounted per opening.
 */
export function AddCountLineSheet({
  count,
  onOpenChange,
}: {
  count: Count;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups();

  const add =
    useAddCountLine(
      count.id,
    );

  const [
    item,
    setItem,
  ] =
    useState<KnownItem | null>(null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<AddCountLineValues>({
      schema:
        addCountLineSchema,
      defaultValues: {
        itemId: "",
        locationId:
          count.locationId ?? "",
        batchId: "",
        countedQty: "",
      },
      fieldCodes: {
        COUNT_LINE_DUPLICATE:
          "itemId",
        ITEM_NOT_FOUND_OR_INACTIVE:
          "itemId",
        INVALID_COUNT_SCOPE:
          "locationId",
        LOCATION_NOT_IN_WAREHOUSE:
          "locationId",
        LOCATION_INACTIVE:
          "locationId",
        BATCH_NOT_FOUND:
          "batchId",
        INVALID_COUNTED_QTY:
          "countedQty",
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
    }) as AddCountLineValues;

  const shelvesQuery =
    useLocations(
      count.warehouseId,
    );

  const shelves =
    useMemo(
      () =>
        sortLocations(
          (shelvesQuery.data ?? []).filter(
            (shelf) =>
              shelf.isActive &&
              (!count.locationId ||
                shelf.id ===
                  count.locationId),
          ),
          lookups.locale,
        ),
      [shelvesQuery.data, count.locationId, lookups.locale],
    );

  const batchesQuery =
    useBatchesFor(
      item?.id ?? null,
      count.warehouseId,
    );

  const onSubmit =
    submit(
      async (form_) => {
        await add.mutateAsync(
          toAddCountLineRequest(
            form_,
          ),
        );

        toast.success(
          t("counts.add.success", {
            item: isolate(
              item?.name ?? "",
            ),
          }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("counts.add.title")}
      description={t(
        "counts.add.description",
      )}
      submitLabel={t(
        "counts.add.submit",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <Controller
        control={form.control}
        name="itemId"
        render={({ field }) => (
          <FormField
            id="count-add-item"
            label={t("movements.form.item")}
            required
            error={fieldErrorText(
              errors.itemId,
              t,
            )}
          >
            <ItemPicker
              id="count-add-item"
              value={field.value}
              selected={item}
              onSelect={(next) => {
                setItem(next);
                field.onChange(
                  next?.id ?? "",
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

      <Controller
        control={form.control}
        name="locationId"
        render={({ field }) => (
          <FormField
            id="count-add-shelf"
            label={t("movements.form.shelf.label")}
            required
            error={fieldErrorText(
              errors.locationId,
              t,
            )}
          >
            <Select
              aria-label={t(
                "movements.form.shelf.label",
              )}
              dir={i18n.dir()}
              disabled={
                Boolean(count.locationId)
              }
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
                "movements.form.shelf.placeholder",
              )}
              isInvalid={Boolean(
                errors.locationId,
              )}
              options={shelves.map(
                (shelf) => ({
                  value: shelf.id,
                  label: `${shelf.code} — ${shelf.name}`,
                }),
              )}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="batchId"
        render={({ field }) => (
          <FormField
            id="count-add-batch"
            label={t("counts.add.batch")}
            description={t(
              "counts.add.batchHint",
            )}
          >
            <Select
              aria-label={t(
                "counts.add.batch",
              )}
              dir={i18n.dir()}
              disabled={!item}
              value={
                field.value ||
                "none"
              }
              onValueChange={(next) =>
                field.onChange(
                  next === "none"
                    ? ""
                    : (next ?? ""),
                )
              }
              options={[
                {
                  value: "none",
                  label: t(
                    "counts.add.noBatch",
                  ),
                },
                ...(
                  batchesQuery.data
                    ?.items ?? []
                ).map(
                  (batch) => ({
                    value: batch.batchId,
                    label: [
                      batch.batchNo,
                      formatDay(
                        batch.expiryDate,
                        lookups.locale,
                      ),
                    ]
                      .map(isolate)
                      .join(" · "),
                  }),
                ),
              ]}
            />
          </FormField>
        )}
      />

      <FormField
        id="count-add-qty"
        label={t("counts.add.qty", {
          unit: lookups.unitName(
            item?.baseUomId,
          ),
        })}
        required
        error={fieldErrorText(
          errors.countedQty,
          t,
        )}
      >
        <Input
          id="count-add-qty"
          inputMode="decimal"
          autoComplete="off"
          dir="ltr"
          placeholder="0"
          className="text-lg font-semibold tabular-nums"
          isInvalid={Boolean(
            errors.countedQty,
          )}
          {...form.register(
            "countedQty",
          )}
        />
      </FormField>

      {values.itemId &&
        values.locationId && (
          <p className="type-caption text-fg-muted">
            {t("counts.add.preview")}
          </p>
        )}
    </FormSheet>
  );
}
