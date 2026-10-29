import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  CheckboxList,
  FormField,
  Input,
  SegmentedControl,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  useServerForm,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  PhoneField,
} from "../../../lib/phone-field";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  EmployeePicker,
} from "../../hr/employees/components/EmployeePicker";

import {
  driverFormSchema,
  driverFormValues,
  toDriverBody,
  type DriverFormValues,
} from "../delivery-logic";

import {
  useSaveDriver,
} from "../delivery.queries";

import {
  VEHICLE_TYPES,
  type Driver,
} from "../delivery.types";

/*
 * ==========================================
 * ADD / EDIT A DRIVER (DLV §2)
 * ==========================================
 *
 * Linked to an employee (optional — the name
 * then comes from them) or standalone with a
 * name. International phone, vehicle,
 * licence, how many orders at once, and the
 * branches they work for (a shift opens only
 * at one of these). Mounted per opening.
 */
export function DriverFormSheet({
  driver,
  onOpenChange,
}: {
  driver: Driver | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const {
    branches,
    selectedBranchId,
  } =
    useBranchContext();

  const save =
    useSaveDriver(driver?.id ?? null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<DriverFormValues>({
      schema: driverFormSchema,
      defaultValues: driverFormValues(driver, selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : null),
      fieldCodes: {
        DLV_DRIVER_PHONE_DUPLICATE: "phone",
        INVALID_PHONE: "phone",
        DLV_DRIVER_EMPLOYEE_DUPLICATE: "employeeId",
        EMPLOYEE_NOT_FOUND: "employeeId",
        DLV_DRIVER_NAME_REQUIRED: "name",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const employeeId =
    useWatch({ control: form.control, name: "employeeId" });

  const onSubmit =
    submit(async (values) => {
      const saved = await save.mutateAsync(toDriverBody(values, Boolean(driver)));

      toast.success(driver ? t("drivers.form.updated", { name: saved.name }) : t("drivers.form.created", { name: saved.name }));
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={driver ? t("drivers.form.editTitle", { name: driver.name }) : t("drivers.form.newTitle")}
      description={t("drivers.form.description")}
      submitLabel={driver ? t("common.save") : t("drivers.form.create")}
      submitDisabled={Boolean(driver) && !isDirty}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <Controller
        control={form.control}
        name="employeeId"
        render={({ field }) => (
          <FormField
            id="driver-employee"
            label={t("drivers.fields.employee")}
            description={t("drivers.fields.employeeHint")}
            error={fieldErrorText(errors.employeeId, t)}
          >
            <EmployeePicker
              id="driver-employee"
              value={field.value}
              selectedLabel={driver?.employeeLabel ?? null}
              onChange={(id) => field.onChange(id)}
              isInvalid={Boolean(errors.employeeId)}
            />
          </FormField>
        )}
      />

      <FormField
        id="driver-name"
        label={t("drivers.fields.name")}
        description={employeeId ? t("drivers.fields.nameFromEmployee") : undefined}
        required={!employeeId}
        error={fieldErrorText(errors.name, t)}
      >
        <Input
          id="driver-name"
          autoComplete="off"
          maxLength={150}
          isInvalid={Boolean(errors.name)}
          {...form.register("name")}
        />
      </FormField>

      <Controller
        control={form.control}
        name="phone"
        render={({ field }) => (
          <FormField
            id="driver-phone"
            label={t("drivers.fields.phone")}
            required
            error={fieldErrorText(errors.phone, t)}
          >
            <PhoneField
              id="driver-phone"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isInvalid={Boolean(errors.phone)}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="vehicleType"
        render={({ field }) => (
          <FormField
            id="driver-vehicle"
            label={t("drivers.fields.vehicle")}
          >
            <SegmentedControl
              aria-label={t("drivers.fields.vehicle")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              options={VEHICLE_TYPES.map((type) => ({ value: type, label: t(`drivers.vehicle.${type}`) }))}
            />
          </FormField>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="driver-plate"
          label={t("drivers.fields.plate")}
          error={fieldErrorText(errors.vehiclePlate, t)}
        >
          <Input
            id="driver-plate"
            dir="ltr"
            autoComplete="off"
            maxLength={30}
            isInvalid={Boolean(errors.vehiclePlate)}
            {...form.register("vehiclePlate")}
          />
        </FormField>
        <FormField
          id="driver-max"
          label={t("drivers.fields.maxOrders")}
          description={t("drivers.fields.maxOrdersHint")}
          error={fieldErrorText(errors.maxConcurrentOrders, t)}
        >
          <Input
            id="driver-max"
            dir="ltr"
            inputMode="numeric"
            className="w-24"
            isInvalid={Boolean(errors.maxConcurrentOrders)}
            {...form.register("maxConcurrentOrders")}
          />
        </FormField>
        <FormField
          id="driver-license"
          label={t("drivers.fields.license")}
          error={fieldErrorText(errors.licenseNo, t)}
        >
          <Input
            id="driver-license"
            dir="ltr"
            autoComplete="off"
            maxLength={50}
            isInvalid={Boolean(errors.licenseNo)}
            {...form.register("licenseNo")}
          />
        </FormField>
        <FormField
          id="driver-license-expiry"
          label={t("drivers.fields.licenseExpiry")}
        >
          <Input
            id="driver-license-expiry"
            type="date"
            {...form.register("licenseExpiry")}
          />
        </FormField>
      </div>

      <Controller
        control={form.control}
        name="branchIds"
        render={({ field }) => (
          <FormField
            id="driver-branches"
            label={t("drivers.fields.branches")}
            description={t("drivers.fields.branchesHint")}
            required
            error={errors.branchIds?.message ? t(errors.branchIds.message) : undefined}
          >
            <CheckboxList
              aria-label={t("drivers.fields.branches")}
              value={field.value}
              onValueChange={field.onChange}
              isInvalid={Boolean(errors.branchIds)}
              options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
            />
          </FormField>
        )}
      />

      <FormField
        id="driver-notes"
        label={t("drivers.fields.notes")}
        error={fieldErrorText(errors.notes, t)}
      >
        <Input
          id="driver-notes"
          autoComplete="off"
          maxLength={500}
          isInvalid={Boolean(errors.notes)}
          {...form.register("notes")}
        />
      </FormField>
    </FormSheet>
  );
}
