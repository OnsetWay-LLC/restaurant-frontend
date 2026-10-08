import {
  useState,
} from "react";

import {
  CircleCheck,
  TriangleAlert,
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
  Button,
  CheckboxList,
  FormField,
  InfoBanner,
  Input,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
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
  bulkAssignSchema,
  bulkEstimate,
  MAX_RANGE_DAYS,
  weekdayOf,
  type BulkAssignValues,
} from "@onsetway/self-service";

import {
  useAssignShift,
  useBulkAssign,
} from "@onsetway/self-service";

import type {
  BulkAssignResultDto,
  ShiftTemplate,
} from "@onsetway/self-service";

import {
  z,
} from "zod";

interface Person {
  id: string;
  code: string;
  name: string;
}

const templateLabel = (template: ShiftTemplate) => `${template.name} · ${template.start}–${template.end}`;

/*
 * ==========================================
 * GIVE ONE SHIFT
 * ==========================================
 *
 * POST /attendance/shift-assignments
 * (att.shift.assign, v1.0 §8) — from an empty
 * cell: employee and day are known, pick the
 * template (those that run on that weekday
 * first). SHIFT_OVERLAP / TEMPLATE_BRANCH_MISMATCH
 * / EMPLOYEE_TERMINATED come back as messages.
 */
const singleSchema = z.object({
  templateId: z.string().min(1, "schedule.bulk.templateRequired"),
});

export function AssignShiftSheet({
  employee,
  day,
  templates,
  onOpenChange,
}: {
  employee: Person;
  day: string;
  templates: readonly ShiftTemplate[];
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

  const assign =
    useAssignShift();

  const weekday =
    weekdayOf(day);

  const sorted =
    [...templates].sort(
      (a, b) =>
        Number(b.days.includes(weekday)) - Number(a.days.includes(weekday)) ||
        a.start.localeCompare(b.start),
    );

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<z.infer<typeof singleSchema>>({
      schema: singleSchema,
      defaultValues: {
        templateId:
          sorted.find((template) => template.days.includes(weekday))?.id ?? "",
      },
      fieldCodes: {
        SHIFT_TEMPLATE_INACTIVE:
          "templateId",
        TEMPLATE_BRANCH_MISMATCH:
          "templateId",
      },
    });

  const onSubmit =
    submit(
      async (values) => {
        await assign.mutateAsync({
          employee_id: employee.id,
          shift_template_id: values.templateId,
          work_date: day,
        });

        toast.success(
          t("schedule.assign.done", {
            name: employee.name,
          }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("schedule.assign.title")}
      description={t("schedule.assign.description", {
        name: employee.name,
        day: formatDay(day, locale, {
          weekday: "long",
          day: "numeric",
          month: "long",
        }),
      })}
      submitLabel={t("schedule.assign.submit")}
      isSubmitting={form.formState.isSubmitting}
      isDirty={false}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <Controller
        control={form.control}
        name="templateId"
        render={({ field }) => (
          <FormField
            id="assign-template"
            label={t("schedule.fields.template")}
            required
            error={fieldErrorText(
              form.formState.errors.templateId,
              t,
            )}
          >
            <Select
              aria-label={t(
                "schedule.fields.template",
              )}
              dir={i18n.dir()}
              value={field.value || undefined}
              placeholder={t("schedule.fields.templatePlaceholder")}
              onValueChange={(next) =>
                field.onChange(next ?? "")
              }
              options={sorted.map(
                (template) => ({
                  value: template.id,
                  label: template.days.includes(weekday)
                    ? templateLabel(template)
                    : `${templateLabel(template)} (${t("schedule.assign.notUsualDay")})`,
                }),
              )}
            />
          </FormField>
        )}
      />
      {templates.length === 0 && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("schedule.noTemplates")}
        />
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * GIVE SHIFTS IN BULK
 * ==========================================
 *
 * POST /attendance/shift-assignments/bulk
 * (att.shift.assign) — several employees, one
 * template, a date range (≤ 62 days, only the
 * template's days). Shows how many it will try
 * before sending, then what was made and what
 * was skipped (and why) per employee and day.
 */
export function BulkAssignSheet({
  employees,
  templates,
  defaultFrom,
  defaultTo,
  onOpenChange,
}: {
  employees: readonly Person[];
  templates: readonly ShiftTemplate[];
  defaultFrom: string;
  defaultTo: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const bulk =
    useBulkAssign();

  const [
    result,
    setResult,
  ] =
    useState<BulkAssignResultDto | null>(null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<BulkAssignValues>({
      schema:
        bulkAssignSchema,
      defaultValues: {
        employeeIds: [],
        templateId: "",
        from: defaultFrom,
        to: defaultTo,
      },
      fieldCodes: {
        DATE_RANGE_TOO_LONG:
          "to",
        INVALID_DATE_RANGE:
          "to",
        SHIFT_TEMPLATE_INACTIVE:
          "templateId",
      },
    });

  const values =
    useWatch({
      control: form.control,
    }) as BulkAssignValues;

  const template =
    templates.find(
      (entry) =>
        entry.id ===
        values.templateId,
    );

  const estimate =
    template
      ? bulkEstimate(
          values,
          template.days,
        )
      : 0;

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onSubmit =
    submit(
      async (form_) => {
        const data =
          await bulk.mutateAsync({
            employee_ids: form_.employeeIds,
            shift_template_id: form_.templateId,
            date_from: form_.from,
            date_to: form_.to,
          });

        setResult(data);
        form.reset(form_);
      },
    );

  const nameOf = (id: string) =>
    employees.find((employee) => employee.id === id)?.name ?? "—";

  if (result) {
    return (
      <Sheet
        open
        onOpenChange={onOpenChange}
      >
        <SheetContent
          size="md"
          title={t("schedule.bulk.resultTitle")}
          closeLabel={t("reject.cancel")}
        >
          <SheetBody className="space-y-4">
            <InfoBanner
              tone={result.skipped.length > 0 ? "warning" : "success"}
              icon={result.skipped.length > 0 ? <TriangleAlert /> : <CircleCheck />}
              title={t("schedule.bulk.created", {
                count: result.created,
              })}
              description={
                result.skipped.length > 0
                  ? t("schedule.bulk.skipped", {
                      count: result.skipped.length,
                    })
                  : undefined
              }
            />
            {result.skipped.length > 0 && (
              <ul className="divide-y divide-table-divider rounded-card border border-border">
                {result.skipped.map(
                  (row) => (
                    <li
                      key={`${row.employee_id}:${row.work_date}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 type-body-sm"
                    >
                      <span className="font-medium text-fg">
                        {nameOf(row.employee_id)}
                        <span className="ms-2 type-caption text-fg-secondary">
                          {formatDay(row.work_date, locale, {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      </span>
                      <span className="type-caption text-warning">
                        {tErrors(`server.${row.code}`, {
                          defaultValue: row.code,
                        })}
                      </span>
                    </li>
                  ),
                )}
              </ul>
            )}
          </SheetBody>
          <SheetFooter>
            <Button
              onClick={() =>
                onOpenChange(false)
              }
            >
              {t("schedule.bulk.done")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("schedule.bulk.title")}
      description={t(
        "schedule.bulk.description",
        {
          max: MAX_RANGE_DAYS,
        },
      )}
      submitLabel={t("schedule.bulk.submit", {
        count: estimate,
      })}
      submitDisabled={estimate === 0}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <Controller
        control={form.control}
        name="templateId"
        render={({ field }) => (
          <FormField
            id="bulk-template"
            label={t("schedule.fields.template")}
            required
            error={fieldErrorText(
              errors.templateId,
              t,
            )}
          >
            <Select
              aria-label={t(
                "schedule.fields.template",
              )}
              dir={i18n.dir()}
              value={field.value || undefined}
              placeholder={t("schedule.fields.templatePlaceholder")}
              onValueChange={(next) =>
                field.onChange(next ?? "")
              }
              options={templates.map(
                (entry) => ({
                  value: entry.id,
                  label: templateLabel(entry),
                }),
              )}
            />
          </FormField>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="bulk-from"
          label={t("filters.from")}
          required
          error={fieldErrorText(
            errors.from,
            t,
          )}
        >
          <Input
            id="bulk-from"
            type="date"
            isInvalid={Boolean(
              errors.from,
            )}
            {...form.register(
              "from",
            )}
          />
        </FormField>
        <FormField
          id="bulk-to"
          label={t("filters.to")}
          required
          error={fieldErrorText(
            errors.to,
            t,
          )}
        >
          <Input
            id="bulk-to"
            type="date"
            min={values.from}
            isInvalid={Boolean(
              errors.to,
            )}
            {...form.register(
              "to",
            )}
          />
        </FormField>
      </div>

      <Controller
        control={form.control}
        name="employeeIds"
        render={({ field }) => (
          <div className="space-y-1.5">
            <p className="type-label text-fg">
              {t("schedule.fields.employees")}
              <span
                aria-hidden="true"
                className="text-danger"
              >
                {" "}*
              </span>
            </p>
            <CheckboxList
              aria-label={t(
                "schedule.fields.employees",
              )}
              value={field.value}
              onValueChange={field.onChange}
              selectAllLabel={t("schedule.bulk.selectAll")}
              isInvalid={Boolean(
                errors.employeeIds,
              )}
              className="max-h-64 overflow-y-auto"
              options={employees.map(
                (employee) => ({
                  value: employee.id,
                  label: employee.name,
                  hint: employee.code,
                }),
              )}
            />
            {errors.employeeIds && (
              <p className="type-caption text-danger">
                {fieldErrorText(
                  errors.employeeIds as never,
                  t,
                )}
              </p>
            )}
          </div>
        )}
      />

      {template && (
        <InfoBanner
          tone="neutral"
          title={t("schedule.bulk.estimate", {
            count: estimate,
          })}
          description={t("schedule.bulk.estimateHint")}
        />
      )}
    </FormSheet>
  );
}
