import {
  useState,
} from "react";

import {
  KeyRound,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  Can,
  useCan,
} from "@onsetway/access-control";

import {
  useAuthSession,
} from "@onsetway/auth";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
} from "@onsetway/ui";

import {
  usePageTitle,
} from "../../../shell/breadcrumb";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  AssignRoleSheet,
} from "./components/AssignRoleSheet";

import {
  EditUserSheet,
} from "./components/EditUserSheet";

import {
  UserGeneralTab,
} from "./components/UserGeneralTab";

import {
  UserPermissionsTab,
} from "./components/UserPermissionsTab";

import {
  UserRolesTab,
} from "./components/UserRolesTab";

import {
  UserStatusBadge,
} from "./components/UserStatusBadge";

import {
  UserStatusButton,
} from "./components/UserStatusButton";

import {
  UserWarnings,
} from "./components/UserWarnings";

import {
  DeleteUserDialog,
} from "./components/DeleteUserDialog";

import {
  availableStatusActions,
  canDeleteUser,
} from "./user-status";

import {
  useUser,
} from "./users.queries";


/*
 * ==========================================
 * USER PROFILE — /security/users/:userId
 * ==========================================
 *
 * Header: name, status, warnings, actions.
 * Tabs (in the URL, ?tab=):
 * - general      sec.user.view
 * - roles        sec.scope.view
 * - permissions  sec.permission.view (lazy)
 *
 * Actions (sec.user.update):
 * - Add role (active users)
 * - Edit: name + default branch
 *   (PATCH, App Access v1.2 §3)
 * - Suspend / Reactivate / Terminate
 *   (PATCH { status }) — hidden on your own
 *   profile: nobody changes their own status
 */
export function UserProfilePage() {
  const {
    userId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  const query =
    useUser(
      userId,
    );

  const user =
    query.data;

  usePageTitle(
    user?.fullName,
  );

  const canViewRoles =
    useCan(
      "sec.scope.view",
    );

  const canViewPermissions =
    useCan(
      "sec.permission.view",
    );

  const session =
    useAuthSession();

  const isSelf =
    Boolean(user) &&
    session?.user.id ===
      user?.id;

  const [
    assignOpen,
    setAssignOpen,
  ] =
    useState(false);

  const [
    editOpen,
    setEditOpen,
  ] =
    useState(false);

  const [
    deleteOpen,
    setDeleteOpen,
  ] =
    useState(false);

  const navigate =
    useNavigate();

  const status =
    query.isPending
      ? "loading"
      : query.isError
        ? toApiError(query.error)
            .status === 404 ||
          toApiError(query.error)
            .status === 400
          ? "notFound"
          : "error"
        : "ready";

  return (
    <>
      <DetailPageTemplate
        status={status}
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/security/users",
          label: t("profile.back"),
        }}
        tabsLabel={t(
          "profile.tabsLabel",
        )}
        notices={
          user ? (
            <UserWarnings
              user={user}
            />
          ) : undefined
        }
        header={{
          title:
            user?.fullName ?? "",
          avatarName:
            user?.fullName ?? "",
          subtitle: user ? (
            <span dir="ltr">
              @{user.username}
              {user.email
                ? ` · ${user.email}`
                : ""}
            </span>
          ) : undefined,
          status: user ? (
            <UserStatusBadge
              status={user.status}
            />
          ) : undefined,
          badges:
            user?.mfaEnabled ? (
              <Badge variant="info">
                <ShieldCheck
                  aria-hidden="true"
                  className="size-3.5"
                />
                {t(
                  "profile.badges.mfa",
                )}
              </Badge>
            ) : undefined,
          actions: user ? (
            <Can permission="sec.user.update">
              <Button
                variant="outline"
                onClick={() =>
                  setEditOpen(
                    true,
                  )
                }
              >
                <Pencil
                  aria-hidden="true"
                  className="size-4"
                />
                {t(
                  "profile.actions.edit",
                )}
              </Button>

              {(isSelf
                ? []
                : availableStatusActions(
                    user.status,
                  )
              ).map(
                (action) => (
                  <UserStatusButton
                    key={action}
                    user={user}
                    action={action}
                  />
                ),
              )}

              {canDeleteUser(
                user,
                session?.user.id,
              ) && (
                <Button
                  variant="destructive-outline"
                  onClick={() =>
                    setDeleteOpen(true)
                  }
                >
                  <Trash2
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("remove.button")}
                </Button>
              )}

              {canViewRoles &&
                user.status ===
                  "active" && (
                  <Button
                    onClick={() =>
                      setAssignOpen(
                        true,
                      )
                    }
                  >
                    <Plus
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t(
                      "profile.actions.addRole",
                    )}
                  </Button>
                )}
            </Can>
          ) : undefined,
        }}
        tabs={
          user
            ? [
                {
                  value:
                    "general",
                  label: t(
                    "profile.tabs.general",
                  ),
                  icon: (
                    <UserRound />
                  ),
                  content: (
                    <UserGeneralTab
                      user={user}
                    />
                  ),
                },
                {
                  value:
                    "roles",
                  label: t(
                    "profile.tabs.roles",
                  ),
                  icon: (
                    <Users />
                  ),
                  hidden:
                    !canViewRoles,
                  content: (
                    <UserRolesTab
                      user={user}
                      onAddRole={() =>
                        setAssignOpen(
                          true,
                        )
                      }
                    />
                  ),
                },
                {
                  value:
                    "permissions",
                  label: t(
                    "profile.tabs.permissions",
                  ),
                  icon: (
                    <KeyRound />
                  ),
                  hidden:
                    !canViewPermissions,
                  content: (
                    <UserPermissionsTab
                      user={user}
                    />
                  ),
                },
              ]
            : []
        }
      />

      {user && deleteOpen && (
        <DeleteUserDialog
          user={user}
          onOpenChange={
            setDeleteOpen
          }
          onDone={() =>
            navigate(
              "/security/users",
            )
          }
        />
      )}

      {user && (
        <>
          <AssignRoleSheet
            user={user}
            open={assignOpen}
            onOpenChange={
              setAssignOpen
            }
          />

          <EditUserSheet
            user={user}
            open={editOpen}
            onOpenChange={
              setEditOpen
            }
          />
        </>
      )}
    </>
  );
}
