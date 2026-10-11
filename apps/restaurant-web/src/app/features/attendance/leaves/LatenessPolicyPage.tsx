import {
  useEffect,
  useState,
} from "react";

import {
  AlarmClock,
  CircleCheck,
  Plus,
  Save,
  Trash2,
} from "lucide-react";

import {
  Controller,
  useFieldArray,
  useWatch,
} from "react-hook-form";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  PageHeader,
  SectionCard,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  Link,
} from "react-router-dom";

import {
  ATT,
  DISC,
  DEFAULT_TIERS,
  PENALTY_TYPES,
  tiersSchema,
  toTiersForm,
  toTiersRequest,
  useEvaluateLateness,
  useLatenessPolicy,
  useSaveLatenessPolicy,
  type EvaluateResultDto,
  type TiersFormValues,
} from "@onsetway/self-service";

import {
  FormAlertBox,
} from "../../../templates/FormAlertBox";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  PeriodJobSheet,
} from "./components/PeriodJobSheet";

const MAX_TIERS = 10;

/*
 * ==========================================
 * LATENESS POLICY — /settings/lateness-policy
 * ==========================================
 *
 * GET (att.lateness.evaluate) / PUT
 * (att.lateness_policy.configure) /attendance/
 * lateness-policy: steps by how many late
 * days in a month — warning, written warning,
 * or a salary deduction (days). Up to 10.
 *
 * "Evaluate a month" (att.lateness.evaluate)
 * counts late days and creates ONE penalty
 * per employee (the highest step) waiting for
 * HR approval — those show in phase 11
 * (penalties & incentives).
 */
export function LatenessPolicyPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const canConfigure =
    useCan(ATT.latenessPolicyConfigure);

  const canEvaluate =
    useCan(ATT.latenessEvaluate);

  const canReview =
    useCan(DISC.view);

  const policy =
    useLatenessPolicy();

  const save =
    useSaveLatenessPolicy();

  const evaluate =
    useEvaluateLateness();

  const [
    evaluating,
    setEvaluating,
  ] =
    useState(false);

  const [
    result,
    setResult,
  ] =
    useState<EvaluateResultDto | null>(null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<TiersFormValues>({
      schema: tiersSchema,
      defaultValues: toTiersForm(DEFAULT_TIERS),
      fieldCodes: {},
    });

  const loaded =
    policy.data;

  useEffect(() => {
    if (loaded) {
      form.reset(toTiersForm(loaded.length > 0 ? loaded : DEFAULT_TIERS));
    }
  }, [loaded, form]);

  const tiers =
    useFieldArray({
      control: form.control,
      name: "tiers",
    });

  const values =
    useWatch({
      control: form.control,
      name: "tiers",
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("lateness.title")}
        description={t("lateness.description")}
        actions={
          canEvaluate ? (
            <Button
              variant="outline"
              onClick={() => setEvaluating(true)}
            >
              <AlarmClock
                aria-hidden="true"
                className="size-4"
              />
              {t("lateness.evaluateOpen")}
            </Button>
          ) : undefined
        }
      />

      {result && (
        <InfoBanner
          tone="success"
          icon={<CircleCheck />}
          title={t("lateness.evaluated", { count: result.created })}
          description={t("lateness.evaluatedHint", { cancelled: result.cancelled, employees: result.employees.length })}
          action={
            canReview && result.created > 0 ? (
              <Link
                to="/hr/disciplinary-actions?status=pending_approval"
                className="inline-flex min-h-9 items-center rounded-button border border-brand-primary px-3 type-body-sm font-semibold text-brand-secondary hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {t("lateness.review")}
              </Link>
            ) : undefined
          }
        />
      )}

      <SectionCard
        title={t("lateness.steps")}
        icon={<AlarmClock />}
      >
        {policy.isPending ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <form
            className="space-y-4"
            onSubmit={submit(async (v) => {
              await save.mutateAsync(toTiersRequest(v));
              form.reset(v);
              toast.success(t("lateness.saved"));
            })}
          >
            <FormAlertBox alert={alert} />

            <ol className="space-y-3">
              {tiers.fields.map((field, index) => {
                const type =
                  values?.[index]?.penaltyType;

                const rowErrors =
                  errors.tiers?.[index];

                return (
                  <li
                    key={field.id}
                    className="grid items-end gap-3 rounded-2xl border border-border bg-surface-muted/40 p-3 sm:grid-cols-[8rem_minmax(0,1fr)_8rem_auto]"
                  >
                    <FormField
                      id={`tier-${index}-times`}
                      label={t("lateness.times")}
                      error={fieldErrorText(rowErrors?.minOccurrences, t)}
                    >
                      <Input
                        id={`tier-${index}-times`}
                        inputMode="numeric"
                        dir="ltr"
                        disabled={!canConfigure}
                        isInvalid={Boolean(rowErrors?.minOccurrences)}
                        {...form.register(`tiers.${index}.minOccurrences`)}
                      />
                    </FormField>
                    <Controller
                      control={form.control}
                      name={`tiers.${index}.penaltyType`}
                      render={({ field: typeField }) => (
                        <FormField
                          id={`tier-${index}-type`}
                          label={t("lateness.penalty")}
                        >
                          <Select
                            aria-label={t("lateness.penalty")}
                            dir={i18n.dir()}
                            disabled={!canConfigure}
                            value={typeField.value}
                            onValueChange={(next) => typeField.onChange(next)}
                            options={PENALTY_TYPES.map((entry) => ({
                              value: entry,
                              label: t(`lateness.types.${entry}`),
                            }))}
                          />
                        </FormField>
                      )}
                    />
                    <FormField
                      id={`tier-${index}-days`}
                      label={t("lateness.days")}
                      error={fieldErrorText(rowErrors?.penaltyDays, t)}
                    >
                      <Input
                        id={`tier-${index}-days`}
                        inputMode="decimal"
                        dir="ltr"
                        disabled={!canConfigure || type !== "salary_deduction"}
                        isInvalid={Boolean(rowErrors?.penaltyDays)}
                        {...form.register(`tiers.${index}.penaltyDays`)}
                      />
                    </FormField>
                    {canConfigure ? (
                      <IconButton
                        variant="ghost"
                        icon={<Trash2 className="size-4" />}
                        aria-label={t("lateness.remove", { number: index + 1 })}
                        disabled={tiers.fields.length <= 1}
                        onClick={() => tiers.remove(index)}
                      />
                    ) : (
                      <span />
                    )}
                  </li>
                );
              })}
            </ol>

            {errors.tiers?.root?.message && (
              <p className="type-caption text-danger">{t(errors.tiers.root.message)}</p>
            )}

            {canConfigure && (
              <div className="flex flex-wrap justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={tiers.fields.length >= MAX_TIERS}
                  onClick={() => tiers.append({ minOccurrences: "", penaltyType: "warning", penaltyDays: "" })}
                >
                  <Plus
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("lateness.addStep")}
                </Button>
                <Button
                  type="submit"
                  isLoading={isSubmitting}
                  disabled={!isDirty}
                >
                  <Save
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("lateness.save")}
                </Button>
              </div>
            )}
          </form>
        )}
      </SectionCard>

      {evaluating && (
        <PeriodJobSheet
          title={t("lateness.evaluateTitle")}
          description={t("lateness.evaluateDescription")}
          note={t("lateness.evaluateNote")}
          submitLabel={t("lateness.evaluate")}
          onRun={async (body) => {
            setResult(await evaluate.mutateAsync(body));
            setEvaluating(false);
          }}
          onOpenChange={setEvaluating}
        />
      )}
    </section>
  );
}
