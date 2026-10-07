import {
  useMemo,
  useState,
} from "react";

import {
  X,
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
  IconButton,
  Input,
  Select,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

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

import {
  buildDepartmentPatch,
  departmentFormSchema,
  departmentToForm,
  parentOptions,
  sortDepartments,
  toCreateDepartmentRequest,
  WHOLE_RESTAURANT,
  type DepartmentFormValues,
} from "../department-logic";

import {
  useCreateDepartment,
  useUpdateDepartment,
} from "../departments.queries";

import type {
  Department,
} from "../departments.types";

/*
 * ==========================================
 * ADD / EDIT A DEPARTMENT
 * ==========================================
 *
 * POST  /org/departments
 * PATCH /org/departments/:id (only what
 *       changed; null clears)
 * (org.department.manage, v1.0 §2)
 *
 * - Name (unique at the same level)
 * - Branch: the whole restaurant, or one
 *   branch
 * - Under: a parent department of the same
 *   branch or of the whole restaurant (never
 *   itself or one below it)
 * - Manager: an employee (optional)
 *
 * Mounted per opening.
 */
export function DepartmentFormSheet({
  department,
  departments,
  defaults,
  onOpenChange,
}: {
  department: Department | null;
  departments: readonly Department[];
  defaults?: Partial<DepartmentFormValues>;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const {
    branches,
  } =
    useBranchContext();

  const create =
    useCreateDepartment();

  const update =
    useUpdateDepartment(
      department?.id ?? "",
    );

  const [
    managerName,
    setManagerName,
  ] =
    useState<string | null>(
      department?.managerName ?? null,
    );

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<DepartmentFormValues>({
      schema:
        departmentFormSchema,
      defaultValues:
        departmentToForm(
          department,
          defaults,
        ),
      fieldCodes: {
        DEPARTMENT_NAME_DUPLICATE:
          "name",
        PARENT_BRANCH_MISMATCH:
          "parentId",
        CHILD_BRANCH_MISMATCH:
          "branchId",
        CIRCULAR_HIERARCHY:
          "parentId",
        PARENT_DEPARTMENT_NOT_FOUND:
          "parentId",
        BRANCH_NOT_FOUND:
          "branchId",
        MANAGER_NOT_FOUND:
          "managerId",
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
      control:
        form.control,
    }) as DepartmentFormValues;

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const parents =
    useMemo(
      () =>
        sortDepartments(
          parentOptions(
            departments,
            values.branchId,
            department?.id ?? null,
          ),
          locale,
        ),
      [departments, values.branchId, department, locale],
    );

  const onSubmit =
    submit(
      async (form_) => {
        if (department) {
          const patch =
            buildDepartmentPatch(
              department,
              form_,
            );

          if (Object.keys(patch).length > 0) {
            await update.mutateAsync(
              patch,
            );
          }
        } else {
          await create.mutateAsync(
            toCreateDepartmentRequest(
              form_,
            ),
          );
        }

        toast.success(
          t(
            department
              ? "departments.form.updated"
              : "departments.form.created",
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
        department
          ? "departments.form.editTitle"
          : "departments.form.newTitle",
      )}
      description={t(
        "departments.form.description",
      )}
      submitLabel={t(
        department
          ? "departments.form.save"
          : "departments.form.create",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <FormField
        id="department-name"
        label={t("departments.fields.name")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="department-name"
          maxLength={100}
          placeholder={t(
            "departments.form.namePlaceholder",
          )}
          isInvalid={Boolean(
            errors.name,
          )}
          {...form.register(
            "name",
          )}
        />
      </FormField>

      <Controller
        control={form.control}
        name="branchId"
        render={({ field }) => (
          <FormField
            id="department-branch"
            label={t("departments.fields.branch")}
            description={t(
              "departments.form.branchHint",
            )}
            error={fieldErrorText(
              errors.branchId,
              t,
            )}
          >
            <Select
              aria-label={t(
                "departments.fields.branch",
              )}
              dir={i18n.dir()}
              value={
                field.value ||
                "whole"
              }
              onValueChange={(next) => {
                const branch =
                  next === "whole"
                    ? WHOLE_RESTAURANT
                    : (next ?? "");

                field.onChange(branch);

                /*
                 * A parent from another branch
                 * no longer fits.
                 */
                const parent =
                  departments.find(
                    (entry) =>
                      entry.id ===
                      form.getValues("parentId"),
                  );

                if (
                  parent &&
                  parent.branchId !== null &&
                  parent.branchId !== (branch || null)
                ) {
                  form.setValue(
                    "parentId",
                    "",
                  );
                }
              }}
              options={[
                {
                  value: "whole",
                  label: t(
                    "departments.wholeRestaurant",
                  ),
                },
                ...branches.map(
                  (branch) => ({
                    value: branch.id,
                    label: branch.name,
                  }),
                ),
              ]}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="parentId"
        render={({ field }) => (
          <FormField
            id="department-parent"
            label={t("departments.fields.parent")}
            description={t(
              "departments.form.parentHint",
            )}
            error={fieldErrorText(
              errors.parentId,
              t,
            )}
          >
            <Select
              aria-label={t(
                "departments.fields.parent",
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
                    "departments.form.topLevel",
                  ),
                },
                ...parents.map(
                  (entry) => ({
                    value: entry.id,
                    label: entry.name,
                  }),
                ),
              ]}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="managerId"
        render={({ field }) => (
          <FormField
            id="department-manager"
            label={t("departments.fields.manager")}
            description={t(
              "departments.form.managerHint",
            )}
            error={fieldErrorText(
              errors.managerId,
              t,
            )}
          >
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <EmployeePicker
                  id="department-manager"
                  value={field.value}
                  selectedLabel={managerName}
                  branchId={
                    values.branchId ||
                    null
                  }
                  isInvalid={Boolean(
                    errors.managerId,
                  )}
                  onChange={(next, name) => {
                    field.onChange(next);
                    setManagerName(name);
                  }}
                />
              </div>
              {field.value && (
                <IconButton
                  variant="ghost"
                  size="sm"
                  icon={<X />}
                  aria-label={t(
                    "departments.form.clearManager",
                  )}
                  onClick={() => {
                    field.onChange("");
                    setManagerName(null);
                  }}
                />
              )}
            </div>
          </FormField>
        )}
      />
    </FormSheet>
  );
}
