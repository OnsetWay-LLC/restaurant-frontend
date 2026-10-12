import type {
  ReactElement,
} from "react";

import {
  Info,
} from "lucide-react";

import {
  Controller,
} from "react-hook-form";

import {
  fieldErrorText,
  FormSheet,
  todayDay,
  useServerForm,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  type FormControlProps,
  Input,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  advanceRequestSchema,
  toAdvanceRequest,
  type AdvanceRequestFormValues,
} from "../advance-logic";

import {
  useCreateAdvance,
} from "../advances.queries";

import {
  formatAdvanceAmount,
  useAdvanceLocale,
} from "./advance-ui";

export interface AdvanceEmployeeFieldProps {
  value: string;
  onChange: (employeeId: string) => void;
  invalid: boolean;
}

/*
 * ==========================================
 * ASK FOR AN ADVANCE
 * ==========================================
 *
 * POST /employee-advances/requests
 * (hr.advance.create). Amount, reason and an
 * optional "needed by" date. It goes to the
 * branch manager, then HR.
 *
 * employeeField (manager / HR screens): on
 * behalf of an employee (employee_id; else
 * 403 NOT_ALLOWED_FOR_OTHERS). One open
 * request per employee (409
 * ADVANCE_ALREADY_OPEN).
 */
export function RequestAdvanceSheet({
  onOpenChange,
  employeeField,
  presetEmployeeId,
}: {
  onOpenChange: (open: boolean) => void;
  employeeField?: (props: AdvanceEmployeeFieldProps) => ReactElement<FormControlProps>;
  presetEmployeeId?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    useAdvanceLocale();

  const behalf =
    Boolean(employeeField || presetEmployeeId);

  const today =
    todayDay();

  const create =
    useCreateAdvance();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<AdvanceRequestFormValues>({
      schema: advanceRequestSchema(behalf, today),
      defaultValues: {
        employeeId: presetEmployeeId ?? "",
        amount: "",
        reason: "",
        neededBy: "",
      },
      fieldCodes: {
        EMPLOYEE_NOT_FOUND: "employeeId",
        EMPLOYEE_TERMINATED: "employeeId",
        NOT_ALLOWED_FOR_OTHERS: "employeeId",
        /*
         * On behalf: under the employee. For
         * myself: the alert on top says it.
         */
        ...(behalf ? { ADVANCE_ALREADY_OPEN: "employeeId" as const } : {}),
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
      title={t(behalf ? "request.behalfTitle" : "request.title")}
      description={t("request.description")}
      submitLabel={t("request.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        const created =
          await create.mutateAsync(toAdvanceRequest(v));

        toast.success(
          t("request.sent", {
            number: created.number,
            amount: formatAdvanceAmount(created.amount, locale),
          }),
        );
        onOpenChange(false);
      })}
      size="sm"
    >
      {employeeField && (
        <Controller
          control={form.control}
          name="employeeId"
          render={({ field }) => (
            <FormField
              id="advance-employee"
              label={t("request.employee")}
              required
              error={fieldErrorText(errors.employeeId, t)}
            >
              {employeeField({
                value: field.value,
                onChange: field.onChange,
                invalid: Boolean(errors.employeeId),
              })}
            </FormField>
          )}
        />
      )}

      <FormField
        id="advance-amount"
        label={t("request.amount")}
        required
        error={fieldErrorText(errors.amount, t)}
      >
        <Input
          id="advance-amount"
          inputMode="decimal"
          dir="ltr"
          autoFocus={!employeeField}
          isInvalid={Boolean(errors.amount)}
          {...form.register("amount")}
        />
      </FormField>

      <FormField
        id="advance-reason"
        label={t("request.reason")}
        required
        error={fieldErrorText(errors.reason, t)}
      >
        <Textarea
          id="advance-reason"
          rows={3}
          maxLength={500}
          placeholder={t("request.reasonPlaceholder")}
          isInvalid={Boolean(errors.reason)}
          {...form.register("reason")}
        />
      </FormField>

      <FormField
        id="advance-needed-by"
        label={t("request.neededBy")}
        description={t("request.neededByHint")}
        error={fieldErrorText(errors.neededBy, t)}
      >
        <Input
          id="advance-needed-by"
          type="date"
          min={today}
          isInvalid={Boolean(errors.neededBy)}
          {...form.register("neededBy")}
        />
      </FormField>

      <p className="flex items-start gap-1.5 type-caption text-fg-muted">
        <Info
          aria-hidden="true"
          className="mt-0.5 size-3.5 shrink-0"
        />
        {t("request.path")}
      </p>
    </FormSheet>
  );
}
