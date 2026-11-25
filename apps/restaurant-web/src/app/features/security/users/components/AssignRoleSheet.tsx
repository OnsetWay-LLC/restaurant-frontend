import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  Controller,
} from "react-hook-form";

import {
  AppWindow,
  Building2,
  MapPin,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  CheckboxList,
  InfoBanner,
  SearchBar,
  SegmentedControl,
  Select,
  SelectableCardGroup,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  grantsTenantOnly,
  tenantOnlyGranted,
} from "../../permissions/tenant-only";

import {
  describePermission,
} from "@onsetway/app-kit";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  ASSIGN_ROLE_DEFAULTS,
  assignRoleSchema,
  buildAssignRoleRequest,
  accountingScopeProblem,
  actorCanManageRole,
  BRANCH_ACCOUNTANT_ROLE_CODE,
  CFO_ALREADY_ASSIGNED,
  CFO_ROLE_CODE,
  currentCfoUserId,
  fixedScopeOf,
  isCfoActor,
  type AssignRoleValues,
} from "../assign-role";

import {
  useAssignRole,
  useRoleCatalog,
  useUser,
} from "../users.queries";

import {
  toApiError,
} from "@onsetway/api-client";

import type {
  UserDetail,
} from "../users.types";

import {
  fieldErrorText,
} from "./field-error";

import {
  roleDescription,
  roleLabel,
  suggestedScope,
} from "../../roles/role-logic";

/*
 * ==========================================
 * ADD ROLE (side panel)
 * ==========================================
 *
 * 1. Role   — cards with description, system /
 *             2FA badges, permission count, and
 *             the apps the role opens
 *             (app.*.access). A role that opens
 *             no app gets a warning: the user
 *             would see "no access" after
 *             signing in.
 * 2. Where  — whole restaurant | branches
 * 3. Branches (active ones) + select all
 *
 * POST /security/users/:id/roles (rbac §30).
 * Privilege escalation is refused by the
 * Backend; the alert lists what is missing.
 *
 * X2 (2026-11-15): the CFO may hold other
 * roles; one user holds CFO at a time (409
 * CFO_ALREADY_ASSIGNED names them); a signed-in CFO
 * (not the owner) only sees ACCOUNTANT and
 * HQ_ACCOUNTANT (CFO_ASSIGNS_ACCOUNTANTS_ONLY);
 * a branch accountant gets exactly one branch
 * and the HQ accountant the whole restaurant
 * (ACCOUNTING_ROLE_SCOPE_INVALID).
 */
export function AssignRoleSheet({
  user,
  open,
  onOpenChange,
}: {
  user: UserDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const {
    t: tRoles,
  } =
    useTranslation(
      "restaurant/roles",
    );

  const canViewRoles =
    useCan(
      "sec.permission.view",
    );

  /*
   * X2 §3: who is giving the role.
   */
  const {
    profile: access,
  } =
    useAccessProfile();

  const actorRoles =
    access?.roles;

  const cfoActor =
    isCfoActor(actorRoles);

  const rolesQuery =
    useRoleCatalog(
      open &&
        canViewRoles,
    );

  const {
    branches,
  } =
    useBranchContext();

  const assignRole =
    useAssignRole(
      user.id,
    );

  const [
    search,
    setSearch,
  ] =
    useState("");

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<AssignRoleValues>({
      schema:
        assignRoleSchema,
      defaultValues:
        ASSIGN_ROLE_DEFAULTS,
      fieldCodes: {
        SEC_SCOPE_BRANCH_REQUIRED:
          "branchIds",
        SEC_SCOPE_BRANCH_INVALID:
          "branchIds",
        ROLE_INACTIVE:
          "roleId",
        ROLE_NOT_FOUND:
          "roleId",
        // Accounting v4.0 §2
        CFO_ASSIGNED_BY_OWNER:
          "roleId",
        ACCOUNTANTS_MANAGED_BY_CFO:
          "roleId",
        ACCOUNTING_ROLE_SCOPE_INVALID:
          "branchIds",
        // X2 §3–§4
        CFO_ASSIGNS_ACCOUNTANTS_ONLY:
          "roleId",
      },
    });

  useEffect(() => {
    if (open) {
      form.reset(
        ASSIGN_ROLE_DEFAULTS,
      );
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const scope =
    form.watch(
      "scope",
    );

  const selectedRoleId =
    form.watch(
      "roleId",
    );

  const selectedRole =
    rolesQuery.data?.find(
      (role) =>
        role.id ===
        selectedRoleId,
    );

  /*
   * 409 CFO_ALREADY_ASSIGNED: who holds CFO
   * now (their name and a link to take it
   * back first).
   */
  const [
    cfoTaken,
    setCfoTaken,
  ] =
    useState<{ roleId: string; userId: string } | null>(null);

  /*
   * Only while the same role is picked.
   */
  const cfoHolderId =
    cfoTaken && cfoTaken.roleId === selectedRoleId
      ? cfoTaken.userId
      : null;

  const cfoHolder =
    useUser(
      cfoHolderId ?? "",
      Boolean(cfoHolderId),
    );


  /*
   * System roles have a usual scope (OWNER →
   * whole restaurant, STOREKEEPER → chosen
   * branches): pick it for the owner until
   * they choose themselves.
   */
  const suggested =
    selectedRole
      ? suggestedScope(selectedRole)
      : null;

  /*
   * X2 §3: ACCOUNTANT is always one branch,
   * HQ_ACCOUNTANT always the whole restaurant.
   */
  const fixedScope =
    fixedScopeOf(
      selectedRole?.code,
    );

  const oneBranchOnly =
    selectedRole?.code ===
    BRANCH_ACCOUNTANT_ROLE_CODE;

  useEffect(() => {
    if (fixedScope) {
      form.setValue(
        "scope",
        fixedScope,
      );

      if (oneBranchOnly) {
        form.setValue(
          "branchIds",
          form.getValues("branchIds").slice(0, 1),
        );
      }
    } else if (
      suggested &&
      !form.getFieldState("scope").isDirty
    ) {
      form.setValue(
        "scope",
        suggested,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRoleId]);

  /*
   * Only warn when we are sure: a parent
   * role may still grant an app.
   */
  /*
   * Accounting codes given on a branch open
   * nothing (head office only).
   */
  const tenantOnlyOnBranch =
    scope === "branch" &&
    Boolean(selectedRole && grantsTenantOnly(selectedRole.permissions));

  const selectedOpensNoApp =
    Boolean(selectedRole) &&
    selectedRole?.appCodes.length === 0 &&
    !selectedRole?.parentRoleId;

  const roles =
    useMemo(
      () => {
        const needle =
          search
            .trim()
            .toLowerCase();

        return (rolesQuery.data ?? [])
          .filter(
            (role) =>
              actorCanManageRole(
                role.code,
                actorRoles,
              ),
          )
          .filter(
            (role) =>
              !needle ||
              roleLabel(role)
                .toLowerCase()
                .includes(needle),
          )
          .sort(
            (a, b) =>
              Number(b.isActive) -
                Number(a.isActive) ||
              roleLabel(a).localeCompare(
                roleLabel(b),
              ),
          );
      },
      [rolesQuery.data, search, actorRoles],
    );

  const onSubmit =
    submit(
      async (values) => {
        const scopeProblem =
          accountingScopeProblem(
            selectedRole?.code,
            values,
          );

        if (scopeProblem) {
          form.setError(
            scopeProblem === "accountantOneBranch"
              ? "branchIds"
              : "roleId",
            {
              type: "server",
              message: t(`assign.accounting.${scopeProblem}`),
            },
          );

          return;
        }

        try {
          await assignRole.mutateAsync(
            buildAssignRoleRequest(
              values,
            ),
          );
        } catch (failure) {
          const apiError = toApiError(failure);

          if (apiError.code === CFO_ALREADY_ASSIGNED) {
            setCfoTaken({ roleId: values.roleId, userId: currentCfoUserId(apiError.data) ?? currentCfoUserId(apiError) ?? "" });
            form.setError("roleId", { type: "server", message: t("assign.cfoTaken.short") });

            return;
          }

          throw failure;
        }

        const role =
          rolesQuery.data?.find(
            (item) =>
              item.id ===
              values.roleId,
          );

        toast.success(
          t("assign.success", {
            role:
              role ? roleLabel(role) : "",
            name:
              user.fullName,
          }),
        );

        handleOpenChange(false);
      },
    );

  /*
   * The role search starts empty next time.
   */
  function handleOpenChange(
    next: boolean,
  ) {
    if (!next) {
      setSearch("");
      setCfoTaken(null);
    }

    onOpenChange(next);
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={handleOpenChange}
      title={t("assign.title")}
      description={t(
        "assign.description",
        {
          name:
            user.fullName,
        },
      )}
      submitLabel={t(
        "assign.submit",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
    >
      {/* 1. Role */}
      <Step
        number={1}
        title={t("assign.steps.role")}
      >
        {!canViewRoles ? (
          <InfoBanner
            tone="warning"
            icon={<ShieldAlert />}
            title={t(
              "assign.rolesLocked.title",
            )}
            description={t(
              "assign.rolesLocked.description",
            )}
          />
        ) : rolesQuery.isPending ? (
          <div className="grid gap-2">
            {[0, 1, 2].map(
              (index) => (
                <Skeleton
                  key={index}
                  className="h-16 rounded-card"
                />
              ),
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {cfoActor && (
              <InfoBanner
                tone="info"
                icon={<ShieldAlert />}
                title={t("assign.cfoActor.title")}
                description={t("assign.cfoActor.description")}
              />
            )}
            {cfoHolderId !== null && selectedRole?.code === CFO_ROLE_CODE && (
              <InfoBanner
                tone="warning"
                icon={<ShieldAlert />}
                title={t("assign.cfoTaken.title")}
                description={t("assign.cfoTaken.description", {
                  name: cfoHolder.data?.fullName ?? t("assign.cfoTaken.someone"),
                })}
                action={
                  cfoHolderId ? (
                    <Link
                      to={`/security/users/${cfoHolderId}?tab=roles`}
                      className="type-caption font-semibold text-brand-primary hover:underline"
                    >
                      {t("assign.cfoTaken.open")}
                    </Link>
                  ) : undefined
                }
              />
            )}
            <SearchBar
              value={search}
              onValueChange={setSearch}
              placeholder={t(
                "assign.searchRoles",
              )}
              searchLabel={t(
                "assign.searchRoles",
              )}
              clearLabel={tCommon(
                "composite.clearSearch",
              )}
            />

            {roles.length === 0 ? (
              <p className="type-body-sm text-fg-secondary">
                {t("assign.noRoles")}
              </p>
            ) : (
              <Controller
                control={form.control}
                name="roleId"
                render={({ field }) => (
                  <SelectableCardGroup
                    aria-label={t(
                      "assign.steps.role",
                    )}
                    dir={i18n.dir()}
                    value={field.value}
                    onValueChange={field.onChange}
                    isInvalid={Boolean(
                      errors.roleId,
                    )}
                    className="max-h-72 overflow-y-auto pe-1"
                    options={roles.map(
                      (role) => ({
                        value:
                          role.id,
                        disabled:
                          !role.isActive,
                        title:
                          roleLabel(role),
                        description: [
                          roleDescription(role),
                          t(
                            "assign.permissionsCount",
                            {
                              count:
                                role.permissionCount,
                            },
                          ),
                        ]
                          .filter(Boolean)
                          .join(" · "),
                        meta: (
                          <>
                            {role.isSystemRole && (
                              <Badge variant="neutral">
                                {t("assign.system")}
                              </Badge>
                            )}
                            {role.requiresMfa && (
                              <Badge variant="info">
                                {t("assign.mfa")}
                              </Badge>
                            )}
                            {role.appCodes.map(
                              (app) => (
                                <Badge
                                  key={app}
                                  variant="primary"
                                >
                                  {t(
                                    `assign.apps.${app}`,
                                  )}
                                </Badge>
                              ),
                            )}
                            {role.appCodes.length === 0 &&
                              !role.parentRoleId && (
                                <Badge variant="warning">
                                  {t("assign.apps.none")}
                                </Badge>
                              )}
                          </>
                        ),
                      }),
                    )}
                  />
                )}
              />
            )}

            <FieldMessage
              text={fieldErrorText(
                errors.roleId,
                t,
              )}
            />

            {selectedOpensNoApp && (
              <InfoBanner
                tone="warning"
                icon={<AppWindow />}
                title={t(
                  "assign.noAppWarning.title",
                )}
                description={t(
                  "assign.noAppWarning.description",
                )}
                action={
                  selectedRole ? (
                    <Link
                      to={`/security/roles/${selectedRole.id}?tab=access`}
                      className="whitespace-nowrap type-body-sm font-semibold text-brand-primary hover:underline"
                    >
                      {t(
                        "assign.noAppWarning.manage",
                      )}
                    </Link>
                  ) : undefined
                }
              />
            )}
          </div>
        )}
      </Step>

      {/* 2. Where */}
      <Step
        number={2}
        title={t("assign.steps.scope")}
      >
        <Controller
          control={form.control}
          name="scope"
          render={({ field }) => (
            <SegmentedControl
              aria-label={t(
                "assign.steps.scope",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(next) =>
                form.setValue(
                  "scope",
                  next as typeof field.value,
                  {
                    shouldDirty: true,
                  },
                )
              }
              options={[
                {
                  value:
                    "tenant",
                  disabled:
                    fixedScope === "branch",
                  label: t(
                    "assign.scope.tenant",
                  ),
                  description: t(
                    "assign.scope.tenantHint",
                  ),
                  icon: (
                    <Building2 />
                  ),
                },
                {
                  value:
                    "branch",
                  disabled:
                    fixedScope === "tenant",
                  label: t(
                    "assign.scope.branch",
                  ),
                  description: t(
                    "assign.scope.branchHint",
                  ),
                  icon: (
                    <MapPin />
                  ),
                },
              ]}
            />
          )}
        />

        {suggested && (
          <p className="mt-2 flex items-center gap-1.5 type-caption text-fg-secondary">
            <Sparkles
              aria-hidden="true"
              className="size-3.5 text-brand-primary"
            />
            {tRoles("assign.suggested")}
            {": "}
            <span className="font-semibold text-fg">
              {t(
                `assign.scope.${suggested}`,
              )}
            </span>
          </p>
        )}
      </Step>

      {tenantOnlyOnBranch && (
        <InfoBanner
          tone="warning"
          icon={<Building2 />}
          title={t("assign.tenantOnlyWarning.title")}
          description={
            <>
              {t("assign.tenantOnlyWarning.description")}
              <span className="mt-1 block font-medium">
                {new Intl.ListFormat(i18n.resolvedLanguage ?? "en", { style: "narrow", type: "unit" }).format(
                  tenantOnlyGranted(selectedRole?.permissions ?? [])
                    .slice(0, 6)
                    .map((code) => describePermission(code)),
                )}
                {tenantOnlyGranted(selectedRole?.permissions ?? []).length > 6 ? "…" : ""}
              </span>
            </>
          }
        />
      )}

      {/* The head office is a branch like the others, not "the whole restaurant". */}
      {scope === "branch" && (
        <p className="type-caption text-fg-secondary">{t("assign.headOfficeIsBranch")}</p>
      )}

      {/* 3. Branches */}
      {scope === "branch" && (
        <Step
          number={3}
          title={t(
            "assign.steps.branches",
          )}
        >
          {branches.length === 0 ? (
            <p className="type-body-sm text-fg-secondary">
              {t("assign.noBranches")}
            </p>
          ) : oneBranchOnly ? (
            /*
             * X2 §3: a branch accountant works
             * on exactly one branch.
             */
            <Controller
              control={form.control}
              name="branchIds"
              render={({ field }) => (
                <div className="space-y-1.5">
                  <Select
                    aria-label={t(
                      "assign.steps.branches",
                    )}
                    dir={i18n.dir()}
                    value={field.value[0] ?? ""}
                    onValueChange={(value) =>
                      field.onChange(
                        value ? [value] : [],
                      )
                    }
                    placeholder={t(
                      "assign.accounting.pickBranch",
                    )}
                    isInvalid={Boolean(
                      errors.branchIds,
                    )}
                    options={branches.map(
                      (branch) => ({
                        value:
                          branch.id,
                        label:
                          branch.name,
                      }),
                    )}
                  />
                  <p className="type-caption text-fg-secondary">
                    {t("assign.accounting.oneBranchHint")}
                  </p>
                </div>
              )}
            />
          ) : (
            <Controller
              control={form.control}
              name="branchIds"
              render={({ field }) => (
                <CheckboxList
                  aria-label={t(
                    "assign.steps.branches",
                  )}
                  selectAllLabel={t(
                    "assign.selectAll",
                  )}
                  isInvalid={Boolean(
                    errors.branchIds,
                  )}
                  value={field.value}
                  onValueChange={field.onChange}
                  options={branches.map(
                    (branch) => ({
                      value:
                        branch.id,
                      label:
                        branch.name,
                    }),
                  )}
                />
              )}
            />
          )}

          <FieldMessage
            text={
              errors.branchIds?.message
                ? errors.branchIds.type === "server"
                  ? errors.branchIds.message
                  : t(errors.branchIds.message)
                : undefined
            }
          />
        </Step>
      )}
    </FormSheet>
  );
}

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 type-label font-semibold text-fg">
        <span
          aria-hidden="true"
          className="
            flex
            size-6
            items-center
            justify-center
            rounded-full
            bg-brand-soft
            type-caption
            font-bold
            text-brand-primary
          "
        >
          {number}
        </span>
        {title}
      </h3>

      {children}
    </section>
  );
}

function FieldMessage({
  text,
}: {
  text?: string;
}) {
  if (!text) {
    return null;
  }

  return (
    <p
      role="alert"
      className="type-body-sm text-danger"
    >
      {text}
    </p>
  );
}
