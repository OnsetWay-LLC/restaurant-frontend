import {
  useState,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  isolate,
} from "../../inventory-format";

import {
  shipmentToForm,
  toShipmentRequest,
  type ShipmentFormValues,
} from "../transfer-logic";

import {
  useUpdateShipment,
} from "../transfers.queries";

import type {
  Transfer,
} from "../transfers.types";

import {
  ShipmentFields,
} from "./ShipmentFields";

import {
  useSheetSubmit,
} from "./use-sheet-submit";

/*
 * ==========================================
 * SHIPMENT DETAILS
 * ==========================================
 *
 * PATCH /transfers/requests/:id/shipment
 * (trf.shipment.update; approved or in
 * transit). An emptied field is cleared
 * (null).
 *
 * Mounted per opening.
 */
export function ShipmentSheet({
  transfer,
  onOpenChange,
}: {
  transfer: Transfer;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const save =
    useUpdateShipment(
      transfer.id,
    );

  const [
    values,
    setValues,
  ] =
    useState<ShipmentFormValues>(
      () => shipmentToForm(transfer),
    );

  const [
    dirty,
    setDirty,
  ] =
    useState(false);

  const {
    alert,
    isSubmitting,
    submit,
  } =
    useSheetSubmit();

  const onSubmit =
    submit(
      async () => {
        await save.mutateAsync(
          toShipmentRequest(
            values,
            true,
          ),
        );

        toast.success(
          t("transfers.shipment.saved", {
            number: isolate(
              transfer.number,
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
      title={t("transfers.shipment.title")}
      description={t(
        "transfers.shipment.description",
      )}
      submitLabel={t("common.save")}
      isSubmitting={isSubmitting}
      isDirty={dirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <ShipmentFields
        idPrefix="shipment"
        values={values}
        onChange={(next) => {
          setDirty(true);
          setValues(next);
        }}
      />
    </FormSheet>
  );
}
