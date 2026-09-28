import {
  useMemo,
  useState,
} from "react";

import {
  KeyRound,
  SearchX,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  ErrorState,
  PermissionMatrix,
  SearchBar,
  SegmentedControl,
  Select,
  Skeleton,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  buildPermissionMatrix,
  toValues,
} from "../../permissions/permission-model";

import {
  AppAccessGrid,
} from "../../permissions/permission-ui";

import {
  usePermissionMatrixText,
} from "../../permissions/use-permission-matrix-text";

import {
  useEffectivePermissions,
  usePermissionCatalog,
} from "../users.queries";

import type {
  UserDetail,
} from "../users.types";

const TENANT = "__tenant__";

type Show = "granted" | "all";

/*
 * ==========================================
 * EFFECTIVE PERMISSIONS TAB
 * ==========================================
 *
 * GET /security/users/:id/effective-permissions
 * (sec.permission.view) — the FINAL result the
 * Backend computed (inheritance, deny > allow).
 * The frontend only displays it:
 *
 * - summary: whole restaurant, branches, 2FA
 * - where: whole restaurant / a branch
 * - which apps they can open (big cards)
 * - what they can do: a matrix (thing ×
 *   View / Add / Edit + other actions), with
 *   "Granted only" / "All" and search
 *
 * Mounted only when the tab opens.
 */
export function UserPermissionsTab({
  user,
}: {
  user: UserDetail;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  const {
    t: tPermissions,
  } =
    useTranslation(
      "restaurant/permissions",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const {
    branches,
  } =
    useBranchContext();

  const effective =
    useEffectivePermissions(
      user.id,
      true,
    );

  const catalog =
    usePermissionCatalog(
      true,
    );

  const text =
    usePermissionMatrixText();

  /*
   * null = default: the whole restaurant when
   * the user has it, else their first branch
   * (so a branch-only user never opens on an
   * empty screen).
   */
  const [
    pickedScope,
    setScope,
  ] =
    useState<string | null>(null);

  const scope =
    pickedScope ??
    (effective.data &&
    !effective.data.hasTenantScope &&
    effective.data.branches.length > 0
      ? effective.data.branches[0].branchId
      : TENANT);

  const [
    search,
    setSearch,
  ] =
    useState("");

  const [
    show,
    setShow,
  ] =
    useState<Show>("granted");

  const branchName = (
    branchId: string,
  ) => {
    const branch =
      branches.find(
        (item) =>
          item.id ===
          branchId,
      );

    return branch
      ? `${branch.name} · ${branch.code}`
      : branchId.slice(0, 8);
  };

  const values =
    useMemo(
      () => {
        if (!effective.data) {
          return new Map<string, "allow" | "deny">();
        }

        const permissions =
          scope === TENANT
            ? effective.data.tenant
            : effective.data.branches.find(
                (branch) =>
                  branch.branchId ===
                  scope,
              )?.permissions ?? [];

        return toValues(
          permissions,
        );
      },
      [effective.data, scope],
    );

  const groups =
    useMemo(
      () =>
        buildPermissionMatrix({
          catalog:
            catalog.data ?? [],
          values,
          labels:
            text.labels,
          search,
          onlyGranted:
            show === "granted",
        }),
      [catalog.data, values, text.labels, search, show],
    );

  if (effective.isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 rounded-card" />
        <Skeleton className="h-24 rounded-card" />
        <Skeleton className="h-14 rounded-card" />
      </div>
    );
  }

  if (effective.isError) {
    return (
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
            void effective.refetch();
          }}
        />
      </div>
    );
  }

  const data =
    effective.data;

  return (
    <section className="space-y-5">
      {/* Summary */}
      <dl className="grid gap-3 sm:grid-cols-3">
        <SummaryItem
          label={t(
            "permissions.summary.tenant",
          )}
          value={
            data.hasTenantScope
              ? t("permissions.summary.yes")
              : t("permissions.summary.no")
          }
        />
        <SummaryItem
          label={t(
            "assign.steps.branches",
          )}
          value={t(
            "permissions.summary.branches",
            {
              count:
                data.allowedBranches.length,
            },
          )}
        />
        <SummaryItem
          label={t(
            "permissions.summary.mfa",
          )}
          value={
            data.requiresMfa
              ? t("permissions.summary.required")
              : t("permissions.summary.notRequired")
          }
        />
      </dl>

      {/* Where */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <p className="type-body-sm font-medium text-fg">
          {t(
            "permissions.scopeLabel",
          )}
        </p>

        <div className="md:w-80">
          <Select
            aria-label={t(
              "permissions.scopeLabel",
            )}
            dir={i18n.dir()}
            value={scope}
            onValueChange={setScope}
            options={[
              {
                value: TENANT,
                label: t(
                  "permissions.tenant",
                ),
              },
              ...data.branches.map(
                (branch) => ({
                  value:
                    branch.branchId,
                  label: branchName(
                    branch.branchId,
                  ),
                }),
              ),
            ]}
          />
        </div>
      </div>

      {/* Apps */}
      <div className="space-y-2">
        <h3 className="type-body font-semibold text-fg">
          {tPermissions(
            "sections.apps",
          )}
        </h3>
        <AppAccessGrid
          values={values}
        />
      </div>

      {/* What they can do */}
      <div className="space-y-3">
        <h3 className="type-body font-semibold text-fg">
          {tPermissions(
            "sections.actions",
          )}
        </h3>

        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex-1">
            <SearchBar
              value={search}
              onValueChange={setSearch}
              placeholder={t(
                "permissions.search",
              )}
              searchLabel={t(
                "permissions.search",
              )}
              clearLabel={tCommon(
                "composite.clearSearch",
              )}
            />
          </div>

          <SegmentedControl
            aria-label={tPermissions(
              "show.label",
            )}
            dir={i18n.dir()}
            size="sm"
            className="md:w-72"
            value={show}
            onValueChange={(value) =>
              setShow(
                value as Show,
              )
            }
            options={[
              {
                value: "granted",
                label: tPermissions(
                  "show.granted",
                ),
              },
              {
                value: "all",
                label: tPermissions(
                  "show.all",
                ),
              },
            ]}
          />
        </div>

        {groups.length === 0 ? (
          <div className="rounded-card border border-dashed border-border-strong bg-surface py-8">
            {search ? (
              <EmptyState
                icon={
                  <SearchX
                    aria-hidden="true"
                    className="size-6"
                  />
                }
                title={t(
                  "permissions.noResults",
                )}
              />
            ) : (
              <EmptyState
                icon={
                  <KeyRound
                    aria-hidden="true"
                    className="size-6"
                  />
                }
                title={t(
                  "permissions.empty.title",
                )}
                description={t(
                  "permissions.empty.description",
                )}
              />
            )}
          </div>
        ) : (
          <PermissionMatrix
            columns={text.columns}
            labels={text.ui}
            groups={groups}
            expandAll={Boolean(search)}
          />
        )}
      </div>
    </section>
  );
}

function SummaryItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-card border border-border bg-surface px-4 py-3">
      <dt className="type-caption text-fg-muted">
        {label}
      </dt>
      <dd className="mt-1 type-body font-semibold text-fg">
        {value}
      </dd>
    </div>
  );
}
