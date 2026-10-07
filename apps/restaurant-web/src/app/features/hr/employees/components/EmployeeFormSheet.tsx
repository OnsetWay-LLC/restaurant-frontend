import {
  useMemo,
  type ReactNode,
} from "react";

import {
  Briefcase,
  Landmark,
  UserRound,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  countryOptions,
  currencyOptions,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Combobox,
  FormField,
  Input,
  Select,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  HR,
} from "../../hr-permissions";

import {
  sortPositions,
} from "../../positions/position-logic";

import {
  useAllPositions,
} from "../../positions/positions.queries";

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
  buildEmployeePatch,
  employeeFormSchema,
  employeeToForm,
  NEW_EMPLOYEE,
  normalizeIban,
  toCreateEmployeeRequest,
  type EmployeeFormValues,
} from "../employee-logic";

import {
  useCreateEmployee,
  useUpdateEmployee,
} from "../employees.queries";

import {
  ATTENDANCE_METHODS,
  GENDERS,
  type Employee,
} from "../employees.types";

/*
 * ==========================================
 * NEW / EDIT EMPLOYEE
 * ==========================================
 *
 * POST /hr/employees (hr.employee.create, §3)
 * PATCH /hr/employees/:id (hr.employee.update,
 * §6 — only what changed).
 *
 *  Personal   name*, national ID* (unique),
 *             birth date, gender, nationality,
 *             photo link
 *  Work       branch* (active ones), hire
 *             date*, attendance method,
 *             position (active ones, §4)
 *  Pay        base salary (≥ 0, 4 decimals;
 *             empty = 0), currency (empty =
 *             the branch's), social security
 *             (on by default), bank, IBAN
 *             (checked here, saved without
 *             spaces)
 *
 * The employee code (EMP-00001) is made by
 * the server and never typed. Status changes
 * live on the profile (End employment…).
 *
 * Mounted per opening.
 */
export function EmployeeFormSheet({
  employee,
  onOpenChange,
  onSaved,
}: {
  employee?: Employee;
  onOpenChange: (open: boolean) => void;
  onSaved?: (employee: Employee) => void;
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

  const {
    branches,
    selectedBranchId,
  } =
    useBranchContext();

  const canViewPositions =
    useCan(HR.positionView);

  const positionsQuery =
    useAllPositions(
      canViewPositions,
    );

  const create =
    useCreateEmployee();

  const update =
    useUpdateEmployee(
      employee?.id ?? "",
    );

  const isEdit =
    Boolean(employee);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<EmployeeFormValues>({
      schema:
        employeeFormSchema,
      defaultValues: employee
        ? employeeToForm(employee)
        : {
            ...NEW_EMPLOYEE,
            hireDate: todayDay(),
            branchId:
              branches.some(
                (branch) =>
                  branch.id ===
                  selectedBranchId,
              )
                ? (selectedBranchId ?? "")
                : branches.length === 1
                  ? branches[0].id
                  : "",
          },
      fieldCodes: {
        DUPLICATE_NATIONAL_ID:
          "nationalId",
        BRANCH_NOT_FOUND:
          "branchId",
        SCOPE_OUT_OF_BOUNDS:
          "branchId",
        POSITION_NOT_FOUND:
          "positionId",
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
    }) as EmployeeFormValues;

  const countries =
    useMemo(
      () =>
        countryOptions(locale),
      [locale],
    );

  const currencies =
    useMemo(
      () =>
        currencyOptions(locale),
      [locale],
    );

  const branchCurrency =
    branches.find(
      (branch) =>
        branch.id ===
        values.branchId,
    )?.currencyCode;

  const changed =
    !employee ||
    Object.keys(
      buildEmployeePatch(
        employee,
        values,
      ),
    ).length > 0;

  const onSubmit =
    submit(
      async (form_) => {
        if (employee) {
          const patch =
            buildEmployeePatch(
              employee,
              form_,
            );

          const saved =
            Object.keys(patch)
              .length > 0
              ? await update.mutateAsync(
                  patch,
                )
              : employee;

          toast.success(
            t("employees.form.updated", {
              name: saved.fullName,
            }),
          );

          onSaved?.(saved);
          onOpenChange(false);

          return;
        }

        const saved =
          await create.mutateAsync(
            toCreateEmployeeRequest(
              form_,
            ),
          );

        toast.success(
          t("employees.form.created", {
            name: saved.fullName,
            code: saved.code,
          }),
        );

        onSaved?.(saved);
        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={
        isEdit
          ? t("employees.form.editTitle", {
              name: employee?.fullName,
            })
          : t("employees.form.newTitle")
      }
      description={
        isEdit
          ? t("employees.form.editDescription")
          : t("employees.form.newDescription")
      }
      submitLabel={
        isEdit
          ? t("employees.form.save")
          : t("employees.form.create")
      }
      submitDisabled={!changed}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="lg"
    >
      {/* ---------- personal ---------- */}
      <Section
        icon={<UserRound />}
        title={t("employees.form.sections.personal")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="employee-name"
            label={t("employees.fields.fullName")}
            required
            error={fieldErrorText(
              errors.fullName,
              t,
            )}
            className="sm:col-span-2"
          >
            <Input
              id="employee-name"
              autoComplete="off"
              maxLength={200}
              isInvalid={Boolean(
                errors.fullName,
              )}
              {...form.register(
                "fullName",
              )}
            />
          </FormField>

          <FormField
            id="employee-national-id"
            label={t("employees.fields.nationalId")}
            required
            description={t(
              "employees.form.nationalIdHint",
            )}
            error={fieldErrorText(
              errors.nationalId,
              t,
            )}
          >
            <Input
              id="employee-national-id"
              dir="ltr"
              autoComplete="off"
              maxLength={50}
              isInvalid={Boolean(
                errors.nationalId,
              )}
              {...form.register(
                "nationalId",
              )}
            />
          </FormField>

          <FormField
            id="employee-birth"
            label={t("employees.fields.dateOfBirth")}
            error={fieldErrorText(
              errors.dateOfBirth,
              t,
            )}
          >
            <Input
              id="employee-birth"
              type="date"
              max={
                values.hireDate ||
                undefined
              }
              isInvalid={Boolean(
                errors.dateOfBirth,
              )}
              {...form.register(
                "dateOfBirth",
              )}
            />
          </FormField>

          <Controller
            control={form.control}
            name="gender"
            render={({ field }) => (
              <FormField
                id="employee-gender"
                label={t("employees.fields.gender")}
              >
                <Select
                  aria-label={t(
                    "employees.fields.gender",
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
                        : next,
                    )
                  }
                  options={[
                    {
                      value: "none",
                      label: t(
                        "employees.form.notSaid",
                      ),
                    },
                    ...GENDERS.map(
                      (gender) => ({
                        value: gender,
                        label: t(
                          `employees.gender.${gender}`,
                        ),
                      }),
                    ),
                  ]}
                />
              </FormField>
            )}
          />

          <Controller
            control={form.control}
            name="nationality"
            render={({ field }) => (
              <FormField
                id="employee-nationality"
                label={t("employees.fields.nationality")}
              >
                <Combobox
                  id="employee-nationality"
                  value={field.value}
                  onValueChange={
                    field.onChange
                  }
                  onBlur={field.onBlur}
                  options={[
                    {
                      value: "",
                      label: t(
                        "employees.form.notSaid",
                      ),
                    },
                    ...countries,
                  ]}
                  placeholder={t(
                    "employees.form.nationalityPlaceholder",
                  )}
                  emptyLabel={t(
                    "employees.form.noMatches",
                  )}
                />
              </FormField>
            )}
          />

          <FormField
            id="employee-photo"
            label={t("employees.fields.photoUrl")}
            description={t(
              "employees.form.photoHint",
            )}
            error={fieldErrorText(
              errors.photoUrl,
              t,
            )}
            className="sm:col-span-2"
          >
            <Input
              id="employee-photo"
              type="url"
              dir="ltr"
              autoComplete="off"
              placeholder="https://"
              isInvalid={Boolean(
                errors.photoUrl,
              )}
              {...form.register(
                "photoUrl",
              )}
            />
          </FormField>
        </div>
      </Section>

      {/* ---------- work ---------- */}
      <Section
        icon={<Briefcase />}
        title={t("employees.form.sections.work")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="branchId"
            render={({ field }) => (
              <FormField
                id="employee-branch"
                label={t("employees.fields.branch")}
                required
                description={
                  isEdit
                    ? t("employees.form.branchMoveHint")
                    : undefined
                }
                error={fieldErrorText(
                  errors.branchId,
                  t,
                )}
              >
                <Combobox
                  id="employee-branch"
                  value={field.value}
                  onValueChange={
                    field.onChange
                  }
                  onBlur={field.onBlur}
                  isInvalid={Boolean(
                    errors.branchId,
                  )}
                  options={branches.map(
                    (branch) => ({
                      value: branch.id,
                      label: branch.name,
                    }),
                  )}
                  placeholder={t(
                    "employees.form.branchPlaceholder",
                  )}
                  emptyLabel={t(
                    "employees.form.noMatches",
                  )}
                />
              </FormField>
            )}
          />

          {canViewPositions && (
            <Controller
              control={form.control}
              name="positionId"
              render={({ field }) => (
                <FormField
                  id="employee-position"
                  label={t("employees.fields.position")}
                  description={t(
                    positionsQuery.isSuccess &&
                      !positionsQuery.data.some(
                        (position) => position.active,
                      )
                      ? "employees.form.noPositionsYet"
                      : "employees.form.positionHint",
                  )}
                  error={fieldErrorText(
                    errors.positionId,
                    t,
                  )}
                >
                  <Select
                    aria-label={t(
                      "employees.fields.position",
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
                          "employees.form.noPosition",
                        ),
                      },
                      ...sortPositions(
                        (positionsQuery.data ?? []).filter(
                          (position) =>
                            position.active ||
                            position.id ===
                              field.value,
                        ),
                        locale,
                      ).map(
                        (position) => ({
                          value: position.id,
                          label: position.title,
                        }),
                      ),
                    ]}
                  />
                </FormField>
              )}
            />
          )}

          <FormField
            id="employee-hire"
            label={t("employees.fields.hireDate")}
            required
            error={fieldErrorText(
              errors.hireDate,
              t,
            )}
          >
            <Input
              id="employee-hire"
              type="date"
              isInvalid={Boolean(
                errors.hireDate,
              )}
              {...form.register(
                "hireDate",
              )}
            />
          </FormField>

          <Controller
            control={form.control}
            name="attendanceMethod"
            render={({ field }) => (
              <FormField
                id="employee-attendance"
                label={t("employees.fields.attendanceMethod")}
              >
                <Select
                  aria-label={t(
                    "employees.fields.attendanceMethod",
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
                        : next,
                    )
                  }
                  options={[
                    {
                      value: "none",
                      label: t(
                        "employees.attendance.none",
                      ),
                    },
                    ...ATTENDANCE_METHODS.map(
                      (method) => ({
                        value: method,
                        label: t(
                          `employees.attendance.${method}`,
                        ),
                      }),
                    ),
                  ]}
                />
              </FormField>
            )}
          />

        </div>
      </Section>

      {/* ---------- pay ---------- */}
      <Section
        icon={<Landmark />}
        title={t("employees.form.sections.pay")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="employee-salary"
            label={t("employees.fields.baseSalary")}
            description={t(
              "employees.form.salaryHint",
            )}
            error={fieldErrorText(
              errors.baseSalary,
              t,
            )}
          >
            <Input
              id="employee-salary"
              inputMode="decimal"
              dir="ltr"
              autoComplete="off"
              placeholder="0"
              className="tabular-nums"
              isInvalid={Boolean(
                errors.baseSalary,
              )}
              {...form.register(
                "baseSalary",
              )}
            />
          </FormField>

          <Controller
            control={form.control}
            name="currencyCode"
            render={({ field }) => (
              <FormField
                id="employee-currency"
                label={t("employees.fields.currency")}
                description={
                  branchCurrency
                    ? t("employees.form.currencyHint", {
                        currency:
                          branchCurrency,
                      })
                    : undefined
                }
              >
                <Combobox
                  id="employee-currency"
                  value={field.value}
                  onValueChange={
                    field.onChange
                  }
                  onBlur={field.onBlur}
                  options={[
                    {
                      value: "",
                      label: t(
                        "employees.form.branchCurrency",
                      ),
                    },
                    ...currencies,
                  ]}
                  placeholder={t(
                    "employees.form.branchCurrency",
                  )}
                  emptyLabel={t(
                    "employees.form.noMatches",
                  )}
                />
              </FormField>
            )}
          />

          <Controller
            control={form.control}
            name="socialSecurity"
            render={({ field }) => (
              <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3.5 sm:col-span-2">
                <span>
                  <span className="block type-body-sm font-medium text-fg">
                    {t("employees.fields.socialSecurity")}
                  </span>
                  <span className="block type-caption text-fg-secondary">
                    {field.value
                      ? t("employees.form.socialOn")
                      : t("employees.form.socialOff")}
                  </span>
                </span>
                <Switch
                  checked={field.value}
                  onCheckedChange={
                    field.onChange
                  }
                />
              </label>
            )}
          />

          <FormField
            id="employee-bank"
            label={t("employees.fields.bankName")}
            error={fieldErrorText(
              errors.bankName,
              t,
            )}
          >
            <Input
              id="employee-bank"
              autoComplete="off"
              maxLength={100}
              {...form.register(
                "bankName",
              )}
            />
          </FormField>

          <Controller
            control={form.control}
            name="bankIban"
            render={({ field }) => (
              <FormField
                id="employee-iban"
                label={t("employees.fields.iban")}
                description={t(
                  "employees.form.ibanHint",
                )}
                error={fieldErrorText(
                  errors.bankIban,
                  t,
                )}
              >
                <Input
                  id="employee-iban"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono uppercase"
                  placeholder="JO94 CBJO 0010 …"
                  isInvalid={Boolean(
                    errors.bankIban,
                  )}
                  value={field.value}
                  onChange={(event) =>
                    field.onChange(
                      event.target.value.toUpperCase(),
                    )
                  }
                  onBlur={() => {
                    field.onChange(
                      normalizeIban(
                        field.value,
                      ),
                    );
                    field.onBlur();
                  }}
                />
              </FormField>
            )}
          />
        </div>
      </Section>
    </FormSheet>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 type-body-sm font-semibold text-fg [&>svg]:size-4 [&>svg]:text-brand-primary">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}
