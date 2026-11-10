import {
  useEffect,
  useState,
  type ReactElement,
} from "react";

import {
  Info,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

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
  eligibilityFromError,
  overrideReasonProblem,
  toAdvanceRequest,
  type AdvanceRequestFormValues,
} from "../advance-logic";

import {
  ADV,
} from "../advance-permissions";

import {
  useCreateAdvance,
  useEligibilityCheck,
} from "../advances.queries";

import type {
  EligibilityReason,
} from "../advances.types";

import {
  EligibilityNotice,
  formatAdvanceAmount,
  useAdvanceLocale,
} from "./advance-ui";

const MONEY = /^\d+(\.\d{1,4})?$/;

/*
 * The amount (and employee) the policy is
 * checked for, once typing pauses.
 */
function useDebounced<T>(value: T, delay = 500): T {
  const [
    current,
    setCurrent,
  ] =
    useState(value);

  useEffect(() => {
    const timer =
      setTimeout(() => setCurrent(value), delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return current;
}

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
 *
 * W3 §1: the advance policy is checked as the
 * amount is typed (POST …/eligibility-check).
 * A "block" policy answers 422
 * ADVANCE_NOT_ELIGIBLE: whoever has
 * hr.advance.override_eligibility may send it
 * again with a reason (override_reason, 10–500
 * characters); a "warn" policy lets it through
 * for the approver to see.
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

  const canOverride =
    useCan(ADV.overrideEligibility);

  const [
    blocked,
    setBlocked,
  ] =
    useState<{ amount: string; employeeId: string; reasons: EligibilityReason[]; maxAllowed: number | null } | null>(null);

  const [
    overrideReason,
    setOverrideReason,
  ] =
    useState("");

  const [
    overrideError,
    setOverrideError,
  ] =
    useState<string | null>(null);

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

  const watched =
    useWatch({
      control: form.control,
    });

  const amountText =
    (watched.amount ?? "").trim();

  const employeeId =
    watched.employeeId ?? "";

  const checkFor =
    useDebounced({ amount: amountText, employeeId });

  const checkReady =
    MONEY.test(checkFor.amount) && Number(checkFor.amount) > 0 && (!behalf || Boolean(checkFor.employeeId));

  const check =
    useEligibilityCheck(
      { employeeId: behalf ? checkFor.employeeId : undefined, amount: Number(checkFor.amount) },
      checkReady,
    );

  /*
   * The server's refusal counts only for the
   * amount and employee it was given for.
   */
  const activeBlock =
    blocked && blocked.amount === amountText && blocked.employeeId === employeeId ? blocked : null;

  const warning =
    activeBlock ?? (checkReady && check.data && check.data.checked && !check.data.eligible ? { reasons: check.data.reasons, maxAllowed: check.data.maxAllowed } : null);

  const blocking =
    Boolean(activeBlock) || check.data?.enforcement === "block";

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
        const body =
          toAdvanceRequest(v);

        if (activeBlock) {
          const problem =
            canOverride ? overrideReasonProblem(overrideReason) : null;

          if (problem) {
            setOverrideError(problem);

            return;
          }

          if (canOverride) body.override_reason = overrideReason.trim();
        }

        let created;

        try {
          created =
            await create.mutateAsync(body);
        } catch (error) {
          const apiError =
            toApiError(error);

          if (apiError.code === "ADVANCE_NOT_ELIGIBLE") {
            setBlocked({ amount: v.amount.trim(), employeeId: v.employeeId, ...eligibilityFromError(apiError.data) });
          }

          throw error;
        }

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

      {warning && warning.reasons.length > 0 && (
        <EligibilityNotice
          tone={blocking ? "danger" : "warning"}
          title={t(blocking ? "eligibility.blockedTitle" : "eligibility.warnTitle")}
          hint={t(blocking ? (canOverride ? "eligibility.blockedOverrideHint" : "eligibility.blockedHint") : "eligibility.warnHint")}
          reasons={warning.reasons}
          maxAllowed={warning.maxAllowed}
        />
      )}

      {activeBlock && canOverride && (
        <FormField
          id="advance-override"
          label={t("eligibility.overrideReason")}
          description={t("eligibility.overrideReasonHint")}
          required
          error={overrideError ? t(overrideError) : undefined}
        >
          <Textarea
            id="advance-override"
            rows={2}
            maxLength={500}
            value={overrideReason}
            isInvalid={Boolean(overrideError)}
            onChange={(event) => {
              setOverrideReason(event.target.value);
              setOverrideError(null);
            }}
          />
        </FormField>
      )}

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
