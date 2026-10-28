import {
  useMemo,
  useState,
} from "react";

import {
  Ban,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserRound,
  UserX,
  Users,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  Can,
  useCan,
} from "@onsetway/access-control";

import {
  useAuthSession,
} from "@onsetway/auth";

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
  RowActionsMenu,
  SegmentedControl,
  type DataTableColumnDef,
  type RowActionItem,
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
  EditUserSheet,
} from "./components/EditUserSheet";

import {
  EmailVerificationBadge,
} from "./components/EmailVerificationBadge";

import {
  UserStatusBadge,
} from "./components/UserStatusBadge";

import {
  UserStatusButton,
} from "./components/UserStatusButton";

import {
  DeleteUserDialog,
} from "./components/DeleteUserDialog";

import {
  useRoleNames,
} from "./use-role-names";

import {
  availableStatusActions,
  canDeleteUser,
} from "./user-status";

import {
  useUsersList,
  useUserStatusCounts,
} from "./users.queries";

import {
  USER_STATUSES,
  type UserListItem,
  type UserStatus,
  type UserStatusAction,
} from "./users.types";

const STATUS_ACTION_ICON = {
  suspend: Ban,
  reactivate: RotateCcw,
  terminate: UserX,
} as const;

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

  const counts =
    useUserStatusCounts(
      list.search ||
        undefined,
    );

  const roleName =
    useRoleNames();

  const [
    createOpen,
    setCreateOpen,
  ] =
    useState(false);

  /*
   * Row ⋯ menu → edit sheet / status dialog
   * for that row (one at a time).
   */
  const [
    editing,
    setEditing,
  ] =
    useState<UserListItem | null>(null);

  const [
    statusChange,
    setStatusChange,
  ] =
    useState<{
      user: UserListItem;
      action: UserStatusAction;
    } | null>(null);

  const canUpdate =
    useCan(
      "sec.user.update",
    );

  const [
    deleting,
    setDeleting,
  ] =
    useState<UserListItem | null>(null);

  const session =
    useAuthSession();

  const rowActions =
    (user: UserListItem): RowActionItem[] => {
      const items: RowActionItem[] = [
        {
          id: "open",
          label: t(
            "list.actions.open",
          ),
          icon: <UserRound />,
          onSelect: () =>
            navigate(
              `/security/users/${user.id}`,
            ),
        },
      ];

      if (!canUpdate) {
        return items;
      }

      items.push({
        id: "edit",
        label: t(
          "profile.actions.edit",
        ),
        icon: <Pencil />,
        onSelect: () =>
          setEditing(user),
      });

      /*
       * Nobody changes their own status.
       */
      if (
        session?.user.id !==
        user.id
      ) {
        availableStatusActions(
          user.status,
        ).forEach(
          (action, index) => {
            const Icon =
              STATUS_ACTION_ICON[action];

            items.push({
              id: action,
              label: t(
                `status.actions.${action}`,
              ),
              icon: <Icon />,
              destructive:
                action !==
                "reactivate",
              separatorBefore:
                index === 0,
              onSelect: () =>
                setStatusChange({
                  user,
                  action,
                }),
            });
          },
        );
      }

      if (
        canDeleteUser(
          user,
          session?.user.id,
        )
      ) {
        items.push({
          id: "delete",
          label: t(
            "remove.button",
          ),
          icon: <Trash2 />,
          destructive: true,
          separatorBefore: true,
          onSelect: () =>
            setDeleting(user),
        });
      }

      return items;
    };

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
        {
          id: "actions",
          enableSorting: false,
          header: () => (
            <span className="sr-only">
              {t(
                "list.columns.actions",
              )}
            </span>
          ),
          cell: ({ row }) => (
            <div className="flex justify-end">
              <RowActionsMenu
                dir={i18n.dir()}
                label={t(
                  "list.actions.label",
                  {
                    name: row.original
                      .fullName,
                  },
                )}
                items={rowActions(
                  row.original,
                )}
              />
            </div>
          ),
        },
      ],
      // rowActions only changes with these
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, roleName, locale, canUpdate, session?.user.id],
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
          <div className="w-full lg:w-[34rem] lg:shrink-0">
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
                  count:
                    counts.data?.[
                      value as
                        | "all"
                        | UserStatus
                    ],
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
        error={query.error}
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
              className="rounded-none border-0"
            />
          </div>

          {/* Phones: cards */}
          <ul className="divide-y divide-table-divider md:hidden">
            {users.map(
              (user) => (
                <li
                  key={user.id}
                  className="space-y-2 px-4 py-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <UserCell user={user} />
                    <div className="flex shrink-0 items-center gap-2">
                      <UserStatusBadge
                        status={
                          user.status
                        }
                      />
                      <RowActionsMenu
                        dir={i18n.dir()}
                        label={t(
                          "list.actions.label",
                          {
                            name: user.fullName,
                          },
                        )}
                        items={rowActions(
                          user,
                        )}
                      />
                    </div>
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

      {editing && (
        <EditUserSheet
          user={editing}
          open
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}

      {/*
          Mounted per opening: a fresh
          Idempotency-Key each time.
        */}
      {deleting && (
        <DeleteUserDialog
          key={deleting.id}
          user={{
            id: deleting.id,
            fullName:
              deleting.fullName,
          }}
          onOpenChange={(open) => {
            if (!open) {
              setDeleting(null);
            }
          }}
        />
      )}

      {statusChange && (
        <UserStatusButton
          key={`${statusChange.user.id}-${statusChange.action}`}
          user={statusChange.user}
          action={statusChange.action}
          open
          onOpenChange={(open) => {
            if (!open) {
              setStatusChange(null);
            }
          }}
        />
      )}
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
            font-semibold
            text-fg
            transition-colors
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

/*
 * Outlined role pill: calmer than the tinted
 * status badge next to it.
 */
const ROLE_PILL =
  "border-border-strong/70 bg-surface text-fg";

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
      <span className="type-caption italic text-fg-muted">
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
            className={ROLE_PILL}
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
          <Badge
            variant="neutral"
            className={ROLE_PILL}
          >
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

  /*
   * Time of this render's data, read once.
   */
  const [
    now,
  ] =
    useState(
      () => Date.now(),
    );

  if (!value) {
    return (
      <span className="type-caption text-fg-muted">
        {t("list.neverSignedIn")}
      </span>
    );
  }

  /*
   * Signed in a moment ago: green, with a
   * small dot ("online-ish" at a glance).
   */
  const recent =
    now -
      new Date(value).getTime() <
    5 * 60_000;

  return (
    <time
      dateTime={value}
      title={formatDateTime(
        value,
        locale,
      )}
      className={`
        inline-flex
        items-center
        gap-1.5
        type-body-sm
        ${
          recent
            ? "font-medium text-success"
            : "text-fg-secondary"
        }
      `}
    >
      {recent && (
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-success"
        />
      )}
      {formatRelativeTime(
        value,
        locale,
      )}
    </time>
  );
}
