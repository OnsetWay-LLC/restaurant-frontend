import {
  useMemo,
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
  Input,
  Select,
  toast,
} from "@onsetway/ui";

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
  sortDepartments,
} from "../../departments/department-logic";

import type {
  Department,
} from "../../departments/departments.types";

import {
  buildPositionPatch,
  GRADE_MAX,
  positionFormSchema,
  positionToForm,
  reportsToOptions,
  sortPositions,
  toCreatePositionRequest,
  type PositionFormValues,
} from "../position-logic";

import {
  useCreatePosition,
  useUpdatePosition,
} from "../positions.queries";

import type {
  Position,
} from "../positions.types";

/*
 * ==========================================
 * ADD / EDIT A POSITION
 * ==========================================
 *
 * POST  /hr/positions        hr.position.create
 * PATCH /hr/positions/:id    hr.position.update
 * (v1.0 §3)
 *
 * - Title (e.g. Branch Manager, Head Chef)
 * - Department (optional)
 * - Reports to: another active position —
 *   never itself or one below it
 * - Grade (optional, 0 = top)
 *
 * Mounted per opening.
 */
export function PositionFormSheet({
  position,
  positions,
  departments,
  defaults,
  onOpenChange,
}: {
  position: Position | null;
  positions: readonly Position[];
  departments: readonly Department[];
  defaults?: Partial<PositionFormValues>;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const create =
    useCreatePosition();

  const update =
    useUpdatePosition();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<PositionFormValues>({
      schema:
        positionFormSchema,
      defaultValues:
        positionToForm(
          position,
          defaults,
        ),
      fieldCodes: {
        CIRCULAR_HIERARCHY:
          "reportsToId",
        PARENT_POSITION_NOT_FOUND:
          "reportsToId",
        DEPARTMENT_NOT_FOUND:
          "departmentId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const parents =
    useMemo(
      () =>
        sortPositions(
          reportsToOptions(
            positions,
            position?.id ?? null,
          ),
          locale,
        ),
      [positions, position, locale],
    );

  const onSubmit =
    submit(
      async (form_) => {
        if (position) {
          const patch =
            buildPositionPatch(
              position,
              form_,
            );

          if (Object.keys(patch).length > 0) {
            await update.mutateAsync({
              positionId: position.id,
              body: patch,
            });
          }
        } else {
          await create.mutateAsync(
            toCreatePositionRequest(
              form_,
            ),
          );
        }

        toast.success(
          t(
            position
              ? "positions.form.updated"
              : "positions.form.created",
            {
              title: form_.title.trim(),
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
        position
          ? "positions.form.editTitle"
          : "positions.form.newTitle",
      )}
      description={t(
        "positions.form.description",
      )}
      submitLabel={t(
        position
          ? "positions.form.save"
          : "positions.form.create",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <FormField
        id="position-title"
        label={t("positions.fields.title")}
        required
        error={fieldErrorText(
          errors.title,
          t,
        )}
      >
        <Input
          id="position-title"
          maxLength={100}
          placeholder={t(
            "positions.form.titlePlaceholder",
          )}
          isInvalid={Boolean(
            errors.title,
          )}
          {...form.register(
            "title",
          )}
        />
      </FormField>

      <Controller
        control={form.control}
        name="reportsToId"
        render={({ field }) => (
          <FormField
            id="position-reports-to"
            label={t("positions.fields.reportsTo")}
            description={t(
              "positions.form.reportsToHint",
            )}
            error={fieldErrorText(
              errors.reportsToId,
              t,
            )}
          >
            <Select
              aria-label={t(
                "positions.fields.reportsTo",
              )}
              dir={i18n.dir()}
              value={
                field.value ||
                "none"
              }
              onValueChange={(next) =>
                field.onChange(
                  next === "none"
                    ? ""
                    : (next ?? ""),
                )
              }
              options={[
                {
                  value: "none",
                  label: t(
                    "positions.form.top",
                  ),
                },
                ...parents.map(
                  (entry) => ({
                    value: entry.id,
                    label: entry.title,
                  }),
                ),
              ]}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="departmentId"
        render={({ field }) => (
          <FormField
            id="position-department"
            label={t("positions.fields.department")}
            error={fieldErrorText(
              errors.departmentId,
              t,
            )}
          >
            <Select
              aria-label={t(
                "positions.fields.department",
              )}
              dir={i18n.dir()}
              value={
                field.value ||
                "none"
              }
              onValueChange={(next) =>
                field.onChange(
                  next === "none"
                    ? ""
                    : (next ?? ""),
                )
              }
              options={[
                {
                  value: "none",
                  label: t(
                    "positions.form.noDepartment",
                  ),
                },
                ...sortDepartments(
                  departments,
                  locale,
                ).map(
                  (department) => ({
                    value: department.id,
                    label: department.name,
                  }),
                ),
              ]}
            />
          </FormField>
        )}
      />

      <FormField
        id="position-grade"
        label={t("positions.fields.grade")}
        description={t(
          "positions.form.gradeHint",
          {
            max: GRADE_MAX,
          },
        )}
        error={fieldErrorText(
          errors.gradeLevel,
          t,
        )}
      >
        <Input
          id="position-grade"
          inputMode="numeric"
          dir="ltr"
          className="w-28 tabular-nums"
          isInvalid={Boolean(
            errors.gradeLevel,
          )}
          {...form.register(
            "gradeLevel",
          )}
        />
      </FormField>
    </FormSheet>
  );
}
