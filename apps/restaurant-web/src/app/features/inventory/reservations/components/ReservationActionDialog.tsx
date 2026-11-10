import {
  useState,
} from "react";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  Input,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../../lib/idempotency";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  actionBody,
  validateActionQty,
} from "../reservation-logic";

import {
  useReservationAction,
} from "../reservations.queries";

import type {
  Reservation,
  ReservationAction,
} from "../reservations.types";

/*
 * ==========================================
 * RELEASE / CONSUME A RESERVATION
 * ==========================================
 *
 * POST /inventory/reservations/:id/release
 * POST /inventory/reservations/:id/consume
 * (inv.reservation.manage, Idempotency-Key)
 *
 * Empty quantity = everything still held.
 * Release gives it back; consume marks it
 * used (stock moves through its own document,
 * not here).
 */
export function ReservationActionDialog({
  reservation,
  action,
  onOpenChange,
}: {
  reservation: Reservation;
  action: ReservationAction;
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

  const showError =
    useErrorToast();

  const run =
    useReservationAction();

  const {
    key: idempotencyKey,
    renew,
  } =
    useIdempotencyKey();

  const [
    qty,
    setQty,
  ] =
    useState("");

  const qtyError =
    validateActionQty(
      qty,
      reservation.remainingQty,
    );

  const baseUomId =
    lookups.itemById.get(
      reservation.itemId,
    )?.baseUomId;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(`reservations.actions.${action}.title`)}
      description={t(
        `reservations.actions.${action}.description`,
        {
          qty: lookups.qtyWithUnit(
            reservation.remainingQty,
            baseUomId,
          ),
        },
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(`reservations.actions.${action}.confirm`)}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant={
        action === "release"
          ? "destructive"
          : undefined
      }
      confirmDisabled={Boolean(qtyError)}
      onConfirm={async () => {
        try {
          await run.mutateAsync({
            id: reservation.id,
            action,
            body: actionBody(qty),
            idempotencyKey,
          });
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) {
            renew();
          }

          throw error;
        }

        toast.success(
          t(`reservations.actions.${action}.done`),
        );
      }}
      onConfirmError={showError}
    >
      <FormField
        id="reservation-action-qty"
        label={`${t("reservations.qty")} (${t("common.optional")})`}
        description={t("reservations.actionQtyHint")}
        error={
          qtyError
            ? t(qtyError)
            : undefined
        }
      >
        <Input
          id="reservation-action-qty"
          inputMode="decimal"
          dir="ltr"
          autoComplete="off"
          className="max-w-36 tabular-nums"
          isInvalid={Boolean(qtyError)}
          value={qty}
          onChange={(event) =>
            setQty(
              event.target.value,
            )
          }
        />
      </FormField>
    </ConfirmDialog>
  );
}
