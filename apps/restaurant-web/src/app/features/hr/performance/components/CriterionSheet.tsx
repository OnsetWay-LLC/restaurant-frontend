import {
  Controller,
} from "react-hook-form";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  criterionSchema,
  criterionToForm,
  toCriterionCreate,
  toCriterionUpdate,
  useSaveCriterion,
  type CriterionFormValues,
  type ReviewCriterion,
} from "@onsetway/self-service";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

/*
 * ==========================================
 * ADD / EDIT A REVIEW CRITERION
 * ==========================================
 *
 * POST / PATCH /hr/review-criteria
 * (hr.performance.configure). Name, an
 * optional description (what the reviewer
 * looks at), the weight 0.01–100 (how much it
 * counts in the overall score) and the order
 * on the review form. Stopping one keeps it
 * on old reviews (they keep the name and
 * weight they were given).
 */
export function CriterionSheet({
  criterion,
  nextOrder,
  onOpenChange,
}: {
  criterion: ReviewCriterion | null;
  nextOrder: number;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const save =
    useSaveCriterion();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<CriterionFormValues>({
      schema: criterionSchema,
      defaultValues: criterionToForm(criterion, nextOrder),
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
      title={criterion ? t("criteria.form.editTitle", { name: criterion.name }) : t("criteria.form.newTitle")}
      description={t("criteria.form.description")}
      submitLabel={criterion ? t("criteria.form.save") : t("criteria.add")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        if (criterion) {
          const update =
            toCriterionUpdate(v, criterion);

          if (Object.keys(update).length === 0) {
            onOpenChange(false);

            return;
          }

          const saved =
            await save.mutateAsync({ id: criterion.id, update });

          toast.success(t("criteria.form.saved", { name: saved.name }));
        } else {
          const saved =
            await save.mutateAsync({ id: null, create: toCriterionCreate(v) });

          toast.success(t("criteria.form.added", { name: saved.name }));
        }

        onOpenChange(false);
      })}
      size="md"
    >
      <FormField
        id="criterion-name"
        label={t("criteria.form.name")}
        required
        error={fieldErrorText(errors.name, t)}
      >
        <Input
          id="criterion-name"
          maxLength={100}
          placeholder={t("criteria.form.namePlaceholder")}
          isInvalid={Boolean(errors.name)}
          {...form.register("name")}
        />
      </FormField>

      <FormField
        id="criterion-description"
        label={t("criteria.form.descriptionLabel")}
        description={t("criteria.form.descriptionHint")}
        error={fieldErrorText(errors.description, t)}
      >
        <Textarea
          id="criterion-description"
          rows={2}
          maxLength={500}
          isInvalid={Boolean(errors.description)}
          {...form.register("description")}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="criterion-weight"
          label={t("criteria.form.weight")}
          description={t("criteria.form.weightHint")}
          required
          error={fieldErrorText(errors.weight, t)}
        >
          <Input
            id="criterion-weight"
            inputMode="decimal"
            dir="ltr"
            isInvalid={Boolean(errors.weight)}
            {...form.register("weight")}
          />
        </FormField>
        <FormField
          id="criterion-order"
          label={t("criteria.form.order")}
          description={t("criteria.form.orderHint")}
          error={fieldErrorText(errors.sortOrder, t)}
        >
          <Input
            id="criterion-order"
            inputMode="numeric"
            dir="ltr"
            isInvalid={Boolean(errors.sortOrder)}
            {...form.register("sortOrder")}
          />
        </FormField>
      </div>

      {criterion && (
        <Controller
          control={form.control}
          name="active"
          render={({ field }) => (
            <label className="flex items-center justify-between gap-3 rounded-input border border-border px-4 py-3">
              <span>
                <span className="block type-body-sm font-medium text-fg">{t("criteria.form.active")}</span>
                <span className="block type-caption text-fg-secondary">{t("criteria.form.activeHint")}</span>
              </span>
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                aria-label={t("criteria.form.active")}
              />
            </label>
          )}
        />
      )}

      <p className="type-caption text-fg-muted">{t("criteria.pastNote")}</p>
    </FormSheet>
  );
}
