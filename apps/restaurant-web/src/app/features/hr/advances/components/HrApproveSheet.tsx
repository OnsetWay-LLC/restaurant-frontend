import type {
  ReactNode,
} from "react";

import {
  Banknote,
  CalendarRange,
  Coins,
  Percent,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  SelectableCardGroup,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatAdvanceAmount,
  hrApproveSchema,
  monthText,
  planPreview,
  PLAN_TYPES,
  toHrApproveRequest,
  useDecideAdvance,
  type Advance,
  type HrApproveFormValues,
  type PlanType,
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
  AdvanceEligibilityNotice,
} from "./AdvanceEligibilityNotice";

const PLAN_ICON: Record<PlanType, ReactNode> = {
  installments: <CalendarRange className="size-4" />,
  single_payment: <Coins className="size-4" />,
  percent_salary: <Percent className="size-4" />,
  manual_cash: <Banknote className="size-4" />,
};

/*
 * ==========================================
 * HR APPROVAL + REPAYMENT PLAN
 * ==========================================
 *
 * POST …/:id/actions/hr-approve
 * (hr.advance.hr_approve):
 *
 * - Monthly installments: how many (1–60) and
 *   the first month
 * - One payment: which month
 * - Share of the salary (W3 §2): a percent
 *   (0.01–100) of each month's salary from the
 *   first month, until the balance is paid —
 *   the schedule is an estimate on the basic
 *   salary, worked out by the server
 * - Cash only: no installments, repaid at the
 *   till
 *
 * The schedule is shown as you choose (the
 * rounding left-over on the last installment,
 * as the server does). The first month can't
 * be in the past. A request outside the
 * advance policy shows why first (W3 §1).
 */
export function HrApproveSheet({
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

  const decide =
    useDecideAdvance();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<HrApproveFormValues>({
      schema: hrApproveSchema(today),
      defaultValues: {
        planType: "installments",
        count: "3",
        percent: "",
        firstMonth: today.slice(0, 7),
        note: "",
      },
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
    planPreview(advance.amount, {
      planType: values.planType ?? "",
      count: values.count ?? "",
      firstMonth: values.firstMonth ?? "",
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("hr.title", { number: advance.number })}
      description={t("hr.description", {
        name: advance.employeeName,
        amount: formatAdvanceAmount(advance.amount, locale),
      })}
      submitLabel={t("hr.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        await decide.mutateAsync({ id: advance.id, action: "hr", body: toHrApproveRequest(v) });
        toast.success(t("hr.done", { number: advance.number }));
        onOpenChange(false);
      })}
      size="md"
    >
      <AdvanceEligibilityNotice advance={advance} />

      <Controller
        control={form.control}
        name="planType"
        render={({ field }) => (
          <FormField
            id="advance-plan"
            label={t("hr.plan")}
            required
            error={fieldErrorText(errors.planType, t)}
          >
            <SelectableCardGroup
              aria-label={t("hr.plan")}
              dir={i18n.dir()}
              value={field.value || undefined}
              onValueChange={(next) => {
                field.onChange(next);
                form.clearErrors(["count", "percent", "firstMonth"]);
              }}
              isInvalid={Boolean(errors.planType)}
              options={PLAN_TYPES.map((plan) => ({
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

      {values.planType !== "manual_cash" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {values.planType === "installments" && (
            <FormField
              id="advance-count"
              label={t("hr.count")}
              description={t("hr.countHint")}
              required
              error={fieldErrorText(errors.count, t)}
            >
              <Input
                id="advance-count"
                inputMode="numeric"
                dir="ltr"
                isInvalid={Boolean(errors.count)}
                {...form.register("count")}
              />
            </FormField>
          )}
          {values.planType === "percent_salary" && (
            <FormField
              id="advance-percent"
              label={t("hr.percent")}
              description={t("hr.percentHint")}
              required
              error={fieldErrorText(errors.percent, t)}
            >
              <Input
                id="advance-percent"
                inputMode="decimal"
                dir="ltr"
                isInvalid={Boolean(errors.percent)}
                {...form.register("percent")}
              />
            </FormField>
          )}
          <FormField
            id="advance-first-month"
            label={t(values.planType === "single_payment" ? "hr.paymentMonth" : "hr.firstMonth")}
            required
            error={fieldErrorText(errors.firstMonth, t)}
          >
            <Input
              id="advance-first-month"
              type="month"
              min={today.slice(0, 7)}
              isInvalid={Boolean(errors.firstMonth)}
              {...form.register("firstMonth")}
            />
          </FormField>
        </div>
      )}

      {values.planType === "manual_cash" ? (
        <p className="rounded-2xl bg-surface-muted px-4 py-3 type-body-sm text-fg-secondary">
          {t("hr.cashNote")}
        </p>
      ) : values.planType === "percent_salary" ? (
        <p className="rounded-2xl bg-surface-muted px-4 py-3 type-body-sm text-fg-secondary">
          {t("hr.percentNote")}
        </p>
      ) : (
        preview.length > 0 && (
          <section className="space-y-2">
            <h3 className="type-label text-fg">{t("hr.preview")}</h3>
            <ul className="max-h-60 divide-y divide-table-divider overflow-y-auto rounded-2xl border border-border">
              {preview.map((line) => (
                <li
                  key={line.number}
                  className="flex items-center justify-between gap-3 px-3.5 py-2 type-body-sm"
                >
                  <span className="text-fg-secondary">
                    <span className="me-2 tabular-nums text-fg-muted">{line.number}.</span>
                    {monthText(line.month, locale)}
                  </span>
                  <span className="font-semibold tabular-nums text-fg">{formatAdvanceAmount(line.amount, locale)}</span>
                </li>
              ))}
            </ul>
            <p className="type-caption text-fg-muted">{t("hr.previewNote")}</p>
          </section>
        )
      )}

      <FormField
        id="advance-hr-note"
        label={t("hr.note")}
        error={fieldErrorText(errors.note, t)}
      >
        <Textarea
          id="advance-hr-note"
          rows={2}
          maxLength={500}
          {...form.register("note")}
        />
      </FormField>
    </FormSheet>
  );
}
