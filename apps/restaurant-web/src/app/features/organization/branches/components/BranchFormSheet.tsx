import {
  useEffect,
  useMemo,
  useState,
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
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  MapLinkField,
  Select,
  SelectableCardGroup,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  resolveMapLink,
  useMapLinkLabels,
} from "../../../../lib/map-link";

import {
  mapServerError,
} from "../../../../lib/server-errors";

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
  confirmContractTypeChange,
  CONTRACT_CHANGE_REASON_MAX,
  contractTypeChangeOf,
  COORDINATE_DECIMALS,
  coordinateText,
  coordinatesOf,
  generateBranchCode,
  isBranchNameTaken,
  newBranchValues,
  orderBranchTree,
  parentCandidates,
  REGISTRATION_MAX,
  type BranchFormValues,
  type ContractTypeChange,
} from "../branch-logic";

import {
  useCreateBranch,
  useUpdateBranch,
} from "../branches.queries";

import {
  CONTRACT_TYPES,
  type Branch,
  type UpdateBranchRequestDto,
} from "../branches.types";

import {
  useLinkRules,
} from "../../governance/governance-api";

import {
  linkAllowed,
  linkRuleProblem,
} from "../../governance/governance.logic";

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
 * - a new branch needs its tax number and
 *   commercial registration (both unique —
 *   weekly edits v2 §5); later changes live in
 *   the branch's tax settings
 * - map position: latitude + longitude
 *   together, or neither (DLV §1); a pasted
 *   Google Maps link fills both (short links
 *   via POST /geo/resolve-map-link, proposed
 *   in branch-map-link-2026-11-23.md). The
 *   link itself is not sent to the branch.
 * - O1 §1: changing the contract type of a
 *   branch with posted entries answers 409
 *   CONTRACT_TYPE_CHANGE_NEEDS_CONFIRMATION;
 *   a dialog asks for the reason and resends
 *   with the confirmation. A change that
 *   breaks the parent / child rules
 *   (CONTRACT_LINKING_RULE_VIOLATED) shows
 *   in the form's alert.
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

  /*
   * O1 §1: the patch waiting for a reason.
   */
  const [
    pendingChange,
    setPendingChange,
  ] =
    useState<{
      patch: UpdateBranchRequestDto;
      change: ContractTypeChange;
      name: string;
    } | null>(null);

  const mapLinkLabels =
    useMapLinkLabels();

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

  const schema =
    useMemo(
      () =>
        branchFormSchema(
          !isEdit,
        ),
      [isEdit],
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<BranchFormValues>({
      schema,
      defaultValues:
        initial,
      fieldCodes: {
        HEAD_OFFICE_ALREADY_EXISTS:
          "isHeadOffice",
        INVALID_HEAD_OFFICE_PARENT:
          "parentBranchId",
        INVALID_PARENT_BRANCH:
          "parentBranchId",
        TAX_REGISTRATION_ALREADY_USED:
          "taxRegistrationNumber",
        COMMERCIAL_REGISTRATION_ALREADY_USED:
          "commercialRegistrationNumber",
        BRANCH_COORDINATES_PAIR:
          "latitude",
        // ACC-FX §4: fixed after the branch's first entry
        BRANCH_CURRENCY_LOCKED:
          "currencyCode",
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

  /*
   * Ownership linking rules (Hierarchy → rules):
   * checked here before saving, the server
   * stays the judge. No rules readable = no
   * check.
   */
  const linkRules =
    useLinkRules().data ?? [];

  const typeOf = (id: string | null | undefined) =>
    id ? (branches.find((item) => item.id === id)?.contractType ?? null) : null;

  const linkRuleText = (problem: { parent: string; child: string }) =>
    t("branches.form.linkRule", {
      parent: t(`contractTypes.${problem.parent}.label`),
      child: t(`contractTypes.${problem.child}.label`),
    });

  /*
   * The server's own linking-rule answer:
   * show it with both types when sent.
   */
  const serverLinkProblem = (error: unknown): boolean => {
    const apiError = toApiError(error);

    if (apiError.code !== "CONTRACT_LINKING_RULE_VIOLATED") return false;

    const data = apiError.data ?? {};
    const parent = typeof data.parent_contract_type === "string" ? data.parent_contract_type : null;
    const child = typeof data.child_contract_type === "string" ? data.child_contract_type : null;

    form.setError(
      branch ? "contractType" : "parentBranchId",
      {
        type: "server",
        message: parent && child ? linkRuleText({ parent, child }) : i18n.t("errors:server.CONTRACT_LINKING_RULE_VIOLATED"),
      },
      { shouldFocus: true },
    );

    return true;
  };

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

        const ruleProblem = linkRuleProblem(
          linkRules,
          values.contractType,
          branch ? typeOf(branch.parentBranchId) : values.isHeadOffice ? null : typeOf(values.parentBranchId),
          branch ? branches.filter((item) => item.parentBranchId === branch.id).map((item) => item.contractType) : [],
        );

        if (ruleProblem) {
          form.setError(
            branch ? "contractType" : "parentBranchId",
            { type: "server", message: linkRuleText(ruleProblem) },
            { shouldFocus: true },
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
            try {
              await updateBranch.mutateAsync(
                patch,
              );
            } catch (error) {
              const change =
                contractTypeChangeOf(
                  toApiError(error),
                );

              if (serverLinkProblem(error)) return;

              if (!change) {
                throw error;
              }

              setPendingChange({
                patch,
                change,
                name,
              });

              return;
            }
          }

          toast.success(
            t("branches.form.saved", {
              name,
            }),
          );
        } else {
          try {
            await createWithFreshCode(
              values,
              name,
            );
          } catch (error) {
            if (serverLinkProblem(error)) return;

            throw error;
          }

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
          tax_registration_number:
            values.taxRegistrationNumber.trim(),
          commercial_registration_number:
            values.commercialRegistrationNumber.trim(),
          ...(coordinatesOf(
            values,
          ) ?? {}),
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
    <>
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
            {errors.contractType?.message && (
              <p role="alert" className="type-caption text-danger">
                {errors.contractType.message}
              </p>
            )}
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
                        (row) => {
                          const blocked = !linkAllowed(
                            linkRules,
                            row.branch.contractType,
                            watched.contractType,
                          );

                          return {
                            value: row.branch.id,
                            label: `${" ".repeat(row.depth)}${row.branch.name}${blocked ? ` — ${t("branches.form.linkRuleBlocked")}` : ""}`,
                            disabled: blocked,
                          };
                        },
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

      {!isEdit && (
        <section className="grid gap-3 border-t border-border pt-4">
          <div>
            <h3 className="type-label font-semibold text-fg">
              {t(
                "branches.form.registrationTitle",
              )}
            </h3>
            <p className="type-caption text-fg-secondary">
              {t(
                "branches.form.registrationHint",
              )}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              id="branch-tax-number"
              label={t(
                "fields.taxNumber",
              )}
              required
              error={fieldErrorText(
                errors.taxRegistrationNumber,
                t,
              )}
            >
              <Input
                id="branch-tax-number"
                dir="ltr"
                autoComplete="off"
                maxLength={REGISTRATION_MAX}
                {...form.register(
                  "taxRegistrationNumber",
                )}
              />
            </FormField>

            <FormField
              id="branch-commercial-number"
              label={t(
                "fields.commercialRegistrationNumber",
              )}
              required
              error={fieldErrorText(
                errors.commercialRegistrationNumber,
                t,
              )}
            >
              <Input
                id="branch-commercial-number"
                dir="ltr"
                autoComplete="off"
                maxLength={REGISTRATION_MAX}
                {...form.register(
                  "commercialRegistrationNumber",
                )}
              />
            </FormField>
          </div>
        </section>
      )}

      <section className="grid gap-3 border-t border-border pt-4">
        <div>
          <h3 className="type-label font-semibold text-fg">
            {t(
              "branches.form.locationTitle",
            )}{" "}
            <span className="font-normal text-fg-muted">
              ({t(
                "form.optional",
              )})
            </span>
          </h3>
          <p className="type-caption text-fg-secondary">
            {t(
              "branches.form.locationHint",
              {
                decimals:
                  COORDINATE_DECIMALS,
              },
            )}
          </p>
        </div>

        {/* remounted on each open: an old link never refills */}
        <MapLinkField
          key={`${open}-${branch?.id ?? "new"}`}
          id="branch-map-link"
          labels={mapLinkLabels}
          resolveShortLink={resolveMapLink}
          current={coordinatesOf({ latitude: watched.latitude ?? "", longitude: watched.longitude ?? "" })}
          onLocate={(point) => {
            const options = {
              shouldDirty: true,
              shouldValidate: true,
            };

            form.setValue("latitude", coordinateText(point.latitude), options);
            form.setValue("longitude", coordinateText(point.longitude), options);
          }}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            id="branch-latitude"
            label={t(
              "fields.latitude",
            )}
            error={fieldErrorText(
              errors.latitude,
              t,
            )}
          >
            <Input
              id="branch-latitude"
              dir="ltr"
              inputMode="decimal"
              autoComplete="off"
              placeholder="31.953900"
              {...form.register(
                "latitude",
              )}
            />
          </FormField>

          <FormField
            id="branch-longitude"
            label={t(
              "fields.longitude",
            )}
            error={fieldErrorText(
              errors.longitude,
              t,
            )}
          >
            <Input
              id="branch-longitude"
              dir="ltr"
              inputMode="decimal"
              autoComplete="off"
              placeholder="35.910600"
              {...form.register(
                "longitude",
              )}
            />
          </FormField>
        </div>
      </section>
    </FormSheet>

    {pendingChange && (
      <ContractTypeChangeDialog
        key={`${pendingChange.change.from}-${pendingChange.change.to}`}
        change={pendingChange.change}
        name={pendingChange.name}
        onOpenChange={(next) => {
          if (!next) {
            setPendingChange(null);
          }
        }}
        onConfirm={async (reason) => {
          await updateBranch.mutateAsync(
            confirmContractTypeChange(
              pendingChange.patch,
              reason,
            ),
          );

          toast.success(
            t("branches.form.saved", {
              name: pendingChange.name,
            }),
          );

          onOpenChange(false);
        }}
      />
    )}
    </>
  );
}

/*
 * ==========================================
 * CONFIRM A CONTRACT TYPE CHANGE (O1 §1)
 * ==========================================
 *
 * The branch already has posted entries:
 * say what changes (from → to) and ask why.
 * The reason is saved with the change (audit
 * event branch_contract_type_changed).
 */
function ContractTypeChangeDialog({
  change,
  name,
  onOpenChange,
  onConfirm,
}: {
  change: ContractTypeChange;
  name: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/organization",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const [
    reason,
    setReason,
  ] =
    useState("");

  const trimmed =
    reason.trim();

  const typeLabel = (
    type: ContractTypeChange["from"],
  ) =>
    type
      ? t(`contractTypes.${type}.label`)
      : "—";

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        "branches.contractChange.title",
        {
          name,
        },
      )}
      description={t(
        "branches.contractChange.description",
        {
          from: typeLabel(change.from),
          to: typeLabel(change.to),
        },
      )}
      cancelLabel={t("form.cancel")}
      confirmLabel={t(
        "branches.contractChange.confirm",
      )}
      confirmLoadingLabel={t(
        "form.saving",
      )}
      confirmVariant="primary"
      confirmDisabled={
        trimmed.length === 0
      }
      onConfirm={() =>
        onConfirm(trimmed)
      }
      onConfirmError={(error) => {
        const mapped =
          mapServerError(
            error,
          );

        toast.error(
          tErrors(
            mapped.alert
              ?.messageKey ??
              "server.GENERIC",
            mapped.alert
              ?.values,
          ),
        );
      }}
    >
      <FormField
        id="branch-contract-change-reason"
        label={t(
          "branches.contractChange.reason",
        )}
        required
      >
        <Textarea
          id="branch-contract-change-reason"
          rows={2}
          maxLength={CONTRACT_CHANGE_REASON_MAX}
          autoFocus
          value={reason}
          placeholder={t(
            "branches.contractChange.reasonPlaceholder",
          )}
          onChange={(event) =>
            setReason(
              event.target.value,
            )
          }
        />
      </FormField>
    </ConfirmDialog>
  );
}
