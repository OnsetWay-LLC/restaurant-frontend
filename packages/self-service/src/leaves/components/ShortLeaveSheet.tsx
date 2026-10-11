import type {
  ReactElement,
} from "react";

import {
  Clock3,
} from "lucide-react";

import {
  useWatch,
} from "react-hook-form";

import {
  useCan,
} from "@onsetway/access-control";

import {
  fieldErrorText,
  formatMinutes,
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
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  ATT,
} from "../../attendance/attendance-permissions";

import {
  minutesBetween,
  shortLeaveSchema,
  toShortLeaveRequest,
  type ShortLeaveFormValues,
} from "../leave-logic";

import {
  useCreateShortLeave,
} from "../leaves.queries";

import type {
  EmployeeFieldProps,
} from "./LeaveRequestSheet";

/*
 * ==========================================
 * ASK FOR A SHORT LEAVE (hours)
 * ==========================================
 *
 * POST /attendance/short-leave-requests
 * (att.short_leave.create). Same approvals as
 * a leave; at month end the hours turn into
 * days off the annual balance.
 *
 * A past day needs att.short_leave.retroactive
 * (else the date can't go before today).
 */
export function ShortLeaveSheet({
  onOpenChange,
  employeeField,
}: {
  onOpenChange: (open: boolean) => void;
  employeeField?: (props: EmployeeFieldProps) => ReactElement<FormControlProps>;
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

  const today =
    todayDay();

  const retroactive =
    useCan(ATT.shortLeaveRetroactive);

  const create =
    useCreateShortLeave();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ShortLeaveFormValues>({
      schema: shortLeaveSchema(today, retroactive, Boolean(employeeField)),
      defaultValues: {
        employeeId: "",
        date: today,
        startTime: "",
        endTime: "",
        reason: "",
      },
      fieldCodes: {
        EMPLOYEE_TERMINATED: "employeeId",
        PAST_DATE_NOT_ALLOWED: "date",
        PERIOD_LOCKED: "date",
        INVALID_TIME_RANGE: "endTime",
        EXCEEDS_SHIFT_DURATION: "endTime",
        SHORT_LEAVE_OVERLAP: "startTime",
      },
    });

  const values =
    useWatch({
      control: form.control,
    }) as ShortLeaveFormValues;

  const minutes =
    minutesBetween(values.startTime, values.endTime);

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onSubmit =
    submit(
      async (v) => {
        await create.mutateAsync(
          toShortLeaveRequest(v),
        );

        toast.success(
          t("form.shortSent", {
            duration: formatMinutes(minutesBetween(v.startTime, v.endTime), locale),
          }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t(employeeField ? "form.shortBehalfTitle" : "form.shortTitle")}
      description={t("form.shortDescription")}
      submitLabel={t("form.send")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      {employeeField && (
        <FormField
          id="short-employee"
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

      <FormField
        id="short-date"
        label={t("form.day")}
        required
        description={retroactive ? undefined : t("form.dayHint")}
        error={fieldErrorText(errors.date, t)}
      >
        <Input
          id="short-date"
          type="date"
          min={retroactive ? undefined : today}
          isInvalid={Boolean(errors.date)}
          {...form.register("date")}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="short-start"
          label={t("form.fromTime")}
          required
          error={fieldErrorText(errors.startTime, t)}
        >
          <Input
            id="short-start"
            type="time"
            dir="ltr"
            isInvalid={Boolean(errors.startTime)}
            {...form.register("startTime")}
          />
        </FormField>
        <FormField
          id="short-end"
          label={t("form.toTime")}
          required
          error={fieldErrorText(errors.endTime, t)}
        >
          <Input
            id="short-end"
            type="time"
            dir="ltr"
            isInvalid={Boolean(errors.endTime)}
            {...form.register("endTime")}
          />
        </FormField>
      </div>

      {minutes > 0 && (
        <InfoBanner
          tone="neutral"
          icon={<Clock3 />}
          title={t("form.duration", {
            duration: formatMinutes(minutes, locale),
          })}
          description={t("form.shortNote")}
        />
      )}

      <FormField
        id="short-reason"
        label={t("form.reason")}
        error={fieldErrorText(errors.reason, t)}
      >
        <Textarea
          id="short-reason"
          rows={3}
          maxLength={500}
          placeholder={t("form.reasonPlaceholder")}
          {...form.register("reason")}
        />
      </FormField>
    </FormSheet>
  );
}
