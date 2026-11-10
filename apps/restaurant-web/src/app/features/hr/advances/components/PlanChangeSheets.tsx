import {
  useState,
  type ReactNode,
} from "react";

import {
  CalendarRange,
  Coins,
  Percent,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  Select,
  SelectableCardGroup,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatAdvanceAmount,
  monthText,
  planPreview,
  type Advance,
  type Installment,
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
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  deferPreview,
  deferSchema,
  MAX_DEFER_MONTHS,
  rescheduleSchema,
  toDeferRequest,
  toRescheduleForm,
  toRescheduleRequest,
  type DeferFormValues,
  type RescheduleFormValues,
} from "../advance-admin-logic";

import {
  useDeferInstallment,
  useRescheduleAdvance,
} from "../advance-admin.queries";

import {
  RESCHEDULE_PLAN_TYPES,
  type ReschedulePlanType,
} from "../advance-admin.types";

const PLAN_ICON: Record<ReschedulePlanType, ReactNode> = {
  installments: <CalendarRange className="size-4" />,
  single_payment: <Coins className="size-4" />,
  percent_salary: <Percent className="size-4" />,
};

function MovesList({
  rows,
}: {
  rows: { key: string | number; label: ReactNode; value: ReactNode }[];
}) {
  return (
    <ul className="max-h-60 divide-y divide-table-divider overflow-y-auto rounded-2xl border border-border">
      {rows.map((row) => (
        <li
          key={row.key}
          className="flex items-center justify-between gap-3 px-3.5 py-2 type-body-sm"
        >
          <span className="text-fg-secondary">{row.label}</span>
          <span className="font-semibold tabular-nums text-fg">{row.value}</span>
        </li>
      ))}
    </ul>
  );
}

/*
 * ==========================================
 * CHANGE THE REPAYMENT PLAN (W3 §4)
 * ==========================================
 *
 * POST …/:id/actions/reschedule
 * (hr.advance.repayment_plan.amend): a new
 * plan for what's left only — installments
 * already (partly) deducted stay as they are.
 * Takes effect at once; the reason goes into
 * the plan history.
 */
export function RescheduleSheet({
  advance,
  onOpenChange,
}: {
  advance: Advance;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const today =
    todayDay();

  const reschedule =
    useRescheduleAdvance();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<RescheduleFormValues>({
      schema: rescheduleSchema(today),
      defaultValues: toRescheduleForm(advance, today),
      fieldCodes: {
        INVALID_FIRST_DUE_MONTH: "firstMonth",
        PERCENT_EXCEEDS_POLICY: "percent",
        INSTALLMENTS_EXCEED_POLICY: "count",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({
      control: form.control,
    });

  const preview =
    planPreview(advance.remaining, {
      planType: values.planType ?? "",
      count: values.count ?? "",
      firstMonth: values.firstMonth ?? "",
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("reschedule.title", { number: advance.number })}
      description={t("reschedule.description", {
        name: advance.employeeName,
        left: formatAdvanceAmount(advance.remaining, locale),
      })}
      submitLabel={t("reschedule.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        await reschedule.mutateAsync({ id: advance.id, body: toRescheduleRequest(v) });
        toast.success(t("reschedule.done", { number: advance.number }));
        onOpenChange(false);
      })}
      size="md"
    >
      <Controller
        control={form.control}
        name="planType"
        render={({ field }) => (
          <FormField
            id="reschedule-plan"
            label={t("hr.plan")}
            required
          >
            <SelectableCardGroup
              aria-label={t("hr.plan")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(next) => {
                field.onChange(next);
                form.clearErrors(["count", "percent", "firstMonth"]);
              }}
              options={RESCHEDULE_PLAN_TYPES.map((plan) => ({
                value: plan,
                title: (
                  <span className="inline-flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="inline-flex size-7 items-center justify-center rounded-lg bg-brand-soft text-brand-primary"
                    >
                      {PLAN_ICON[plan]}
                    </span>
                    {t(`plan.${plan}`)}
                  </span>
                ),
                description: t(`plan.${plan}Hint`),
              }))}
            />
          </FormField>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {values.planType === "installments" && (
          <FormField
            id="reschedule-count"
            label={t("hr.count")}
            description={t("hr.countHint")}
            required
            error={fieldErrorText(errors.count, t)}
          >
            <Input
              id="reschedule-count"
              inputMode="numeric"
              dir="ltr"
              isInvalid={Boolean(errors.count)}
              {...form.register("count")}
            />
          </FormField>
        )}
        {values.planType === "percent_salary" && (
          <FormField
            id="reschedule-percent"
            label={t("hr.percent")}
            description={t("hr.percentHint")}
            required
            error={fieldErrorText(errors.percent, t)}
          >
            <Input
              id="reschedule-percent"
              inputMode="decimal"
              dir="ltr"
              isInvalid={Boolean(errors.percent)}
              {...form.register("percent")}
            />
          </FormField>
        )}
        <FormField
          id="reschedule-first-month"
          label={t(values.planType === "single_payment" ? "hr.paymentMonth" : "hr.firstMonth")}
          required
          error={fieldErrorText(errors.firstMonth, t)}
        >
          <Input
            id="reschedule-first-month"
            type="month"
            min={today.slice(0, 7)}
            isInvalid={Boolean(errors.firstMonth)}
            {...form.register("firstMonth")}
          />
        </FormField>
      </div>

      {values.planType === "percent_salary" ? (
        <p className="rounded-2xl bg-surface-muted px-4 py-3 type-body-sm text-fg-secondary">
          {t("hr.percentNote")}
        </p>
      ) : (
        preview.length > 0 && (
          <section className="space-y-2">
            <h3 className="type-label text-fg">{t("reschedule.preview")}</h3>
            <MovesList
              rows={preview.map((line) => ({
                key: line.number,
                label: (
                  <>
                    <span className="me-2 tabular-nums text-fg-muted">{line.number}.</span>
                    {monthText(line.month, locale)}
                  </>
                ),
                value: formatAdvanceAmount(line.amount, locale),
              }))}
            />
            <p className="type-caption text-fg-muted">{t("reschedule.previewNote")}</p>
          </section>
        )
      )}

      <FormField
        id="reschedule-reason"
        label={t("reschedule.reason")}
        required
        error={fieldErrorText(errors.reason, t)}
      >
        <Textarea
          id="reschedule-reason"
          rows={2}
          maxLength={500}
          isInvalid={Boolean(errors.reason)}
          {...form.register("reason")}
        />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * DEFER ONE INSTALLMENT (W3 §4)
 * ==========================================
 *
 * POST …/:id/lines/:lineId/actions/defer
 * (hr.advance.installment.defer): 1–6 months;
 * this installment and every one after it move
 * together. Past the policy's limit (422
 * DEFERRAL_LIMIT_REACHED) the sheet suggests
 * changing the whole plan instead.
 */
export function DeferSheet({
  advance,
  line,
  onOpenChange,
  onReschedule,
}: {
  advance: Advance;
  line: Installment;
  onOpenChange: (open: boolean) => void;
  /*
   * Given when you may change the plan.
   */
  onReschedule?: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const defer =
    useDeferInstallment();

  const [
    limitReached,
    setLimitReached,
  ] =
    useState(false);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<DeferFormValues>({
      schema: deferSchema,
      defaultValues: {
        months: "1",
        reason: "",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const months =
    Number(useWatch({ control: form.control, name: "months" }));

  const moves =
    deferPreview(advance.lines, line.id, months);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("defer.title", { number: line.number })}
      description={t("defer.description", {
        month: monthText(line.month, locale),
        amount: formatAdvanceAmount(line.expected, locale),
        name: advance.employeeName,
      })}
      submitLabel={t("defer.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        try {
          await defer.mutateAsync({ id: advance.id, lineId: line.id, body: toDeferRequest(v) });
        } catch (error) {
          if (toApiError(error).code === "DEFERRAL_LIMIT_REACHED") setLimitReached(true);

          throw error;
        }

        toast.success(t("defer.done", { count: Number(v.months) }));
        onOpenChange(false);
      })}
      size="sm"
    >
      {limitReached && onReschedule && (
        <InfoBanner
          tone="warning"
          icon={<CalendarRange />}
          title={t("defer.limitTitle")}
          description={t("defer.limitHint")}
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={onReschedule}
            >
              {t("reschedule.open")}
            </Button>
          }
        />
      )}

      <Controller
        control={form.control}
        name="months"
        render={({ field }) => (
          <FormField
            id="defer-months"
            label={t("defer.months")}
            required
            error={fieldErrorText(errors.months, t)}
          >
            <Select
              aria-label={t("defer.months")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(next) => field.onChange(next ?? "1")}
              options={Array.from({ length: MAX_DEFER_MONTHS }, (_, index) => ({
                value: String(index + 1),
                label: t("defer.monthsOption", { count: index + 1 }),
              }))}
            />
          </FormField>
        )}
      />

      {moves.length > 0 && (
        <section className="space-y-2">
          <h3 className="type-label text-fg">{t("defer.preview")}</h3>
          <MovesList
            rows={moves.map((move) => ({
              key: move.number,
              label: (
                <>
                  <span className="me-2 tabular-nums text-fg-muted">{move.number}.</span>
                  {monthText(move.from, locale)}
                </>
              ),
              value: monthText(move.to, locale),
            }))}
          />
        </section>
      )}

      <FormField
        id="defer-reason"
        label={t("defer.reason")}
        required
        error={fieldErrorText(errors.reason, t)}
      >
        <Textarea
          id="defer-reason"
          rows={2}
          maxLength={500}
          isInvalid={Boolean(errors.reason)}
          {...form.register("reason")}
        />
      </FormField>
    </FormSheet>
  );
}
