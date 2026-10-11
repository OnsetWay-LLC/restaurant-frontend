import type {
  ReactElement,
} from "react";

import {
  HandCoins,
  Info,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  fieldErrorText,
  FormSheet,
  todayDay,
  useServerForm,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  type FormControlProps,
  InfoBanner,
  Input,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatDays,
  leaveRequestSchema,
  toLeaveRequest,
  type LeaveRequestFormValues,
} from "../leave-logic";

import {
  useBalances,
  useCreateLeaveRequest,
  useLeaveTypes,
  useMyBalances,
} from "../leaves.queries";

export interface EmployeeFieldProps {
  value: string;
  onChange: (employeeId: string) => void;
  invalid: boolean;
}

/*
 * ==========================================
 * ASK FOR A LEAVE
 * ==========================================
 *
 * POST /attendance/leave-requests
 * (att.leave_request.create; on behalf of an
 * employee: att.leave_request.hr_approve).
 *
 * - Type (active ones), from / to, reason
 * - The balance of the chosen type as you
 *   fill in, and what happens above it (salary
 *   deduction, or not allowed for this type)
 * - The server counts the working days; the
 *   toast says how many, and how many go to
 *   the salary.
 *
 * employeeField (manager screens): asking on
 * behalf of someone — their balance shows.
 */
export function LeaveRequestSheet({
  onOpenChange,
  employeeField,
  presetEmployeeId,
}: {
  onOpenChange: (open: boolean) => void;
  employeeField?: (props: EmployeeFieldProps) => ReactElement<FormControlProps>;
  presetEmployeeId?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const behalf =
    Boolean(employeeField || presetEmployeeId);

  const today =
    todayDay();

  const types =
    useLeaveTypes(false);

  const create =
    useCreateLeaveRequest();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<LeaveRequestFormValues>({
      schema: leaveRequestSchema(behalf),
      defaultValues: {
        employeeId: presetEmployeeId ?? "",
        typeId: "",
        startDate: today,
        endDate: today,
        reason: "",
      },
      fieldCodes: {
        EMPLOYEE_TERMINATED: "employeeId",
        LEAVE_TYPE_INACTIVE: "typeId",
        LEAVE_TYPE_NOT_FOUND: "typeId",
        EXCESS_NOT_ALLOWED: "typeId",
        INVALID_DATE_RANGE: "endDate",
        LEAVE_CROSSES_YEAR: "endDate",
        EXCEEDS_MAX_CONSECUTIVE_DAYS: "endDate",
        NO_WORKING_DAYS: "startDate",
        LEAVE_DATE_OVERLAP: "startDate",
        PERIOD_LOCKED: "startDate",
      },
    });

  const values =
    useWatch({
      control: form.control,
    }) as LeaveRequestFormValues;

  const year =
    Number((values.startDate || today).slice(0, 4));

  const mine =
    useMyBalances(year, !behalf);

  const theirs =
    useBalances(values.employeeId, year, behalf);

  const balances =
    (behalf ? theirs.data : mine.data) ?? [];

  const type =
    types.data?.find((entry) => entry.id === values.typeId);

  const balance =
    balances.find((entry) => entry.typeId === values.typeId);

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onSubmit =
    submit(
      async (v) => {
        const created =
          await create.mutateAsync(
            toLeaveRequest(v),
          );

        toast.success(
          created.excess > 0
            ? t("form.sentExcess", {
                count: created.days,
                days: formatDays(created.days, locale),
                excess: formatDays(created.excess, locale),
              })
            : t("form.sent", {
                count: created.days,
                days: formatDays(created.days, locale),
              }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t(behalf ? "form.behalfTitle" : "form.leaveTitle")}
      description={t("form.leaveDescription")}
      submitLabel={t("form.send")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      {employeeField && (
        <FormField
          id="leave-employee"
          label={t("form.employee")}
          required
          error={fieldErrorText(errors.employeeId, t)}
        >
          {employeeField({
            value: values.employeeId,
            onChange: (id) =>
              form.setValue("employeeId", id, {
                shouldDirty: true,
                shouldValidate: true,
              }),
            invalid: Boolean(errors.employeeId),
          })}
        </FormField>
      )}

      <Controller
        control={form.control}
        name="typeId"
        render={({ field }) => (
          <FormField
            id="leave-type"
            label={t("form.type")}
            required
            error={fieldErrorText(errors.typeId, t)}
          >
            <Select
              aria-label={t("form.type")}
              dir={i18n.dir()}
              value={field.value || undefined}
              placeholder={t("form.typePlaceholder")}
              onValueChange={(next) => field.onChange(next ?? "")}
              options={(types.data ?? [])
                .filter((entry) => entry.active)
                .map((entry) => ({
                  value: entry.id,
                  label: entry.name,
                }))}
            />
          </FormField>
        )}
      />

      {type && (
        <InfoBanner
          tone={type.paid ? "neutral" : "warning"}
          icon={type.paid ? <Info /> : <HandCoins />}
          title={
            !type.paid
              ? t("form.unpaidNote")
              : balance
                ? t("form.available", {
                    days: formatDays(balance.available, locale),
                    total: formatDays(balance.allocated, locale),
                  })
                : t("form.noBalance")
          }
          description={
            type.paid
              ? [
                  type.allowExcess ? t("form.excessAllowed") : t("form.excessNotAllowed"),
                  type.maxConsecutiveDays ? t("form.maxConsecutive", { count: type.maxConsecutiveDays }) : null,
                ]
                  .filter(Boolean)
                  .join(" ")
              : undefined
          }
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="leave-start"
          label={t("form.from")}
          required
          error={fieldErrorText(errors.startDate, t)}
        >
          <Input
            id="leave-start"
            type="date"
            isInvalid={Boolean(errors.startDate)}
            {...form.register("startDate", {
              onChange: (event: { target: { value: string } }) => {
                if (values.endDate < event.target.value) {
                  form.setValue("endDate", event.target.value);
                }
              },
            })}
          />
        </FormField>
        <FormField
          id="leave-end"
          label={t("form.to")}
          required
          error={fieldErrorText(errors.endDate, t)}
        >
          <Input
            id="leave-end"
            type="date"
            min={values.startDate}
            isInvalid={Boolean(errors.endDate)}
            {...form.register("endDate")}
          />
        </FormField>
      </div>

      <FormField
        id="leave-reason"
        label={t("form.reason")}
        error={fieldErrorText(errors.reason, t)}
      >
        <Textarea
          id="leave-reason"
          rows={3}
          maxLength={500}
          placeholder={t("form.reasonPlaceholder")}
          {...form.register("reason")}
        />
      </FormField>

      <InfoBanner
        tone="neutral"
        title={t("form.flow")}
      />
    </FormSheet>
  );
}
