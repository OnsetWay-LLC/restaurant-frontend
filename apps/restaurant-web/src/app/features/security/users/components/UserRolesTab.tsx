import {
  useState,
} from "react";

import {
  AppWindow,
  Building2,
  MapPin,
  Plus,
  ShieldOff,
  UserRoundCog,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  Can,
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  InfoBanner,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  appsOfUser,
} from "../role-apps";

import {
  actorCanManageRole,
} from "../assign-role";

import {
  useEffectivePermissions,
  useRevokeRole,
  useUserRoles,
} from "../users.queries";

import type {
  RoleAssignment,
  UserDetail,
} from "../users.types";

import {
  roleLabel,
} from "../../roles/role-logic";

/*
 * ==========================================
 * ASSIGNED ROLES TAB
 * ==========================================
 *
 * GET /security/users/:id/roles (sec.scope.view)
 * - one card per assignment (role × scope)
 * - revoke with confirmation (sec.user.update)
 * - "show revoked" → include_revoked=true
 * - warning when the user's roles open no
 *   app (no app.*.access in their effective
 *   permissions, inherited roles included):
 *   they would only see "no access"
 */
export function UserRolesTab({
  user,
  onAddRole,
}: {
  user: UserDetail;
  onAddRole: () => void;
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

  const [
    showHistory,
    setShowHistory,
  ] =
    useState(false);

  const query =
    useUserRoles(
      user.id,
      showHistory,
      true,
    );

  /*
   * Same cached request as the Effective
   * permissions tab.
   */
  const canViewPermissions =
    useCan(
      "sec.permission.view",
    );

  const effective =
    useEffectivePermissions(
      user.id,
      canViewPermissions,
    );

  const hasActiveRole =
    Boolean(
      query.data?.some(
        (assignment) =>
          assignment.isActive,
      ),
    );

  const opensNoApp =
    hasActiveRole &&
    effective.data !== undefined &&
    appsOfUser(
      effective.data,
    ).length === 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="type-section-title font-semibold text-fg">
            {t("roles.title")}
          </h2>
          <p className="type-body-sm text-fg-secondary">
            {t("roles.description")}
          </p>
        </div>

        <label className="flex cursor-pointer items-center gap-2 type-body-sm text-fg-secondary">
          <Switch
            checked={showHistory}
            onCheckedChange={setShowHistory}
          />
          {t("roles.showHistory")}
        </label>
      </div>

      {query.isPending ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1].map(
            (index) => (
              <Skeleton
                key={index}
                className="h-24 rounded-card"
              />
            ),
          )}
        </div>
      ) : query.isError ? (
        <div className="rounded-card border border-border bg-surface py-8">
          <ErrorState
            title={tCommon(
              "composite.errorTitle",
            )}
            description={tCommon(
              "composite.errorDescription",
            )}
            retryLabel={tCommon(
              "composite.retry",
            )}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : query.data.length === 0 ? (
        <div className="rounded-card border border-dashed border-border-strong bg-surface py-8">
          <EmptyState
            icon={
              <UserRoundCog
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t(
              "roles.empty.title",
            )}
            description={t(
              "roles.empty.description",
            )}
            action={
              user.status ===
              "active" ? (
                <Can permission="sec.user.update">
                  <Button
                    onClick={onAddRole}
                  >
                    <Plus
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t(
                      "profile.actions.addRole",
                    )}
                  </Button>
                </Can>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          {opensNoApp && (
            <InfoBanner
              tone="warning"
              icon={<AppWindow />}
              title={t(
                "roles.noApp.title",
              )}
              description={t(
                "roles.noApp.description",
              )}
            />
          )}

        <ul className="grid gap-3 md:grid-cols-2">
          {query.data.map(
            (assignment) => (
              <li
                key={
                  assignment.assignmentId
                }
              >
                <AssignmentCard
                  user={user}
                  assignment={
                    assignment
                  }
                />
              </li>
            ),
          )}
        </ul>
        </div>
      )}
    </section>
  );
}

function AssignmentCard({
  user,
  assignment,
}: {
  user: UserDetail;
  assignment: RoleAssignment;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/users",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const revoke =
    useRevokeRole(
      user.id,
    );

  /*
   * X2 §3: a CFO (not the owner) takes back
   * the accountant roles only.
   */
  const {
    profile: access,
  } =
    useAccessProfile();

  const canRevoke =
    actorCanManageRole(
      assignment.role.code,
      access?.roles,
    );

  const isTenant =
    assignment.scopeType ===
    "tenant";

  const branchLabel =
    assignment.branch
      ? assignment.branch.name
      : "";

  return (
    <article
      className={`
        flex
        h-full
        flex-col
        gap-3
        rounded-card
        border
        border-border
        bg-surface
        p-4
        ${
          assignment.isActive
            ? ""
            : "opacity-60"
        }
      `}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={`/security/roles/${assignment.role.id}`}
            className="block truncate type-body font-semibold text-fg hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded-sm"
          >
            {roleLabel(assignment.role)}
          </Link>
        </div>

        <Badge variant={isTenant ? "primary" : "neutral"}>
          {isTenant ? (
            <Building2
              aria-hidden="true"
              className="size-3.5"
            />
          ) : (
            <MapPin
              aria-hidden="true"
              className="size-3.5"
            />
          )}
          {isTenant
            ? t("roles.scope.tenant")
            : t("roles.scope.branch", {
                branch:
                  branchLabel,
              })}
        </Badge>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3">
        <p className="type-caption text-fg-secondary">
          {assignment.isActive
            ? t("roles.since", {
                date: formatDate(
                  assignment.effectiveFrom,
                  locale,
                ),
              })
            : t("roles.revokedOn", {
                date: formatDate(
                  assignment.effectiveTo ??
                    assignment.effectiveFrom,
                  locale,
                ),
              })}
        </p>

        {assignment.isActive && canRevoke && (
          <Can permission="sec.user.update">
            <ConfirmDialog
              trigger={
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-danger hover:text-danger"
                >
                  <ShieldOff
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("roles.revoke")}
                </Button>
              }
              title={t(
                "roles.revokeDialog.title",
                {
                  role:
                    roleLabel(assignment.role),
                },
              )}
              description={
                isTenant
                  ? t(
                      "roles.revokeDialog.descriptionTenant",
                      {
                        name:
                          user.fullName,
                      },
                    )
                  : t(
                      "roles.revokeDialog.descriptionBranch",
                      {
                        name:
                          user.fullName,
                        branch:
                          branchLabel,
                      },
                    )
              }
              cancelLabel={tCommon(
                "overlay.cancel",
              )}
              confirmLabel={t(
                "roles.revokeDialog.confirm",
              )}
              onConfirm={async () => {
                await revoke.mutateAsync(
                  assignment.assignmentId,
                );

                toast.success(
                  t("roles.revoked", {
                    role:
                      roleLabel(assignment.role),
                    name:
                      user.fullName,
                  }),
                );
              }}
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
            />
          </Can>
        )}
      </div>
    </article>
  );
}
