import {
  useMemo,
  useState,
} from "react";

import {
  ChevronRight,
  GitFork,
  Plus,
  ShieldCheck,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  Can,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  SegmentedControl,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useRoleCatalog,
} from "../users/users.queries";

import type {
  Role,
} from "../users/users.types";

import {
  CreateRoleSheet,
} from "./components/CreateRoleSheet";

import {
  RoleAppBadges,
} from "./components/RoleAppBadges";

import {
  roleDescription,
  roleLabel,
} from "./role-logic";

type Kind = "all" | "system" | "custom";

/*
 * ==========================================
 * ROLES — /security/roles
 * ==========================================
 *
 * GET /security/roles (sec.permission.view)
 * One card per role: name, code, system /
 * inactive / 2FA, the apps it opens (or "no
 * app"), permissions count, parent.
 * Search + "All / System / Custom" in the
 * URL. "New role" needs sec.role.create.
 * The list is small, so it filters in the
 * browser.
 */
export function RolesListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/roles",
    );

  const navigate =
    useNavigate();

  const query =
    useRoleCatalog(
      true,
    );

  const list =
    useListUrlState([
      "kind",
    ]);

  const kind =
    (list.filters.kind as Kind | undefined) ??
    "all";

  const [
    createOpen,
    setCreateOpen,
  ] =
    useState(false);

  const roles =
    useMemo(
      () => query.data ?? [],
      [query.data],
    );

  const byId =
    useMemo(
      () =>
        new Map(
          roles.map(
            (role) => [
              role.id,
              role,
            ],
          ),
        ),
      [roles],
    );

  const visible =
    useMemo(
      () => {
        const needle =
          list.search
            .trim()
            .toLowerCase();

        return roles
          .filter(
            (role) =>
              kind === "all" ||
              (kind === "system") ===
                role.isSystemRole,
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
              Number(b.isSystemRole) -
                Number(a.isSystemRole) ||
              roleLabel(a).localeCompare(
                roleLabel(b),
              ),
          );
      },
      [roles, kind, list.search],
    );

  const isFiltered =
    Boolean(list.search) ||
    kind !== "all";

  const createButton = (
    <Can permission="sec.role.create">
      <Button
        onClick={() =>
          setCreateOpen(
            true,
          )
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("list.create")}
      </Button>
    </Can>
  );

  return (
    <>
      <ListPageTemplate
        title={t("list.title")}
        description={t(
          "list.description",
        )}
        total={
          query.data
            ? visible.length
            : undefined
        }
        primaryAction={
          createButton
        }
        search={{
          value:
            list.search,
          onChange:
            list.setSearch,
          placeholder: t(
            "list.search",
          ),
        }}
        filters={
          <SegmentedControl
            aria-label={t(
              "list.kind.label",
            )}
            dir={i18n.dir()}
            size="sm"
            className="md:w-80"
            value={kind}
            onValueChange={(value) =>
              list.setFilter(
                "kind",
                value === "all"
                  ? null
                  : value,
              )
            }
            options={[
              {
                value: "all",
                label: t(
                  "list.kind.all",
                ),
              },
              {
                value: "system",
                label: t(
                  "list.kind.system",
                ),
              },
              {
                value: "custom",
                label: t(
                  "list.kind.custom",
                ),
              },
            ]}
          />
        }
        status={
          query.isPending
            ? "loading"
            : query.isError
              ? "error"
              : "ready"
        }
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={isFiltered}
        onClearFilters={
          list.clearAll
        }
        isEmpty={
          visible.length === 0
        }
        empty={{
          icon: (
            <ShieldCheck
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(
            "list.empty.title",
          ),
          description: t(
            "list.empty.description",
          ),
          action:
            createButton,
        }}
      >
        <ul className="grid gap-3 p-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map(
            (role) => (
              <li key={role.id}>
                <RoleCard
                  role={role}
                  parent={
                    role.parentRoleId
                      ? byId.get(
                          role.parentRoleId,
                        )
                      : undefined
                  }
                />
              </li>
            ),
          )}
        </ul>
      </ListPageTemplate>

      <CreateRoleSheet
        open={createOpen}
        onOpenChange={
          setCreateOpen
        }
        roles={roles}
        onCreated={(roleId) =>
          navigate(
            `/security/roles/${roleId}?tab=access`,
          )
        }
      />
    </>
  );
}

function RoleCard({
  role,
  parent,
}: {
  role: Role;
  parent?: Role;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/roles",
    );

  return (
    <Link
      to={`/security/roles/${role.id}`}
      className="
        group
        flex
        h-full
        flex-col
        gap-3
        rounded-card
        border
        border-border
        bg-surface
        p-4
        transition-colors
        hover:border-brand-primary/60
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-focus-ring
      "
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate type-body font-semibold text-fg group-hover:text-brand-primary">
            {roleLabel(role)}
          </p>
        </div>

        <ChevronRight
          aria-hidden="true"
          className="mt-1 size-4 shrink-0 text-fg-muted rtl:rotate-180"
        />
      </div>

      {roleDescription(role) && (
        <p className="line-clamp-2 type-body-sm text-fg-secondary">
          {roleDescription(role)}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {role.isSystemRole && (
          <Badge variant="neutral">
            {t("badges.system")}
          </Badge>
        )}
        {!role.isActive && (
          <Badge variant="warning">
            {t("badges.inactive")}
          </Badge>
        )}
        {role.requiresMfa && (
          <Badge variant="info">
            {t("badges.mfa")}
          </Badge>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <RoleAppBadges
          role={role}
        />

        <span className="type-caption text-fg-muted">
          {t(
            "list.permissionsCount",
            {
              count:
                role.permissionCount,
            },
          )}
        </span>
      </div>

      {parent && (
        <p className="inline-flex items-center gap-1.5 type-caption text-fg-secondary">
          <GitFork
            aria-hidden="true"
            className="size-3.5"
          />
          {t(
            "list.inheritsFrom",
            {
              name:
                roleLabel(parent),
            },
          )}
        </p>
      )}
    </Link>
  );
}
