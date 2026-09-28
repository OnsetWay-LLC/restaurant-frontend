import {
  useMemo,
  useState,
} from "react";

import {
  Plus,
  Users,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  Can,
} from "@onsetway/access-control";

import {
  formatDateTime,
  formatRelativeTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Avatar,
  Badge,
  Button,
  DataTable,
  SegmentedControl,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  CreateUserSheet,
} from "./components/CreateUserSheet";

import {
  EmailVerificationBadge,
} from "./components/EmailVerificationBadge";

import {
  UserStatusBadge,
} from "./components/UserStatusBadge";

import {
  useRoleNames,
} from "./use-role-names";

import {
  useUsersList,
} from "./users.queries";

import {
  USER_STATUSES,
  type UserListItem,
  type UserStatus,
} from "./users.types";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * USERS LIST — /security/users
 * ==========================================
 *
 * GET /security/users (sec.user.view)
 * - search / status / page live in the URL
 * - previous rows stay while the next page
 *   loads (no flicker)
 * - table on desktop, cards on phones
 * - "Add user" (sec.user.create):
 *   POST /security/users (App Access v1.2 §2)
 */
export function UsersListPage() {
  const {
    t,
    i18n: i18next,
  } =
    useTranslation(
      "restaurant/users",
    );

  const navigate =
    useNavigate();

  const list =
    useListUrlState([
      "status",
    ]);

  const statusFilter =
    USER_STATUSES.includes(
      list.filters.status as UserStatus,
    )
      ? (list.filters.status as UserStatus)
      : undefined;

  const query =
    useUsersList({
      page: list.page,
      limit: PAGE_SIZE,
      search:
        list.search ||
        undefined,
      status:
        statusFilter,
    });

  const roleName =
    useRoleNames();

  const [
    createOpen,
    setCreateOpen,
  ] =
    useState(false);

  const locale =
    i18next.resolvedLanguage ??
    "en";

  const users =
    query.data?.items ?? [];

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(
      1,
      Math.ceil(
        total /
          PAGE_SIZE,
      ),
    );

  const columns =
    useMemo<DataTableColumnDef<UserListItem>[]>(
      () => [
        {
          accessorKey:
            "fullName",
          header: t(
            "list.columns.user",
          ),
          cell: ({ row }) => (
            <UserCell
              user={row.original}
            />
          ),
        },
        {
          accessorKey:
            "email",
          header: t(
            "list.columns.contact",
          ),
          enableSorting: false,
          cell: ({ row }) => (
            <div
              dir="ltr"
              className="min-w-0 text-start rtl:text-end"
            >
              <p className="truncate type-body-sm text-fg">
                {row.original.email ?? "—"}
              </p>
              {!row.original.emailVerified && (
                <div className="mt-1">
                  <EmailVerificationBadge
                    verified={false}
                  />
                </div>
              )}
              {row.original.phone && (
                <p className="truncate type-caption text-fg-muted">
                  {row.original.phone}
                </p>
              )}
            </div>
          ),
        },
        {
          accessorKey:
            "roleCodes",
          header: t(
            "list.columns.roles",
          ),
          enableSorting: false,
          cell: ({ row }) => (
            <RoleBadges
              codes={
                row.original.roleCodes
              }
              roleName={roleName}
            />
          ),
        },
        {
          accessorKey:
            "status",
          header: t(
            "list.columns.status",
          ),
          cell: ({ row }) => (
            <UserStatusBadge
              status={
                row.original.status
              }
            />
          ),
        },
        {
          accessorKey:
            "lastLoginAt",
          header: t(
            "list.columns.lastLogin",
          ),
          cell: ({ row }) => (
            <LastLogin
              value={
                row.original.lastLoginAt
              }
              locale={locale}
            />
          ),
        },
      ],
      [t, roleName, locale],
    );

  return (
    <>
      <ListPageTemplate
        title={t("list.title")}
        description={t(
          "list.description",
        )}
        total={total}
        primaryAction={
          <Can permission="sec.user.create">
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
              {t("list.add")}
            </Button>
          </Can>
        }
        search={{
          value:
            list.search,
          onChange:
            list.setSearch,
          placeholder: t(
            "list.searchPlaceholder",
          ),
        }}
        filters={
          <div className="w-full md:w-[30rem]">
            <SegmentedControl
              aria-label={t(
                "list.statusFilter",
              )}
              dir={i18n.dir()}
              size="sm"
              value={
                statusFilter ??
                "all"
              }
              onValueChange={(value) =>
                list.setFilter(
                  "status",
                  value === "all"
                    ? null
                    : value,
                )
              }
              options={[
                "all",
                ...USER_STATUSES,
              ].map(
                (value) => ({
                  value,
                  label: t(
                    `list.status.${value}`,
                  ),
                }),
              )}
            />
          </div>
        }
        status={
          query.isPending
            ? "loading"
            : query.isError
              ? "error"
              : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={
          Boolean(
            list.search,
          ) ||
          Boolean(
            statusFilter,
          )
        }
        onClearFilters={
          list.clearAll
        }
        isEmpty={
          users.length === 0
        }
        empty={{
          icon: (
            <Users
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
        }}
        pagination={{
          page: Math.min(
            list.page,
            pageCount,
          ),
          pageCount,
          onPageChange:
            list.setPage,
        }}
      >
        <div
          className={`
            transition-opacity
            ${
              query.isPlaceholderData
                ? "opacity-60"
                : ""
            }
          `}
          aria-busy={
            query.isFetching
          }
        >
          {/* Desktop: table */}
          <div className="hidden md:block">
            <DataTable
              data={users}
              columns={columns}
            />
          </div>

          {/* Phones: cards */}
          <ul className="divide-y divide-border md:hidden">
            {users.map(
              (user) => (
                <li
                  key={user.id}
                  className="space-y-2 px-4 py-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <UserCell user={user} />
                    <UserStatusBadge
                      status={
                        user.status
                      }
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 ps-12">
                    {!user.emailVerified && (
                      <EmailVerificationBadge
                        verified={false}
                      />
                    )}
                    <RoleBadges
                      codes={
                        user.roleCodes
                      }
                      roleName={roleName}
                    />
                    <LastLogin
                      value={
                        user.lastLoginAt
                      }
                      locale={locale}
                    />
                  </div>
                </li>
              ),
            )}
          </ul>
        </div>
      </ListPageTemplate>

      {/*
          New users have no roles yet: land on
          their Roles tab to give them one.
        */}
      <CreateUserSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(userId) =>
          navigate(
            `/security/users/${userId}?tab=roles`,
          )
        }
      />
    </>
  );
}

/*
 * Avatar + name (link to the profile) +
 * @username.
 */
function UserCell({
  user,
}: {
  user: UserListItem;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar
        name={user.fullName}
        size="md"
      />

      <div className="min-w-0">
        <Link
          to={`/security/users/${user.id}`}
          aria-label={t(
            "list.openProfile",
            {
              name:
                user.fullName,
            },
          )}
          className="
            block
            truncate
            font-medium
            text-fg
            hover:text-brand-primary
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
            rounded-sm
          "
        >
          {user.fullName}
        </Link>

        <p
          dir="ltr"
          className="truncate type-caption text-fg-muted rtl:text-end"
        >
          @{user.username}
        </p>
      </div>
    </div>
  );
}

function RoleBadges({
  codes,
  roleName,
}: {
  codes: string[];
  roleName: (code: string) => string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  if (codes.length === 0) {
    return (
      <span className="type-caption text-fg-muted">
        {t("list.noRoles")}
      </span>
    );
  }

  const shown =
    codes.slice(0, 2);

  const hidden =
    codes.slice(2);

  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map(
        (code) => (
          <Badge
            key={code}
            variant="neutral"
          >
            {roleName(code)}
          </Badge>
        ),
      )}

      {hidden.length > 0 && (
        <span
          title={hidden
            .map(roleName)
            .join(", ")}
        >
          <Badge variant="neutral">
            {t("list.moreRoles", {
              count:
                hidden.length,
            })}
          </Badge>
        </span>
      )}
    </div>
  );
}

function LastLogin({
  value,
  locale,
}: {
  value: string | null;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  if (!value) {
    return (
      <span className="type-caption text-fg-muted">
        {t("list.neverSignedIn")}
      </span>
    );
  }

  return (
    <time
      dateTime={value}
      title={formatDateTime(
        value,
        locale,
      )}
      className="type-body-sm text-fg-secondary"
    >
      {formatRelativeTime(
        value,
        locale,
      )}
    </time>
  );
}
