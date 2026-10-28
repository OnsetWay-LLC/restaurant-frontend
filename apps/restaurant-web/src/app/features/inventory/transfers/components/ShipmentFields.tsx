import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  isValidPhone,
  Textarea,
} from "@onsetway/ui";

import {
  PHONE_INVALID_KEY,
} from "../../../../lib/phone";

import {
  PhoneField,
} from "../../../../lib/phone-field";

import {
  TRANSFER_NOTES_MAX,
  type ShipmentFormValues,
} from "../transfer-logic";

/*
 * Who carries the goods and when they should
 * arrive (§4.6). Every field is optional.
 */
export function ShipmentFields({
  idPrefix,
  values,
  onChange,
}: {
  idPrefix: string;
  values: ShipmentFormValues;
  onChange: (next: ShipmentFormValues) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const set =
    (key: keyof ShipmentFormValues) =>
      (event: { target: { value: string } }) =>
        onChange({
          ...values,
          [key]: event.target.value,
        });

  /*
   * After-test §B: +<country code><number>
   * (the server answers INVALID_PHONE with
   * field "driver_phone").
   */
  const phoneInvalid =
    values.driverPhone.startsWith("+") &&
    !isValidPhone(values.driverPhone);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField
        id={`${idPrefix}-carrier`}
        label={t("transfers.shipment.carrier")}
      >
        <Input
          id={`${idPrefix}-carrier`}
          maxLength={100}
          value={values.carrierName}
          placeholder={t(
            "transfers.shipment.carrierPlaceholder",
          )}
          onChange={set("carrierName")}
        />
      </FormField>
      <FormField
        id={`${idPrefix}-vehicle`}
        label={t("transfers.shipment.vehicle")}
      >
        <Input
          id={`${idPrefix}-vehicle`}
          dir="ltr"
          maxLength={50}
          value={values.vehicleNo}
          onChange={set("vehicleNo")}
        />
      </FormField>
      <FormField
        id={`${idPrefix}-driver`}
        label={t("transfers.shipment.driver")}
      >
        <Input
          id={`${idPrefix}-driver`}
          maxLength={100}
          value={values.driverName}
          onChange={set("driverName")}
        />
      </FormField>
      <FormField
        id={`${idPrefix}-phone`}
        label={t("transfers.shipment.phone")}
        error={
          phoneInvalid
            ? t(PHONE_INVALID_KEY)
            : undefined
        }
      >
        <PhoneField
          id={`${idPrefix}-phone`}
          value={values.driverPhone}
          isInvalid={phoneInvalid}
          onChange={(driverPhone) =>
            onChange({
              ...values,
              driverPhone,
            })
          }
        />
      </FormField>
      <FormField
        id={`${idPrefix}-tracking`}
        label={t("transfers.shipment.tracking")}
      >
        <Input
          id={`${idPrefix}-tracking`}
          dir="ltr"
          maxLength={100}
          value={values.trackingRef}
          onChange={set("trackingRef")}
        />
      </FormField>
      <FormField
        id={`${idPrefix}-arrival`}
        label={t("transfers.shipment.arrival")}
      >
        <Input
          id={`${idPrefix}-arrival`}
          type="datetime-local"
          value={values.expectedArrival}
          onChange={set("expectedArrival")}
        />
      </FormField>
      <FormField
        id={`${idPrefix}-notes`}
        label={t("transfers.shipment.notes")}
        className="sm:col-span-2"
      >
        <Textarea
          id={`${idPrefix}-notes`}
          rows={2}
          maxLength={TRANSFER_NOTES_MAX}
          value={values.notes}
          onChange={set("notes")}
        />
      </FormField>
    </div>
  );
}
