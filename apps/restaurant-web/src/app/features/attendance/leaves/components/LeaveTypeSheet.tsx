import type {
  ReactNode,
} from "react";

import {
  Controller,
  type Control,
} from "react-hook-form";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  buildLeaveTypeBody,
  leaveTypeSchema,
  toLeaveTypeForm,
  useSaveLeaveType,
  type LeaveType,
  type LeaveTypeFormValues,
} from "@onsetway/self-service";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

type BoolField = "paid" | "allowExcess" | "countsWeeklyOff" | "conversionTarget" | "active";

function Toggle({
  control,
  name,
  title,
  hint,
}: {
  control: Control<LeaveTypeFormValues>;
  name: BoolField;
  title: ReactNode;
  hint: ReactNode;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <label className="flex items-center justify-between gap-3 rounded-input border border-border px-4 py-3">
          <span>
            <span className="block type-body-sm font-medium text-fg">{title}</span>
            <span className="block type-caption text-fg-secondary">{hint}</span>
          </span>
          <Switch
            checked={field.value}
            onCheckedChange={field.onChange}
            aria-label={String(title)}
          />
        </label>
      )}
    />
  );
}

/*
 * ==========================================
 * ADD / EDIT A LEAVE TYPE
 * ==========================================
 *
 * POST / PATCH /attendance/leave-types
 * (att.leave_type.configure). The code is made
 * by the server and never shown. Only one
 * type is "where short leaves and absences
 * come from" (409 MULTIPLE_CONVERSION_TARGETS_
 * NOT_ALLOWED).
 */
export function LeaveTypeSheet({
  type,
  onOpenChange,
}: {
  type: LeaveType | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const save =
    useSaveLeaveType();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<LeaveTypeFormValues>({
      schema: leaveTypeSchema,
      defaultValues: toLeaveTypeForm(type),
      fieldCodes: {
        MULTIPLE_CONVERSION_TARGETS_NOT_ALLOWED: "conversionTarget",
        LEAVE_TYPE_CODE_DUPLICATE: "name",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={type ? t("types.editTitle", { name: type.name }) : t("types.newTitle")}
      description={t("types.formDescription")}
      submitLabel={type ? t("types.save") : t("types.add")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        const saved =
          await save.mutateAsync({
            id: type?.id ?? null,
            body: buildLeaveTypeBody(v, type),
          });

        toast.success(t(type ? "types.saved" : "types.added", { name: saved.name }));
        onOpenChange(false);
      })}
      size="md"
    >
      <FormField
        id="type-name"
        label={t("types.name")}
        required
        error={fieldErrorText(errors.name, t)}
      >
        <Input
          id="type-name"
          isInvalid={Boolean(errors.name)}
          {...form.register("name")}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-3">
        <FormField
          id="type-days"
          label={t("types.annualDays")}
          required
          error={fieldErrorText(errors.annualDays, t)}
        >
          <Input
            id="type-days"
            inputMode="decimal"
            dir="ltr"
            isInvalid={Boolean(errors.annualDays)}
            {...form.register("annualDays")}
          />
        </FormField>
        <FormField
          id="type-max"
          label={t("types.maxConsecutive")}
          description={t("types.maxConsecutiveHint")}
          error={fieldErrorText(errors.maxConsecutiveDays, t)}
        >
          <Input
            id="type-max"
            inputMode="numeric"
            dir="ltr"
            isInvalid={Boolean(errors.maxConsecutiveDays)}
            {...form.register("maxConsecutiveDays")}
          />
        </FormField>
        <FormField
          id="type-order"
          label={t("types.order")}
          error={fieldErrorText(errors.sortOrder, t)}
        >
          <Input
            id="type-order"
            inputMode="numeric"
            dir="ltr"
            isInvalid={Boolean(errors.sortOrder)}
            {...form.register("sortOrder")}
          />
        </FormField>
      </div>

      <div className="space-y-2">
        <Toggle
          control={form.control}
          name="paid"
          title={t("types.paid")}
          hint={t("types.paidHint")}
        />
        <Toggle
          control={form.control}
          name="allowExcess"
          title={t("types.allowExcess")}
          hint={t("types.allowExcessHint")}
        />
        <Toggle
          control={form.control}
          name="countsWeeklyOff"
          title={t("types.countsWeeklyOff")}
          hint={t("types.countsWeeklyOffHint")}
        />
        <Toggle
          control={form.control}
          name="conversionTarget"
          title={t("types.conversionTarget")}
          hint={t("types.conversionTargetHint")}
        />
        {errors.conversionTarget && (
          <p className="type-caption text-danger">{fieldErrorText(errors.conversionTarget, t)}</p>
        )}
        {type && (
          <Toggle
            control={form.control}
            name="active"
            title={t("types.active")}
            hint={t("types.activeHint")}
          />
        )}
      </div>
    </FormSheet>
  );
}
