import {
  useState,
} from "react";

import {
  AccessScopeProvider,
  Can,
  RequirePermission,
  TENANT_SCOPE,
  useAccessProfile,
  useAccessScope,
  useCan,
  type AccessScope,
} from "@onsetway/access-control";

import {
  Badge,
  Button,
  PageHeader,
  Select,
} from "@onsetway/ui";

/*
 * ==========================================
 * DEV-ONLY ACCESS PREVIEW
 * ==========================================
 *
 * /__preview/access
 *
 * QA tool: shows what the current user can
 * do in a chosen scope, using the same
 * useCan / <Can> / <RequirePermission> the
 * real screens use.
 *
 * Not registered in production builds.
 */
const SAMPLE_PERMISSIONS = [
  "org.restaurant.view",
  "org.restaurant.update",
  "org.branch.view",
  "org.branch.create",
  "org.branch.update",
  "sec.permission.view",
  "sec.role.create",
  "inv.warehouse_supply_link.view",
];

const TENANT_VALUE =
  "__tenant__";

export function AccessPreviewPage() {
  const {
    profile,
  } =
    useAccessProfile();

  const [
    scopeValue,
    setScopeValue,
  ] =
    useState(
      TENANT_VALUE,
    );

  if (!profile) {
    return null;
  }

  const scope: AccessScope =
    scopeValue ===
    TENANT_VALUE
      ? TENANT_SCOPE
      : {
          type: "branch",
          branchId:
            scopeValue,
        };

  return (
    <section className="space-y-6">
      <PageHeader
        title="Access preview (dev only)"
      />

      <div
        className="
          grid
          gap-4
          rounded-card
          border
          border-border
          bg-surface
          p-6
          type-body-sm
        "
      >
        <p>
          <strong>User:</strong>{" "}
          {profile.user.fullName ??
            profile.user.username}
        </p>

        <p>
          <strong>Applications:</strong>{" "}
          {profile.applications
            .map(
              (application) =>
                application.code,
            )
            .join(", ") || "—"}
        </p>

        <div className="max-w-sm">
          <Select
            aria-label="Scope"
            value={scopeValue}
            onValueChange={
              setScopeValue
            }
            options={[
              {
                value:
                  TENANT_VALUE,
                label:
                  "Tenant (whole restaurant)",
              },
              ...profile.scopes.branches.map(
                (branch) => ({
                  value:
                    branch.branchId,
                  label: `Branch ${branch.branchId}`,
                }),
              ),
            ]}
          />
        </div>
      </div>

      <AccessScopeProvider
        scope={scope}
      >
        <ScopeChecks />
      </AccessScopeProvider>
    </section>
  );
}

function ScopeChecks() {
  const scope =
    useAccessScope();

  return (
    <div className="space-y-6">
      <div
        className="
          rounded-card
          border
          border-border
          bg-surface
          p-6
        "
      >
        <p className="mb-4 type-label font-semibold">
          useCan() in scope:{" "}
          {scope.type === "tenant"
            ? "tenant"
            : `branch ${scope.branchId}`}
        </p>

        <ul className="grid gap-2 sm:grid-cols-2">
          {SAMPLE_PERMISSIONS.map(
            (code) => (
              <PermissionRow
                key={code}
                code={code}
              />
            ),
          )}
        </ul>
      </div>

      <div
        className="
          rounded-card
          border
          border-border
          bg-surface
          p-6
        "
      >
        <p className="mb-4 type-label font-semibold">
          {"<Can permission=\"org.branch.create\">"}
        </p>

        <Can
          permission="org.branch.create"
          fallback={
            <Badge variant="neutral">
              Hidden: no org.branch.create
            </Badge>
          }
        >
          <Button>
            Add branch
          </Button>
        </Can>
      </div>

      <div
        className="
          rounded-card
          border
          border-border
          bg-surface
          p-6
        "
      >
        <p className="mb-4 type-label font-semibold">
          {"<RequirePermission permission=\"org.branch.view\">"}
        </p>

        <RequirePermission
          permission="org.branch.view"
          fallback={
            <Badge variant="danger">
              Page would show 403
            </Badge>
          }
        >
          <Badge variant="success">
            Page allowed
          </Badge>
        </RequirePermission>
      </div>
    </div>
  );
}

function PermissionRow({
  code,
}: {
  code:
    string;
}) {
  const allowed =
    useCan(code);

  return (
    <li
      className="
        flex
        items-center
        justify-between
        gap-3
        rounded-input
        border
        border-border
        px-3
        py-2
      "
    >
      <code dir="ltr">
        {code}
      </code>

      <Badge
        variant={
          allowed
            ? "success"
            : "neutral"
        }
      >
        {allowed
          ? "allow"
          : "no"}
      </Badge>
    </li>
  );
}
