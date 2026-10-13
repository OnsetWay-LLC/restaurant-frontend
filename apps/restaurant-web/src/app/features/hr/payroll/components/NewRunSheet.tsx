import {
  Building2,
  CalendarCheck2,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  useWatch,
} from "react-hook-form";

import {
  z,
} from "zod";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  toast,
} from "@onsetway/ui";

import {
  defaultRunPeriod,
  payMonth,
  runForPeriod,
  usePayLocale,
  useCreateRun,
  useRuns,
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

const schema = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "form.periodRequired"),
});

type Values = z.infer<typeof schema>;

/*
 * ==========================================
 * NEW PAYROLL RUN
 * ==========================================
 *
 * POST /hr/payroll-runs { period }
 * (hr.payroll.create): one run a month, made
 * at the head office for every branch. Last
 * month by default. A month that already has
 * a run (not cancelled) says so before
 * sending, with a link to it
 * (PAYROLL_RUN_EXISTS).
 */
export function NewRunSheet({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const navigate =
    useNavigate();

  const today =
    todayDay();

  const create =
    useCreateRun();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<Values>({
      schema,
      defaultValues: {
        period: defaultRunPeriod(today),
      },
      fieldCodes: {
        PAYROLL_RUN_EXISTS: "period",
      },
    });

  const period =
    useWatch({ control: form.control, name: "period" });

  const year =
    Number(period?.slice(0, 4)) || undefined;

  const sameYear =
    useRuns({ year }, Boolean(year));

  const existing =
    period ? runForPeriod(sameYear.data ?? [], period) : undefined;

  const {
    errors,
    isSubmitting,
  } =
    form.formState;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("create.title")}
      description={t("create.description")}
      submitLabel={t("create.submit")}
      submitDisabled={Boolean(existing)}
      isSubmitting={isSubmitting}
      isDirty={false}
      alert={alert}
      onSubmit={submit(async (v) => {
        const run =
          await create.mutateAsync(v.period);

        toast.success(t("create.done", { month: payMonth(run.period, locale) }));
        onOpenChange(false);
        navigate(`/hr/payroll/${run.id}`);
      })}
      size="sm"
    >
      <FormField
        id="payroll-period"
        label={t("create.period")}
        required
        description={t("create.periodHint")}
        error={fieldErrorText(errors.period, t)}
      >
        <Input
          id="payroll-period"
          type="month"
          max={today.slice(0, 7)}
          isInvalid={Boolean(errors.period)}
          {...form.register("period")}
        />
      </FormField>

      {existing && (
        <InfoBanner
          tone="warning"
          icon={<CalendarCheck2 />}
          title={t("create.exists", { month: payMonth(existing.period, locale) })}
          description={
            <Link
              to={`/hr/payroll/${existing.id}`}
              className="font-semibold text-brand-primary hover:underline"
            >
              {t("create.openExisting")}
            </Link>
          }
        />
      )}

      <InfoBanner
        tone="neutral"
        icon={<Building2 />}
        title={t("create.allBranches")}
        description={t("create.allBranchesHint")}
      />
    </FormSheet>
  );
}
