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
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Switch,
  toast,
  WeekdayPicker,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  formatMinutes,
} from "../../../../lib/branch-time";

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
  defaultStandardMinutes,
  isOvernight,
  shiftLengthMinutes,
  templateFormSchema,
  templateToForm,
  toTemplateRequest,
  type TemplateFormValues,
} from "@onsetway/self-service";

import {
  useSaveTemplate,
} from "@onsetway/self-service";

import type {
  ShiftTemplate,
} from "@onsetway/self-service";

import {
  useDayNames,
} from "../../components/use-attendance-helpers";

/*
 * ==========================================
 * ADD / EDIT A SHIFT TEMPLATE
 * ==========================================
 *
 * POST  /attendance/shift-templates
 * PATCH /attendance/shift-templates/:id
 * (att.shift_template.configure, v1.0 §8)
 *
 * - Branch (new only), name, start / end
 *   (end before start = night shift, ends the
 *   next day), days of the week
 * - Break: unpaid (all of it is deducted) or
 *   paid (only what goes over the limit)
 * - Required hours: empty = length − unpaid
 *   break (shown live)
 * - Own grace minutes (override the branch)
 * - Active (edit only)
 *
 * Editing never changes shifts already given
 * out (said in a note).
 */
export function TemplateFormSheet({
  template,
  defaultBranchId,
  onOpenChange,
}: {
  template: ShiftTemplate | null;
  defaultBranchId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const {
    branches,
  } =
    useBranchContext();

  const save =
    useSaveTemplate();

  const dayNames =
    useDayNames();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<TemplateFormValues>({
      schema:
        templateFormSchema,
      defaultValues:
        templateToForm(
          template,
          defaultBranchId,
        ),
      fieldCodes: {
        INVALID_SHIFT_TIMES:
          "end",
        INVALID_STANDARD_MINUTES:
          "standardMinutes",
        BRANCH_NOT_FOUND:
          "branchId",
      },
    });

  const values =
    useWatch({
      control: form.control,
    }) as TemplateFormValues;

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const validTimes =
    /^\d{2}:\d{2}$/.test(values.start) &&
    /^\d{2}:\d{2}$/.test(values.end) &&
    values.start !== values.end;

  const breakMax =
    Number(values.breakMax || 0);

  const onSubmit =
    submit(
      async (form_) => {
        const body =
          toTemplateRequest(
            form_,
            template,
          );

        if (template && Object.keys(body).length === 0) {
          onOpenChange(false);

          return;
        }

        await save.mutateAsync({
          templateId:
            template?.id ?? null,
          body,
        });

        toast.success(
          t(
            template
              ? "templates.form.updated"
              : "templates.form.created",
            {
              name: form_.name.trim(),
            },
          ),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t(
        template
          ? "templates.form.editTitle"
          : "templates.form.newTitle",
      )}
      description={t(
        "templates.form.description",
      )}
      submitLabel={t(
        template
          ? "templates.form.save"
          : "templates.form.create",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      {!template &&
        branches.length > 1 && (
          <Controller
            control={form.control}
            name="branchId"
            render={({ field }) => (
              <FormField
                id="template-branch"
                label={t("filters.branch")}
                required
                error={fieldErrorText(
                  errors.branchId,
                  t,
                )}
              >
                <Select
                  aria-label={t(
                    "filters.branch",
                  )}
                  dir={i18n.dir()}
                  value={field.value}
                  onValueChange={(next) =>
                    field.onChange(next ?? "")
                  }
                  options={branches.map(
                    (branch) => ({
                      value: branch.id,
                      label: branch.name,
                    }),
                  )}
                />
              </FormField>
            )}
          />
        )}

      <FormField
        id="template-name"
        label={t("templates.fields.name")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="template-name"
          maxLength={60}
          placeholder={t(
            "templates.form.namePlaceholder",
          )}
          isInvalid={Boolean(
            errors.name,
          )}
          {...form.register(
            "name",
          )}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="template-start"
          label={t("templates.fields.start")}
          required
          error={fieldErrorText(
            errors.start,
            t,
          )}
        >
          <Input
            id="template-start"
            type="time"
            dir="ltr"
            isInvalid={Boolean(
              errors.start,
            )}
            {...form.register(
              "start",
            )}
          />
        </FormField>
        <FormField
          id="template-end"
          label={t("templates.fields.end")}
          required
          error={fieldErrorText(
            errors.end,
            t,
          )}
        >
          <Input
            id="template-end"
            type="time"
            dir="ltr"
            isInvalid={Boolean(
              errors.end,
            )}
            {...form.register(
              "end",
            )}
          />
        </FormField>
      </div>

      {validTimes && (
        <InfoBanner
          tone={
            isOvernight(values.start, values.end)
              ? "warning"
              : "neutral"
          }
          title={t(
            isOvernight(values.start, values.end)
              ? "templates.form.overnight"
              : "templates.form.length",
            {
              length: formatMinutes(
                shiftLengthMinutes(values.start, values.end),
                locale,
              ),
            },
          )}
        />
      )}

      <Controller
        control={form.control}
        name="days"
        render={({ field }) => (
          <div className="space-y-1.5">
            <p className="type-label text-fg">
              {t("templates.fields.days")}
              <span
                aria-hidden="true"
                className="text-danger"
              >
                {" "}*
              </span>
            </p>
            <WeekdayPicker
              aria-label={t(
                "templates.fields.days",
              )}
              value={field.value}
              onChange={field.onChange}
              dayNames={dayNames}
              isInvalid={Boolean(
                errors.days,
              )}
            />
            {errors.days && (
              <p className="type-caption text-danger">
                {fieldErrorText(
                  errors.days as never,
                  t,
                )}
              </p>
            )}
          </div>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="breakType"
          render={({ field }) => (
            <FormField
              id="template-break-type"
              label={t("templates.fields.breakType")}
              description={t(
                `templates.breakHints.${field.value}`,
              )}
            >
              <SegmentedControl
                aria-label={t(
                  "templates.fields.breakType",
                )}
                dir={i18n.dir()}
                size="sm"
                value={field.value}
                onValueChange={field.onChange}
                options={[
                  {
                    value: "unpaid",
                    label: t(
                      "templates.breakTypes.unpaid",
                    ),
                  },
                  {
                    value: "paid",
                    label: t(
                      "templates.breakTypes.paid",
                    ),
                  },
                ]}
              />
            </FormField>
          )}
        />
        <FormField
          id="template-break-max"
          label={t("templates.fields.breakMax")}
          error={fieldErrorText(
            errors.breakMax,
            t,
          )}
        >
          <Input
            id="template-break-max"
            dir="ltr"
            inputMode="numeric"
            className="w-28 tabular-nums"
            isInvalid={Boolean(
              errors.breakMax,
            )}
            {...form.register(
              "breakMax",
            )}
          />
        </FormField>
      </div>

      <FormField
        id="template-standard"
        label={t("templates.fields.standard")}
        description={
          validTimes
            ? t("templates.form.standardHint", {
                hours: formatMinutes(
                  defaultStandardMinutes(
                    values.start,
                    values.end,
                    values.breakType,
                    breakMax,
                  ),
                  locale,
                ),
              })
            : undefined
        }
        error={fieldErrorText(
          errors.standardMinutes,
          t,
        )}
      >
        <Input
          id="template-standard"
          dir="ltr"
          inputMode="numeric"
          className="w-28 tabular-nums"
          placeholder={
            validTimes
              ? String(
                  defaultStandardMinutes(
                    values.start,
                    values.end,
                    values.breakType,
                    breakMax,
                  ),
                )
              : ""
          }
          isInvalid={Boolean(
            errors.standardMinutes,
          )}
          {...form.register(
            "standardMinutes",
          )}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="template-late"
          label={t("templates.fields.lateGrace")}
          description={t(
            "templates.form.graceHint",
          )}
          error={fieldErrorText(
            errors.lateGrace,
            t,
          )}
        >
          <Input
            id="template-late"
            dir="ltr"
            inputMode="numeric"
            className="w-28 tabular-nums"
            isInvalid={Boolean(
              errors.lateGrace,
            )}
            {...form.register(
              "lateGrace",
            )}
          />
        </FormField>
        <FormField
          id="template-early"
          label={t("templates.fields.earlyGrace")}
          description={t(
            "templates.form.graceHint",
          )}
          error={fieldErrorText(
            errors.earlyGrace,
            t,
          )}
        >
          <Input
            id="template-early"
            dir="ltr"
            inputMode="numeric"
            className="w-28 tabular-nums"
            isInvalid={Boolean(
              errors.earlyGrace,
            )}
            {...form.register(
              "earlyGrace",
            )}
          />
        </FormField>
      </div>

      {template && (
        <Controller
          control={form.control}
          name="active"
          render={({ field }) => (
            <label className="flex items-center justify-between gap-3 rounded-input border border-border px-4 py-3">
              <span>
                <span className="block type-body-sm font-medium text-fg">
                  {t("templates.fields.active")}
                </span>
                <span className="block type-caption text-fg-secondary">
                  {t("templates.form.activeHint")}
                </span>
              </span>
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                aria-label={t(
                  "templates.fields.active",
                )}
              />
            </label>
          )}
        />
      )}

      {template && (
        <InfoBanner
          tone="neutral"
          title={t("templates.form.editNote")}
        />
      )}
    </FormSheet>
  );
}
