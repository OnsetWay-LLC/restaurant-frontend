import {
  useMemo,
  useState,
} from "react";

import {
  SearchX,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  isTenantOnlyCode,
} from "../../permissions/tenant-only";

import {
  isSelfServiceResource,
} from "../../permissions/self-service";

import {
  EmptyState,
  PermissionMatrix,
  SearchBar,
  Skeleton,
  Switch,
  type PermissionMatrixState,
} from "@onsetway/ui";

import {
  APP_ACCESS_PERMISSION,
  buildPermissionMatrix,
} from "../../permissions/permission-model";

import {
  AppAccessGrid,
} from "../../permissions/permission-ui";

import {
  usePermissionMatrixText,
} from "../../permissions/use-permission-matrix-text";

import type {
  PermissionCatalogItem,
} from "../../users/users.types";

import type {
  RoleDraft,
} from "../role-logic";

type OnChange = (
  codes: string[],
  state: PermissionMatrixState,
) => void;

/*
 * ==========================================
 * APP ACCESS TAB
 * ==========================================
 *
 * rbac §47: "Application access" is just a
 * friendly view of app.restaurant.access,
 * app.pos.access and app.kds.access.
 */
export function RoleAccessTab({
  draft,
  inherited,
  editable,
  onChange,
}: {
  draft: RoleDraft;
  inherited: RoleDraft;
  editable: boolean;
  onChange: OnChange;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/roles",
    );

  return (
    <section className="space-y-4">
      <div>
        <h2 className="type-section-title font-semibold text-fg">
          {t("access.title")}
        </h2>
        <p className="mt-1 type-body-sm text-fg-secondary">
          {t(
            "access.description",
          )}
        </p>
      </div>

      <AppAccessGrid
        values={draft}
        inherited={inherited}
        disabled={!editable}
        onToggle={
          editable
            ? (app, enabled) =>
                onChange(
                  [
                    APP_ACCESS_PERMISSION[app],
                  ],
                  enabled
                    ? "allow"
                    : "none",
                )
            : undefined
        }
      />

      <p className="type-caption text-fg-muted">
        {t("access.note")}
      </p>
    </section>
  );
}

/*
 * ==========================================
 * PERMISSIONS TAB
 * ==========================================
 *
 * The matrix. Simple by default (a click
 * gives or removes); "Advanced" adds "deny",
 * which beats any other role (rbac §21) — so
 * it stays out of the way unless asked for,
 * and turns on by itself if the role already
 * has a deny.
 */
export function RolePermissionsTab({
  catalog,
  catalogLoading,
  draft,
  inherited,
  editable,
  onChange,
}: {
  catalog: readonly PermissionCatalogItem[];
  catalogLoading: boolean;
  draft: RoleDraft;
  inherited: RoleDraft;
  editable: boolean;
  onChange: OnChange;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/roles",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const text =
    usePermissionMatrixText();

  const [
    search,
    setSearch,
  ] =
    useState("");

  const hasDeny =
    [...draft.values()].includes(
      "deny",
    );

  const [
    advancedPicked,
    setAdvanced,
  ] =
    useState<boolean | null>(null);

  const advanced =
    advancedPicked ?? hasDeny;

  const groups =
    useMemo(
      () =>
        buildPermissionMatrix({
          catalog,
          values: draft,
          inherited,
          labels: text.labels,
          search,
        }),
      [catalog, draft, inherited, text.labels, search],
    );

  if (catalogLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-14 rounded-card" />
        <Skeleton className="h-14 rounded-card" />
        <Skeleton className="h-14 rounded-card" />
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="type-section-title font-semibold text-fg">
          {t(
            "permissions.title",
          )}
        </h2>
        <p className="mt-1 type-body-sm text-fg-secondary">
          {editable
            ? t(
                "permissions.descriptionEdit",
              )
            : t(
                "permissions.descriptionView",
              )}
        </p>
      </div>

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

        {editable && (
          <label
            htmlFor="role-advanced"
            className="flex cursor-pointer items-center gap-3 rounded-input border border-border px-3 py-2"
          >
            <Switch
              id="role-advanced"
              checked={advanced}
              onCheckedChange={
                setAdvanced
              }
            />
            <span>
              <span className="block type-body-sm font-medium text-fg">
                {t(
                  "permissions.advanced",
                )}
              </span>
              <span className="block type-caption text-fg-muted">
                {t(
                  "permissions.advancedHint",
                )}
              </span>
            </span>
          </label>
        )}
      </div>

      {groups.length === 0 ? (
        <div className="rounded-card border border-dashed border-border-strong bg-surface py-8">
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
        </div>
      ) : (
        <PermissionMatrix
          mode={
            editable
              ? "edit"
              : "view"
          }
          allowDeny={advanced}
          columns={text.columns}
          labels={text.ui}
          groups={groups.map((group) => {
            const cellsOf = (row: (typeof group.rows)[number]) => [...Object.values(row.cells), ...row.extra].filter(Boolean) as { id: string; label: string }[];

            /*
             * A whole section of shared data
             * (accounting, units): one note on
             * top. Some rows only (items, voucher
             * types…): a note on those rows.
             */
            if (group.rows.every((row) => cellsOf(row).every((cell) => isTenantOnlyCode(cell.id)))) {
              return { ...group, note: t("permissions.tenantOnlyNote") };
            }

            const rows = group.rows.map((row) => {
              const shared = cellsOf(row).filter((cell) => isTenantOnlyCode(cell.id));

              if (shared.length === 0) return row;

              const note = t("permissions.tenantOnlyRow", { actions: new Intl.ListFormat(i18n.resolvedLanguage ?? "en", { style: "narrow", type: "unit" }).format(shared.map((cell) => cell.label)) });

              return { ...row, description: row.description ? `${String(row.description)} · ${note}` : note };
            });

            return group.rows.some((row) => isSelfServiceResource(row.key))
              ? { ...group, rows, note: t("permissions.selfServiceNote") }
              : { ...group, rows };
          })}
          expandAll={Boolean(search)}
          onChange={onChange}
        />
      )}
    </section>
  );
}
