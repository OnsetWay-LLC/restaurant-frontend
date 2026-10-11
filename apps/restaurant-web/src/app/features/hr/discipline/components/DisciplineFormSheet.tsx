import {
  Hourglass,
  Info,
} from "lucide-react";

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
  SegmentedControl,
  SelectableCardGroup,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  carriesValue,
  CategoryIcon,
  CATEGORY_TYPE,
  DISCIPLINE_CATEGORIES,
  disciplineSchema,
  emptyDisciplineForm,
  periodText,
  toDisciplineRequest,
  useCreateDiscipline,
  type DisciplineCategory,
  type DisciplineFormValues,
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
  EmployeePicker,
} from "../../employees/components/EmployeePicker";

/*
 * ==========================================
 * RECORD A PENALTY / AN INCENTIVE
 * ==========================================
 *
 * POST /hr/disciplinary-actions
 * (hr.disciplinary_action.create). It waits
 * for HR approval.
 *
 * - What: warning · written warning ·
 *   deduction · bonus
 * - A deduction / bonus: an amount OR days
 *   (days × the day's pay at payroll)
 * - The payroll month (this month by default;
 *   a closed one moves to the first open
 *   month by itself)
 * - A bonus can repeat every month (counts
 *   for social security)
 *
 * From an employee's file the employee is
 * already chosen.
 */
export function DisciplineFormSheet({
  employee,
  onOpenChange,
}: {
  employee?: { id: string; name: string };
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/discipline",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const create =
    useCreateDiscipline();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<DisciplineFormValues>({
      schema: disciplineSchema(!employee),
      defaultValues: emptyDisciplineForm(todayDay().slice(0, 7), employee?.id ?? ""),
      fieldCodes: {
        AMOUNT_NOT_ALLOWED: "amount",
        AMOUNT_OR_DAYS_REQUIRED: "amount",
        RECURRING_ONLY_FOR_BONUS: "recurring",
        CANNOT_ACT_ON_SELF: "employeeId",
        EMPLOYEE_NOT_FOUND: "employeeId",
        PERIOD_LOCKED: "period",
        REASON_REQUIRED: "reason",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const category =
    form.watch("category");

  const valueMode =
    form.watch("valueMode");

  const period =
    form.watch("period");

  const valued =
    carriesValue(category);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={employee ? t("form.titleFor", { name: employee.name }) : t("form.title")}
      description={t("form.description")}
      submitLabel={t("form.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        const saved =
          await create.mutateAsync(toDisciplineRequest(v));

        toast.success(
          t("form.saved", {
            name: saved.employeeName,
            month: periodText(saved.period, locale),
          }),
        );

        if (saved.movedFrom) {
          toast.info(t("form.moved", { from: periodText(saved.movedFrom, locale), to: periodText(saved.period, locale) }));
        }

        onOpenChange(false);
      })}
      size="md"
    >
      {!employee && (
        <Controller
          control={form.control}
          name="employeeId"
          render={({ field }) => (
            <FormField
              id="discipline-employee"
              label={t("form.employee")}
              required
              error={fieldErrorText(errors.employeeId, t)}
            >
              <EmployeePicker
                id="discipline-employee"
                value={field.value}
                onChange={(id) => field.onChange(id)}
                isInvalid={Boolean(errors.employeeId)}
              />
            </FormField>
          )}
        />
      )}

      <Controller
        control={form.control}
        name="category"
        render={({ field }) => (
          <FormField
            id="discipline-category"
            label={t("form.category")}
            required
            error={fieldErrorText(errors.category, t)}
          >
            <SelectableCardGroup
              aria-label={t("form.category")}
              dir={i18n.dir()}
              className="sm:grid-cols-2"
              isInvalid={Boolean(errors.category)}
              value={field.value || undefined}
              onValueChange={(next) => {
                field.onChange(next);

                if (next !== "bonus") form.setValue("recurring", false);
              }}
              options={DISCIPLINE_CATEGORIES.map((entry: DisciplineCategory) => ({
                value: entry,
                title: (
                  <span className="flex items-center gap-2.5">
                    <CategoryIcon
                      category={entry}
                      className="size-8"
                    />
                    {t(`categories.${entry}`)}
                  </span>
                ),
                description: t(`categoryHints.${entry}`),
                meta: (
                  <span className={`type-caption font-semibold ${CATEGORY_TYPE[entry] === "incentive" ? "text-success" : "text-danger"}`}>
                    {t(`types.${CATEGORY_TYPE[entry]}`)}
                  </span>
                ),
              }))}
            />
          </FormField>
        )}
      />

      {valued && (
        <div className="space-y-3 rounded-2xl border border-border bg-surface-muted/40 p-4">
          <Controller
            control={form.control}
            name="valueMode"
            render={({ field }) => (
              <div className="w-full sm:w-72">
                <SegmentedControl
                  aria-label={t("form.valueMode")}
                  dir={i18n.dir()}
                  size="sm"
                  value={field.value}
                  onValueChange={(next) => {
                    field.onChange(next);
                    form.clearErrors(["amount", "days"]);
                  }}
                  options={[
                    { value: "amount", label: t("form.byAmount") },
                    { value: "days", label: t("form.byDays") },
                  ]}
                />
              </div>
            )}
          />

          {valueMode === "amount" ? (
            <FormField
              id="discipline-amount"
              label={t(category === "bonus" ? "form.amountBonus" : "form.amountDeduction")}
              required
              error={fieldErrorText(errors.amount, t)}
            >
              <Input
                id="discipline-amount"
                inputMode="decimal"
                dir="ltr"
                isInvalid={Boolean(errors.amount)}
                {...form.register("amount")}
              />
            </FormField>
          ) : (
            <FormField
              id="discipline-days"
              label={t(category === "bonus" ? "form.daysBonus" : "form.daysDeduction")}
              description={t("form.daysHint")}
              required
              error={fieldErrorText(errors.days, t)}
            >
              <Input
                id="discipline-days"
                inputMode="decimal"
                dir="ltr"
                isInvalid={Boolean(errors.days)}
                {...form.register("days")}
              />
            </FormField>
          )}
        </div>
      )}

      <FormField
        id="discipline-reason"
        label={t("form.reason")}
        required
        error={fieldErrorText(errors.reason, t)}
      >
        <Textarea
          id="discipline-reason"
          rows={3}
          maxLength={500}
          placeholder={t("form.reasonPlaceholder")}
          isInvalid={Boolean(errors.reason)}
          {...form.register("reason")}
        />
      </FormField>

      <FormField
        id="discipline-period"
        label={t("form.period")}
        description={t("form.periodHint")}
        required
        error={fieldErrorText(errors.period, t)}
      >
        <Input
          id="discipline-period"
          type="month"
          isInvalid={Boolean(errors.period)}
          {...form.register("period")}
        />
      </FormField>

      {category === "bonus" && (
        <Controller
          control={form.control}
          name="recurring"
          render={({ field }) => (
            <div className="space-y-1">
              <label className="flex items-center justify-between gap-3 rounded-input border border-border px-4 py-3">
                <span>
                  <span className="block type-body-sm font-medium text-fg">{t("form.recurring")}</span>
                  <span className="block type-caption text-fg-secondary">{t("form.recurringHint")}</span>
                </span>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  aria-label={t("form.recurring")}
                />
              </label>
              {errors.recurring && (
                <p className="type-caption text-danger">{fieldErrorText(errors.recurring, t)}</p>
              )}
            </div>
          )}
        />
      )}

      {category && /^\d{4}-\d{2}$/.test(period) && (
        <InfoBanner
          tone="neutral"
          icon={<Hourglass />}
          title={t("form.preview", {
            what: t(`categories.${category}`),
            month: periodText(period, locale),
          })}
          description={t("form.previewHint")}
        />
      )}

      <p className="flex items-start gap-1.5 type-caption text-fg-muted">
        <Info
          aria-hidden="true"
          className="mt-0.5 size-3.5 shrink-0"
        />
        {t("form.closedMonthNote")}
      </p>
    </FormSheet>
  );
}
