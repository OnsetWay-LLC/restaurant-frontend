import {
  useState,
} from "react";

import {
  todayDay,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  useDayNames,
} from "@onsetway/self-service";

import {
  FormField,
  Input,
  SegmentedControl,
  Select,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  recurringFormFrom,
  toCreateRecurring,
  toUpdateRecurring,
  validateRecurringForm,
  type RecurringFormErrors,
} from "../transfer-admin-logic";

import {
  useCreateRecurring,
  useUpdateRecurring,
} from "../transfer-admin.queries";

import {
  MAX_DAY_OF_MONTH,
  RECURRING_FREQUENCIES,
  type Recurring,
  type RecurringForm,
  type RecurringFrequency,
} from "../transfer-admin.types";

import {
  useTemplates,
} from "../transfers.queries";

import {
  useSheetSubmit,
} from "./use-sheet-submit";

/*
 * ==========================================
 * RECURRING TRANSFER (new / edit)
 * ==========================================
 *
 * POST  /transfers/recurring       trf.recurring.manage
 * PATCH /transfers/recurring/:id   trf.recurring.manage
 *
 * A saved template run daily / weekly (a
 * weekday) / monthly (day 1–28). Each run
 * makes an ordinary draft — submitted too
 * when "submit automatically" is on — that
 * goes through the usual stock check and
 * approval.
 *
 * Edit: the template stays; "start" becomes
 * the next run date.
 *
 * Mounted per opening.
 */
export function RecurringFormSheet({
  recurring,
  onOpenChange,
}: {
  recurring: Recurring | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const dayNames =
    useDayNames("long");

  const templates =
    useTemplates(
      !recurring,
    );

  const create =
    useCreateRecurring();

  const update =
    useUpdateRecurring();

  const [
    today,
  ] =
    useState(
      () => todayDay(),
    );

  const [
    values,
    setValues,
  ] =
    useState<RecurringForm>(
      () =>
        recurringFormFrom(
          recurring,
          today,
        ),
    );

  const [
    dirty,
    setDirty,
  ] =
    useState(false);

  const [
    errors,
    setErrors,
  ] =
    useState<RecurringFormErrors>({});

  const {
    alert,
    isSubmitting,
    submit,
  } =
    useSheetSubmit();

  const change =
    (next: Partial<RecurringForm>) => {
      setDirty(true);
      setErrors({});
      setValues((current) => ({
        ...current,
        ...next,
      }));
    };

  const error =
    (field: keyof RecurringForm) =>
      errors[field]
        ? t(errors[field])
        : undefined;

  const onSubmit =
    submit(
      async () => {
        const found =
          validateRecurringForm(
            values,
            today,
            Boolean(recurring),
          );

        setErrors(found);

        if (Object.keys(found).length > 0) {
          return;
        }

        if (recurring) {
          const patch =
            toUpdateRecurring(
              recurring,
              values,
            );

          if (Object.keys(patch).length > 0) {
            await update.mutateAsync({
              id: recurring.id,
              body: patch,
            });
          }
        } else {
          await create.mutateAsync(
            toCreateRecurring(values),
          );
        }

        toast.success(
          t("recurring.saved", {
            name: values.name.trim(),
          }),
        );
        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={
        recurring
          ? t("recurring.editTitle")
          : t("recurring.newTitle")
      }
      description={t(
        "recurring.sheetDescription",
      )}
      submitLabel={t("common.save")}
      isSubmitting={isSubmitting}
      isDirty={dirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="recurring-name"
        label={t("recurring.name")}
        required
        error={error("name")}
      >
        <Input
          id="recurring-name"
          maxLength={120}
          autoFocus
          isInvalid={Boolean(errors.name)}
          placeholder={t("recurring.namePlaceholder")}
          value={values.name}
          onChange={(event) =>
            change({
              name: event.target.value,
            })
          }
        />
      </FormField>

      {recurring ? (
        <div className="rounded-control bg-surface-muted px-3 py-2 type-body-sm text-fg">
          <span className="text-fg-secondary">
            {t("recurring.template")}
            {": "}
          </span>
          {recurring.templateName ?? "—"}
        </div>
      ) : (
        <FormField
          id="recurring-template"
          label={t("recurring.template")}
          required
          description={
            templates.data && templates.data.length === 0
              ? t("recurring.noTemplates")
              : undefined
          }
          error={error("templateId")}
        >
          <Select
            aria-label={t("recurring.template")}
            dir={i18n.dir()}
            isInvalid={Boolean(errors.templateId)}
            disabled={templates.isPending}
            value={values.templateId || undefined}
            placeholder={t("recurring.pickTemplate")}
            onValueChange={(value) =>
              change({
                templateId: value,
              })
            }
            options={(templates.data ?? []).map(
              (template) => ({
                value: template.id,
                label: template.name,
              }),
            )}
          />
        </FormField>
      )}

      <FormField
        id="recurring-frequency"
        label={t("recurring.frequency")}
        required
      >
        <SegmentedControl
          aria-label={t("recurring.frequency")}
          dir={i18n.dir()}
          value={values.frequency}
          onValueChange={(value) =>
            change({
              frequency:
                value as RecurringFrequency,
            })
          }
          options={RECURRING_FREQUENCIES.map(
            (frequency) => ({
              value: frequency,
              label: t(
                `recurring.frequencies.${frequency}`,
              ),
            }),
          )}
        />
      </FormField>

      {values.frequency === "weekly" && (
        <FormField
          id="recurring-weekday"
          label={t("recurring.weekday")}
          required
          error={error("weekday")}
        >
          <Select
            aria-label={t("recurring.weekday")}
            dir={i18n.dir()}
            value={String(values.weekday)}
            onValueChange={(value) =>
              change({
                weekday: Number(value),
              })
            }
            options={dayNames.map(
              (name, day) => ({
                value: String(day),
                label: name,
              }),
            )}
          />
        </FormField>
      )}

      {values.frequency === "monthly" && (
        <FormField
          id="recurring-day"
          label={t("recurring.dayOfMonth")}
          required
          description={t("recurring.dayOfMonthHint", {
            max: MAX_DAY_OF_MONTH,
          })}
          error={error("dayOfMonth")}
        >
          <Input
            id="recurring-day"
            inputMode="numeric"
            dir="ltr"
            className="max-w-24 tabular-nums"
            isInvalid={Boolean(errors.dayOfMonth)}
            value={values.dayOfMonth}
            onChange={(event) =>
              change({
                dayOfMonth:
                  event.target.value,
              })
            }
          />
        </FormField>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="recurring-start"
          label={
            recurring
              ? t("recurring.nextRun")
              : t("recurring.startOn")
          }
          required
          error={error("startOn")}
        >
          <Input
            id="recurring-start"
            type="date"
            dir="ltr"
            min={today}
            isInvalid={Boolean(errors.startOn)}
            value={values.startOn}
            onChange={(event) =>
              change({
                startOn:
                  event.target.value,
              })
            }
          />
        </FormField>
        <FormField
          id="recurring-end"
          label={`${t("recurring.endOn")} (${t("common.optional")})`}
          error={error("endOn")}
        >
          <Input
            id="recurring-end"
            type="date"
            dir="ltr"
            min={values.startOn || today}
            isInvalid={Boolean(errors.endOn)}
            value={values.endOn}
            onChange={(event) =>
              change({
                endOn:
                  event.target.value,
              })
            }
          />
        </FormField>
      </div>

      <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3">
        <span>
          <span className="block type-body-sm font-semibold text-fg">
            {t("recurring.autoSubmit")}
          </span>
          <span className="block type-caption text-fg-secondary">
            {t("recurring.autoSubmitHint")}
          </span>
        </span>
        <Switch
          checked={values.autoSubmit}
          onCheckedChange={(checked) =>
            change({
              autoSubmit: checked,
            })
          }
        />
      </label>
    </FormSheet>
  );
}
