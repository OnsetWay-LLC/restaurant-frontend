import {
  useState,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../../lib/idempotency";

import {
  mapServerError,
  type FormAlert,
} from "../../../../lib/server-errors";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  ItemPicker,
} from "../../items/components/ItemPicker";

import {
  BarcodeScanBox,
} from "../../../purchasing/barcodes/BarcodeScanBox";

import type {
  KnownItem,
} from "../../stock/stock.types";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  newReservationForm,
  toCreateReservation,
  validateReservationForm,
  type ReservationFormErrors,
} from "../reservation-logic";

import {
  useAvailableToPromise,
  useCreateReservation,
} from "../reservations.queries";

import {
  RESERVATION_SOURCES,
  type ReservationForm,
  type ReservationSource,
} from "../reservations.types";

/*
 * ==========================================
 * HOLD STOCK (new reservation)
 * ==========================================
 *
 * POST /inventory/reservations
 * (inv.reservation.create, Idempotency-Key)
 *
 * Item, warehouse, quantity (base unit),
 * what it's for, optional expiry and note.
 * Shows what can still be promised in that
 * warehouse. Nothing moves — it's a hold.
 *
 * Mounted per opening.
 */
export function ReservationFormSheet({
  defaultItem,
  defaultWarehouseId,
  onOpenChange,
}: {
  defaultItem?: KnownItem | null;
  defaultWarehouseId?: string;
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

  const create =
    useCreateReservation();

  const {
    key: idempotencyKey,
    renew: renewIdempotencyKey,
  } =
    useIdempotencyKey();

  const [
    item,
    setItem,
  ] =
    useState<KnownItem | null>(defaultItem ?? null);

  const [
    values,
    setValues,
  ] =
    useState<ReservationForm>(
      () =>
        newReservationForm({
          itemId: defaultItem?.id ?? "",
          warehouseId: defaultWarehouseId ?? "",
        }),
    );

  const [
    dirty,
    setDirty,
  ] =
    useState(false);

  const [
    errors,
    setErrors,
  ] =
    useState<ReservationFormErrors>({});

  const [
    alert,
    setAlert,
  ] =
    useState<FormAlert | null>(null);

  const [
    isSubmitting,
    setSubmitting,
  ] =
    useState(false);

  const atp =
    useAvailableToPromise(
      values.itemId,
      values.warehouseId || undefined,
      Boolean(values.itemId && values.warehouseId),
    );

  const available =
    atp.data?.find(
      (row) =>
        row.warehouseId ===
        values.warehouseId,
    );

  const change =
    (next: Partial<ReservationForm>) => {
      setDirty(true);
      setErrors({});
      setValues((current) => ({
        ...current,
        ...next,
      }));
    };

  const error =
    (field: keyof ReservationForm) =>
      errors[field]
        ? t(errors[field])
        : undefined;

  const onSubmit =
    async () => {
      const found =
        validateReservationForm(
          values,
          new Date(),
        );

      setErrors(found);
      setAlert(null);

      if (Object.keys(found).length > 0) {
        return;
      }

      setSubmitting(true);

      try {
        await create.mutateAsync({
          body: toCreateReservation(values),
          idempotencyKey,
        });

        toast.success(
          t("reservations.created"),
        );
        onOpenChange(false);
      } catch (failure) {
        if (!shouldKeepIdempotencyKey(failure)) {
          renewIdempotencyKey();
        }

        setAlert(
          mapServerError(failure).alert ?? {
            messageKey: "server.GENERIC",
          },
        );
      } finally {
        setSubmitting(false);
      }
    };

  const unit =
    lookups.unitShort(
      item?.baseUomId,
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("reservations.newTitle")}
      description={t(
        "reservations.sheetDescription",
      )}
      submitLabel={t("reservations.hold")}
      isSubmitting={isSubmitting}
      isDirty={dirty}
      alert={alert}
      onSubmit={async (event) => {
        event?.preventDefault();
        await onSubmit();
      }}
      size="md"
    >
      {/*
        * X4: a scan picks the item (and shows its
        * stock, price and open orders).
        */}
      <BarcodeScanBox
        mode="pick"
        onScanned={(scanned, result) => {
          const known = lookups.itemById.get(scanned.item_id);

          setItem({
            id: scanned.item_id,
            name: scanned.item_name,
            sku: result.item.sku,
            baseUomId: known?.baseUomId ?? (result.unit.is_base_unit ? result.unit.uom_id : ""),
          } as KnownItem);
          change({ itemId: scanned.item_id });
        }}
      />

      <FormField
        id="reservation-item"
        label={t("reservations.item")}
        required
        error={error("itemId")}
      >
        <ItemPicker
          id="reservation-item"
          value={values.itemId}
          selected={item}
          onSelect={(next) => {
            setItem(next);
            change({
              itemId: next?.id ?? "",
            });
          }}
          isInvalid={Boolean(errors.itemId)}
          placeholder={t("movements.form.itemPlaceholder")}
        />
      </FormField>

      <FormField
        id="reservation-warehouse"
        label={t("reservations.warehouse")}
        required
        error={error("warehouseId")}
      >
        <Select
          aria-label={t("reservations.warehouse")}
          dir={i18n.dir()}
          isInvalid={Boolean(errors.warehouseId)}
          value={values.warehouseId || undefined}
          placeholder={t("reservations.pickWarehouse")}
          onValueChange={(value) =>
            change({
              warehouseId: value,
            })
          }
          options={lookups.pickableWarehouses.map(
            (warehouse) => ({
              value: warehouse.id,
              label: warehouse.name,
            }),
          )}
        />
      </FormField>

      {available && (
        <p className="rounded-control bg-surface-muted px-3 py-2 type-body-sm text-fg">
          {t("reservations.availableNow", {
            qty: lookups.qtyWithUnit(
              available.availableQty,
              item?.baseUomId,
            ),
          })}
        </p>
      )}

      <FormField
        id="reservation-qty"
        label={t("reservations.qty")}
        required
        description={t("reservations.qtyHint")}
        error={error("qty")}
      >
        <div className="flex items-center gap-2">
          <Input
            id="reservation-qty"
            inputMode="decimal"
            dir="ltr"
            autoComplete="off"
            className="max-w-36 tabular-nums"
            isInvalid={Boolean(errors.qty)}
            value={values.qty}
            onChange={(event) =>
              change({
                qty: event.target.value,
              })
            }
          />
          <span className="type-body-sm text-fg-secondary">
            {unit}
          </span>
        </div>
      </FormField>

      <FormField
        id="reservation-source"
        label={t("reservations.source")}
        required
      >
        <Select
          aria-label={t("reservations.source")}
          dir={i18n.dir()}
          value={values.sourceType}
          onValueChange={(value) =>
            change({
              sourceType:
                value as ReservationSource,
            })
          }
          options={RESERVATION_SOURCES.map(
            (source) => ({
              value: source,
              label: t(
                `reservations.sources.${source}`,
              ),
            }),
          )}
        />
      </FormField>

      <FormField
        id="reservation-expires"
        label={`${t("reservations.expiresAt")} (${t("common.optional")})`}
        description={t("reservations.expiresHint")}
        error={error("expiresAt")}
      >
        <Input
          id="reservation-expires"
          type="datetime-local"
          dir="ltr"
          isInvalid={Boolean(errors.expiresAt)}
          value={values.expiresAt}
          onChange={(event) =>
            change({
              expiresAt:
                event.target.value,
            })
          }
        />
      </FormField>

      <FormField
        id="reservation-notes"
        label={`${t("reservations.notes")} (${t("common.optional")})`}
      >
        <Textarea
          id="reservation-notes"
          rows={2}
          maxLength={500}
          value={values.notes}
          onChange={(event) =>
            change({
              notes:
                event.target.value,
            })
          }
        />
      </FormField>
    </FormSheet>
  );
}
