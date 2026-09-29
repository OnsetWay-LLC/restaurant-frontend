import {
  useEffect,
  useMemo,
} from "react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  Select,
  SelectableCardGroup,
  Switch,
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
  LocaleFields,
} from "../../components/LocaleFields";

import {
  branchFormSchema,
  branchFormValues,
  buildBranchPatch,
  generateBranchCode,
  isBranchNameTaken,
  newBranchValues,
  orderBranchTree,
  parentCandidates,
  type BranchFormValues,
} from "../branch-logic";

import {
  useCreateBranch,
  useUpdateBranch,
} from "../branches.queries";

import {
  CONTRACT_TYPES,
  type Branch,
} from "../branches.types";

/*
 * Radix Select items can't use "".
 */
const NO_PARENT = "__none__";

/*
 * ==========================================
 * NEW / EDIT BRANCH
 * ==========================================
 *
 * Create: POST /organization/branches
 *   (org.branch.create, tenant scope, §12)
 * Edit:   PATCH /organization/branches/:id
 *   (org.branch.update, branch scope, §18)
 *
 * - people only name the branch: the code
 *   the contract needs is made here and never
 *   shown; if it's taken we retry with a
 *   random tail (twice)
 * - two branches can't share a name
 * - country / currency / time zone start from
 *   the restaurant profile
 * - "Head office": only one per restaurant
 *   and never under a parent (the switch is
 *   off when one exists already)
 * - parent and head office are fixed after
 *   creation (not in the PATCH contract):
 *   shown read-only when editing
 * - edit sends only what changed; Save is off
 *   until something changes (BRANCH_UPDATE_EMPTY)
 */
export function BranchFormSheet({
  open,
  onOpenChange,
  branch,
  branches,
  defaults,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /*
   * null = new branch.
   */
  branch: Branch | null;

  /*
   * Every branch we know (names, parents,
   * head office).
   */
  branches: readonly Branch[];

  /*
   * From the restaurant profile.
   */
  defaults: {
    countryCode?: string;
    currencyCode?: string;
    timezone?: string;
  };
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/organization",
    );

  const isEdit =
    branch !== null;

  const createBranch =
    useCreateBranch();

  const updateBranch =
    useUpdateBranch(
      branch?.id ?? "",
    );

  const initial =
    useMemo(
      () =>
        branch
          ? branchFormValues(branch)
          : newBranchValues(defaults),
      [branch, defaults],
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<BranchFormValues>({
      schema:
        branchFormSchema,
      defaultValues:
        initial,
      fieldCodes: {
        HEAD_OFFICE_ALREADY_EXISTS:
          "isHeadOffice",
        INVALID_HEAD_OFFICE_PARENT:
          "parentBranchId",
        INVALID_PARENT_BRANCH:
          "parentBranchId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  useEffect(() => {
    if (open) {
      form.reset(initial);
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, branch?.id]);

  const watched =
    useWatch({
      control:
        form.control,
    }) as BranchFormValues;

  const headOffice =
    branches.find(
      (item) =>
        item.isHeadOffice,
    );

  const parentOptions =
    useMemo(
      () =>
        orderBranchTree(
          parentCandidates(
            branches,
          ),
          i18n.resolvedLanguage,
        ),
      [branches],
    );

  const parentName =
    branch?.parentBranchId
      ? (branches.find(
          (item) =>
            item.id ===
            branch.parentBranchId,
        )?.name ??
        t("branches.form.unknownParent"))
      : null;

  const changed =
    !isEdit ||
    Object.keys(
      buildBranchPatch(
        branch,
        {
          ...initial,
          ...watched,
        },
      ),
    ).length > 0;

  const onSubmit =
    submit(
      async (values) => {
        const name =
          values.name.trim();

        if (
          isBranchNameTaken(
            branches,
            name,
            branch?.id,
          )
        ) {
          form.setError(
            "name",
            {
              type: "server",
              message: t(
                "form.errors.nameTaken",
              ),
            },
            {
              shouldFocus: true,
            },
          );

          return;
        }

        if (branch) {
          const patch =
            buildBranchPatch(
              branch,
              values,
            );

          if (
            Object.keys(patch)
              .length > 0
          ) {
            await updateBranch.mutateAsync(
              patch,
            );
          }

          toast.success(
            t("branches.form.saved", {
              name,
            }),
          );
        } else {
          await createWithFreshCode(
            values,
            name,
          );

          toast.success(
            t("branches.form.created", {
              name,
            }),
          );
        }

        onOpenChange(false);
      },
    );

  /*
   * The hidden code must be unique: when
   * the server says it's taken, try again
   * with a random tail (twice at most).
   */
  async function createWithFreshCode(
    values: BranchFormValues,
    name: string,
  ) {
    for (
      let attempt = 0;
      ;
      attempt += 1
    ) {
      try {
        return await createBranch.mutateAsync({
          parent_branch_id:
            values.isHeadOffice ||
            !values.parentBranchId
              ? null
              : values.parentBranchId,
          code:
            generateBranchCode(
              name,
              attempt,
            ),
          name,
          contract_type:
            values.contractType,
          is_head_office:
            values.isHeadOffice,
          currency_code:
            values.currencyCode,
          timezone_code:
            values.timezoneCode,
          country_code:
            values.countryCode,
        });
      } catch (error) {
        if (
          attempt < 2 &&
          toApiError(error).code ===
            "BRANCH_CODE_ALREADY_EXISTS"
        ) {
          continue;
        }

        throw error;
      }
    }
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        isEdit
          ? t("branches.form.editTitle", {
              name: branch.name,
            })
          : t("branches.form.createTitle")
      }
      description={
        isEdit
          ? undefined
          : t(
              "branches.form.createDescription",
            )
      }
      submitLabel={
        isEdit
          ? t("form.save")
          : t("branches.form.create")
      }
      submitDisabled={!changed}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="branch-name"
        label={t("fields.branchName")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="branch-name"
          autoComplete="off"
          maxLength={150}
          placeholder={t(
            "branches.form.namePlaceholder",
          )}
          {...form.register("name")}
        />
      </FormField>

      <Controller
        control={form.control}
        name="contractType"
        render={({ field }) => (
          <div className="grid gap-2">
            <p className="type-label font-medium text-fg">
              {t("fields.contractType")}
            </p>
            <SelectableCardGroup
              aria-label={t(
                "fields.contractType",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              options={CONTRACT_TYPES.map(
                (type) => ({
                  value: type,
                  title: t(
                    `contractTypes.${type}.label`,
                  ),
                  description: t(
                    `contractTypes.${type}.description`,
                  ),
                }),
              )}
            />
          </div>
        )}
      />

      {isEdit ? (
        <InfoBanner
          tone="neutral"
          title={
            branch.isHeadOffice
              ? t("branches.form.isHeadOffice")
              : parentName
                ? t(
                    "branches.form.underParent",
                    {
                      name: parentName,
                    },
                  )
                : t(
                    "branches.form.topLevel",
                  )
          }
          description={t(
            "branches.form.structureFixed",
          )}
        />
      ) : (
        <>
          <Controller
            control={form.control}
            name="isHeadOffice"
            render={({ field }) => (
              <div className="grid gap-2">
                <label
                  htmlFor="branch-head-office"
                  className={`
                    flex
                    items-start
                    justify-between
                    gap-4
                    rounded-card
                    border
                    p-4
                    ${
                      errors.isHeadOffice
                        ? "border-danger"
                        : "border-border"
                    }
                    ${
                      headOffice
                        ? "cursor-not-allowed opacity-70"
                        : "cursor-pointer"
                    }
                  `}
                >
                  <span>
                    <span className="block type-body-sm font-medium text-fg">
                      {t(
                        "fields.headOffice",
                      )}
                    </span>
                    <span className="mt-0.5 block type-caption text-fg-secondary">
                      {headOffice
                        ? t(
                            "branches.form.headOfficeTaken",
                            {
                              name: headOffice.name,
                            },
                          )
                        : t(
                            "branches.form.headOfficeHint",
                          )}
                    </span>
                  </span>

                  <Switch
                    id="branch-head-office"
                    checked={field.value}
                    disabled={Boolean(
                      headOffice,
                    )}
                    onCheckedChange={(checked) => {
                      field.onChange(
                        checked,
                      );

                      if (checked) {
                        form.setValue(
                          "parentBranchId",
                          "",
                        );
                      }
                    }}
                  />
                </label>

                {errors.isHeadOffice && (
                  <p
                    role="alert"
                    className="type-caption text-danger"
                  >
                    {fieldErrorText(
                      errors.isHeadOffice,
                      t,
                    )}
                  </p>
                )}
              </div>
            )}
          />

          {!watched.isHeadOffice && (
            <Controller
              control={form.control}
              name="parentBranchId"
              render={({ field }) => (
                <FormField
                  id="branch-parent"
                  label={`${t(
                    "fields.parentBranch",
                  )} (${t(
                    "form.optional",
                  )})`}
                  description={t(
                    "branches.form.parentHint",
                  )}
                  error={fieldErrorText(
                    errors.parentBranchId,
                    t,
                  )}
                >
                  <Select
                    aria-label={t(
                      "fields.parentBranch",
                    )}
                    dir={i18n.dir()}
                    value={
                      field.value ||
                      NO_PARENT
                    }
                    onValueChange={(value) =>
                      field.onChange(
                        value ===
                          NO_PARENT
                          ? ""
                          : value,
                      )
                    }
                    options={[
                      {
                        value:
                          NO_PARENT,
                        label: t(
                          "branches.form.noParent",
                        ),
                      },
                      ...parentOptions.map(
                        (row) => ({
                          value:
                            row.branch.id,
                          label: `${" ".repeat(
                            row.depth,
                          )}${row.branch.name}`,
                        }),
                      ),
                    ]}
                  />
                </FormField>
              )}
            />
          )}
        </>
      )}

      <LocaleFields
        control={
          form.control
        }
        idPrefix="branch"
        names={{
          country:
            "countryCode",
          currency:
            "currencyCode",
          timezone:
            "timezoneCode",
        }}
        errors={{
          country:
            errors.countryCode,
          currency:
            errors.currencyCode,
          timezone:
            errors.timezoneCode,
        }}
      />

      {!isEdit && (
        <p className="type-caption text-fg-muted">
          {t(
            "branches.form.localeFromRestaurant",
          )}
        </p>
      )}
    </FormSheet>
  );
}
