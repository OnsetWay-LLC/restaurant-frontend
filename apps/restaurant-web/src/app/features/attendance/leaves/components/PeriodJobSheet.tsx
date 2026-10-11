import type {
  ReactNode,
} from "react";

import {
  Controller,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  Select,
} from "@onsetway/ui";

import {
  periodSchema,
  previousPeriod,
  type PeriodFormValues,
} from "@onsetway/self-service";

import {
  todayDay,
} from "../../../../lib/calendar-day";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  useOneBranch,
} from "../../components/use-attendance-helpers";

/*
 * ==========================================
 * MONTH-END JOB (branch + month)
 * ==========================================
 *
 * Shared by "Turn short leaves into days"
 * and "Evaluate lateness": pick the branch
 * and the month (last month by default; not
 * a future one), run, then the caller shows
 * the result.
 */
export function PeriodJobSheet({
  title,
  description,
  note,
  submitLabel,
  onRun,
  onOpenChange,
}: {
  title: string;
  description: string;
  note?: ReactNode;
  submitLabel: string;
  onRun: (values: { branch_id: string; period: string }) => Promise<void>;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const today =
    todayDay();

  const {
    branches,
  } =
    useBranchContext();

  const branch =
    useOneBranch(null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<PeriodFormValues>({
      schema: periodSchema(today),
      defaultValues: {
        branchId: branch,
        period: previousPeriod(today),
      },
      fieldCodes: {
        PERIOD_NOT_ENDED: "period",
        PERIOD_ALREADY_PROCESSED: "period",
        PERIOD_IN_FUTURE: "period",
        PERIOD_LOCKED: "period",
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
      title={title}
      description={description}
      submitLabel={submitLabel}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        await onRun({ branch_id: v.branchId, period: v.period });
      })}
      size="sm"
    >
      <Controller
        control={form.control}
        name="branchId"
        render={({ field }) => (
          <FormField
            id="job-branch"
            label={t("job.branch")}
            required
            error={fieldErrorText(errors.branchId, t)}
          >
            <Select
              aria-label={t("job.branch")}
              dir={i18n.dir()}
              value={field.value || undefined}
              onValueChange={(next) => field.onChange(next ?? "")}
              options={branches.map((entry) => ({
                value: entry.id,
                label: entry.name,
              }))}
            />
          </FormField>
        )}
      />
      <FormField
        id="job-period"
        label={t("job.period")}
        required
        error={fieldErrorText(errors.period, t)}
      >
        <Input
          id="job-period"
          type="month"
          max={today.slice(0, 7)}
          isInvalid={Boolean(errors.period)}
          {...form.register("period")}
        />
      </FormField>
      {note && (
        <InfoBanner
          tone="neutral"
          title={note}
        />
      )}
    </FormSheet>
  );
}
