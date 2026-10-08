import {
  useMemo,
} from "react";

import {
  Plus,
  Trash2,
} from "lucide-react";

import {
  Controller,
  useFieldArray,
  useWatch,
  type FieldError,
} from "react-hook-form";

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
  SelectableCardGroup,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../../lib/calendar-day";

import {
  currencyDecimals,
  formatMoney,
} from "../../../../lib/money";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import type {
  Employee,
} from "../../employees/employees.types";

import {
  allowancesTotal,
  contractFormSchema,
  endDateRule,
  MAX_ALLOWANCES,
  mustStartAfter,
  NEW_CONTRACT,
  renewalDefaults,
  toCreateContractRequest,
  toRenewRequest,
  type ContractFormValues,
} from "../contract-logic";

import {
  useCreateContract,
  useRenewContract,
} from "../contracts.queries";

import {
  CONTRACT_TYPES,
  type Contract,
} from "../contracts.types";

/*
 * ==========================================
 * NEW / RENEW A CONTRACT
 * ==========================================
 *
 * POST /hr/employees/:id/contracts   hr.contract.create
 * POST /hr/contracts/:id/renew       hr.contract.update
 * (v1.0 §6)
 *
 * - Type (cards): permanent hides the end
 *   date; fixed term / probation need it;
 *   part time: optional
 * - Start (not before the hire date; a
 *   renewal starts after the old end)
 * - Base salary, allowances (name + amount,
 *   up to 20) with a live total, notes
 *
 * Renewal starts from the old contract (same
 * length, salary, allowances) and sends only
 * the start and what changed.
 *
 * Mounted per opening.
 */
export function ContractFormSheet({
  employee,
  renewing,
  currency,
  onOpenChange,
}: {
  employee: Employee;
  renewing: Contract | null;
  currency: string | null;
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
    useCreateContract(employee.id);

  const renew =
    useRenewContract();

  const schema =
    useMemo(
      () =>
        contractFormSchema({
          hireDate: employee.hireDate,
          mustStartAfter:
            renewing?.endDate ?? null,
        }),
      [employee.hireDate, renewing],
    );

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ContractFormValues>({
      schema,
      defaultValues: renewing
        ? renewalDefaults(renewing)
        : NEW_CONTRACT,
      fieldCodes: {
        END_DATE_REQUIRED:
          "endDate",
        END_DATE_NOT_ALLOWED:
          "endDate",
        INVALID_CONTRACT_DATES:
          "endDate",
        START_BEFORE_HIRE_DATE:
          "startDate",
        INVALID_ALLOWANCES:
          "allowances",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const rows =
    useFieldArray({
      control: form.control,
      name: "allowances",
    });

  const type =
    useWatch({
      control: form.control,
      name: "type",
    });

  const allowances =
    useWatch({
      control: form.control,
      name: "allowances",
    });

  const endRule =
    endDateRule(type);

  /*
   * Too many rows (zod) or INVALID_ALLOWANCES
   * (server): about the list, not one row.
   */
  const listError =
    fieldErrorText(
      errors.allowances?.root ??
        (errors.allowances?.message
          ? (errors.allowances as FieldError)
          : undefined),
      t,
    );

  const money = (value: string) =>
    `${formatMoney(
      value,
      locale,
      currencyDecimals(currency),
    )} ${currency ?? ""}`.trim();

  const onSubmit =
    submit(
      async (values) => {
        try {
          if (renewing) {
            await renew.mutateAsync({
              contractId: renewing.id,
              body: toRenewRequest(
                values,
                renewing,
              ),
            });
          } else {
            await create.mutateAsync(
              toCreateContractRequest(
                values,
              ),
            );
          }
        } catch (error) {
          /*
           * INVALID_RENEWAL_START says the day
           * it must start after.
           */
          const after =
            mustStartAfter(error);

          if (after) {
            form.setError(
              "startDate",
              {
                type: "server",
                message: t(
                  "contracts.form.mustStartAfter",
                  {
                    date: formatDay(
                      after,
                      locale,
                    ),
                  },
                ),
              },
              {
                shouldFocus: true,
              },
            );

            return;
          }

          throw error;
        }

        toast.success(
          t(
            renewing
              ? "contracts.form.renewed"
              : "contracts.form.created",
            {
              name: employee.fullName,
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
        renewing
          ? "contracts.form.renewTitle"
          : "contracts.form.newTitle",
      )}
      description={t(
        renewing
          ? "contracts.form.renewDescription"
          : "contracts.form.description",
        {
          name: employee.fullName,
        },
      )}
      submitLabel={t(
        renewing
          ? "contracts.form.renew"
          : "contracts.form.create",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <Controller
        control={form.control}
        name="type"
        render={({ field }) => (
          <fieldset className="space-y-2">
            <legend className="type-label text-fg">
              {t("contracts.fields.type")}
              <span
                aria-hidden="true"
                className="text-danger"
              >
                {" "}*
              </span>
            </legend>
            <SelectableCardGroup
              aria-label={t(
                "contracts.fields.type",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(next) => {
                field.onChange(next);

                if (
                  endDateRule(
                    next as Contract["type"],
                  ) === "hidden"
                ) {
                  form.setValue(
                    "endDate",
                    "",
                  );
                }
              }}
              className="grid gap-2 sm:grid-cols-2"
              options={CONTRACT_TYPES.map(
                (entry) => ({
                  value: entry,
                  title: t(
                    `contracts.types.${entry}`,
                  ),
                  description: t(
                    `contracts.typeHints.${entry}`,
                  ),
                }),
              )}
            />
          </fieldset>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="contract-start"
          label={t("contracts.fields.startDate")}
          required
          error={fieldErrorText(
            errors.startDate,
            t,
          )}
        >
          <Input
            id="contract-start"
            type="date"
            min={employee.hireDate}
            isInvalid={Boolean(
              errors.startDate,
            )}
            {...form.register(
              "startDate",
            )}
          />
        </FormField>

        {endRule !== "hidden" && (
          <FormField
            id="contract-end"
            label={t("contracts.fields.endDate")}
            required={endRule === "required"}
            description={
              endRule === "optional"
                ? t("contracts.form.endOptional")
                : undefined
            }
            error={fieldErrorText(
              errors.endDate,
              t,
            )}
          >
            <Input
              id="contract-end"
              type="date"
              isInvalid={Boolean(
                errors.endDate,
              )}
              {...form.register(
                "endDate",
              )}
            />
          </FormField>
        )}
      </div>

      <FormField
        id="contract-salary"
        label={t("contracts.fields.baseSalary")}
        required
        description={
          currency
            ? t("contracts.form.salaryHint", {
                currency,
              })
            : undefined
        }
        error={fieldErrorText(
          errors.baseSalary,
          t,
        )}
      >
        <Input
          id="contract-salary"
          inputMode="decimal"
          dir="ltr"
          className="tabular-nums sm:w-48"
          isInvalid={Boolean(
            errors.baseSalary,
          )}
          {...form.register(
            "baseSalary",
          )}
        />
      </FormField>

      <fieldset className="space-y-3">
        <legend className="type-label text-fg">
          {t("contracts.fields.allowances")}
        </legend>
        <p className="type-caption text-fg-secondary">
          {t("contracts.form.allowancesHint", {
            max: MAX_ALLOWANCES,
          })}
        </p>

        {rows.fields.map(
          (row, index) => {
            const rowErrors =
              errors.allowances?.[index];

            const message =
              fieldErrorText(
                rowErrors?.name,
                t,
              ) ??
              fieldErrorText(
                rowErrors?.amount,
                t,
              );

            return (
              <div
                key={row.id}
                className="space-y-1"
              >
                <div className="grid grid-cols-[minmax(0,1fr)_8rem_auto] items-center gap-2">
                  <Input
                    aria-label={t(
                      "contracts.form.allowanceNameLabel",
                      {
                        number: index + 1,
                      },
                    )}
                    maxLength={50}
                    placeholder={t(
                      "contracts.form.allowanceNamePlaceholder",
                    )}
                    isInvalid={Boolean(
                      rowErrors?.name,
                    )}
                    {...form.register(
                      `allowances.${index}.name`,
                    )}
                  />
                  <Input
                    aria-label={t(
                      "contracts.form.allowanceAmountLabel",
                      {
                        number: index + 1,
                      },
                    )}
                    inputMode="decimal"
                    dir="ltr"
                    placeholder="0"
                    className="tabular-nums"
                    isInvalid={Boolean(
                      rowErrors?.amount,
                    )}
                    {...form.register(
                      `allowances.${index}.amount`,
                    )}
                  />
                  <IconButton
                    variant="ghost"
                    aria-label={t(
                      "contracts.form.removeAllowance",
                      {
                        number: index + 1,
                      },
                    )}
                    icon={<Trash2 aria-hidden="true" />}
                    onClick={() =>
                      rows.remove(index)
                    }
                  />
                </div>
                {message && (
                  <p className="type-caption text-danger">
                    {message}
                  </p>
                )}
              </div>
            );
          },
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={
              rows.fields.length >=
              MAX_ALLOWANCES
            }
            onClick={() =>
              rows.append({
                name: "",
                amount: "",
              })
            }
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("contracts.form.addAllowance")}
          </Button>
          {rows.fields.length > 0 && (
            <p className="type-body-sm text-fg-secondary">
              {t("contracts.form.allowancesTotal")}{" "}
              <span className="font-semibold tabular-nums text-fg">
                {money(
                  allowancesTotal(
                    allowances,
                  ),
                )}
              </span>
            </p>
          )}
        </div>
        {listError && (
          <p className="type-caption text-danger">
            {listError}
          </p>
        )}
      </fieldset>

      <FormField
        id="contract-notes"
        label={t("contracts.fields.notes")}
        error={fieldErrorText(
          errors.notes,
          t,
        )}
      >
        <Textarea
          id="contract-notes"
          rows={2}
          maxLength={1000}
          {...form.register(
            "notes",
          )}
        />
      </FormField>

      <InfoBanner
        tone="info"
        title={t("contracts.form.salaryCopied")}
      />
    </FormSheet>
  );
}
