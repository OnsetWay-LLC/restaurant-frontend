import {
  useMemo,
  useState,
} from "react";

import {
  AppWindow,
  Copy,
  GitFork,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  ShieldAlert,
  Trash2,
} from "lucide-react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  Can,
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  DeleteEntityDialog,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  InfoBanner,
  UnsavedChangesBar,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
  type FormAlert,
} from "../../../lib/server-errors";

import {
  usePageTitle,
} from "../../../shell/breadcrumb";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  FormAlertBox,
} from "../../../templates/FormAlertBox";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  APP_ACCESS_PERMISSION,
  appAccessState,
  APP_CODES,
  parsePermissionCode,
} from "../permissions/permission-model";

import {
  usePermissionMatrixText,
} from "../permissions/use-permission-matrix-text";

import {
  usePermissionCatalog,
  useRoleCatalog,
} from "../users/users.queries";

import {
  CreateRoleSheet,
} from "./components/CreateRoleSheet";

import {
  EditRoleSheet,
} from "./components/EditRoleSheet";

import {
  RoleAppBadges,
} from "./components/RoleAppBadges";

import {
  RoleAccessTab,
  RolePermissionsTab,
} from "./components/RoleEditorTabs";

import {
  RoleParentTab,
} from "./components/RoleParentTab";

import {
  useDeleteRole,
  useReplaceRolePermissions,
  useRole,
} from "./roles.queries";

import {
  applyWithViewRule,
  diffDraft,
  draftFromRole,
  draftToPermissions,
  canCopyRole,
  inheritedFromParents,
  isRoleEditable,
  roleDescription,
  roleLabel,
  type RoleDraft,
} from "./role-logic";

/*
 * ==========================================
 * ROLE — /security/roles/:roleId
 * ==========================================
 *
 * GET /security/roles/:id (sec.permission.view)
 *
 * Tabs (in the URL):
 * - access       which apps the role opens
 *                (app.*.access) — first, it
 *                is the owner's first question
 * - permissions  the matrix (thing × View /
 *                Add / Edit + other actions)
 * - parent       one parent role to inherit
 *
 * access + permissions are ONE draft saved
 * with ONE PUT …/permissions (full
 * replacement): sticky "unsaved changes" bar,
 * confirm with a summary, guard before
 * leaving. sec.role.update edits custom
 * roles; system roles are read-only ("Create
 * a similar role" copies them).
 */
export function RoleDetailPage() {
  const {
    roleId = "",
  } =
    useParams();

  const navigate =
    useNavigate();

  const {
    t,
  } =
    useTranslation(
      "restaurant/roles",
    );

  const {
    t: tPermissions,
  } =
    useTranslation(
      "restaurant/permissions",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const query =
    useRole(roleId);

  const role =
    query.data;

  const label =
    role
      ? roleLabel(role)
      : "";

  usePageTitle(label || undefined);

  const rolesQuery =
    useRoleCatalog(true);

  const catalog =
    usePermissionCatalog(true);

  const catalogCodes =
    useMemo(
      () => new Set((catalog.data ?? []).map((item) => item.code)),
      [catalog.data],
    );

  const roles =
    useMemo(
      () => rolesQuery.data ?? [],
      [rolesQuery.data],
    );

  const text =
    usePermissionMatrixText();

  const canUpdate =
    useCan(
      "sec.role.update",
    );

  const {
    profile,
  } =
    useAccessProfile();

  const editable =
    role
      ? isRoleEditable(
          role,
          canUpdate,
        )
      : false;

  /*
   * ---------- Draft ----------
   */
  const original =
    useMemo(
      () =>
        role
          ? draftFromRole(role)
          : new Map<string, "allow" | "deny">(),
      [role],
    );

  /*
   * null = no edits yet. Tied to the role
   * version it was made from.
   */
  const [
    edit,
    setEdit,
  ] =
    useState<{
      base: RoleDraft;
      draft: RoleDraft;
    } | null>(null);

  const draft =
    edit &&
    edit.base === original
      ? edit.draft
      : original;

  const changes =
    useMemo(
      () =>
        diffDraft(
          original,
          draft,
        ),
      [original, draft],
    );

  const dirty =
    editable &&
    changes.total > 0;

  const inherited =
    useMemo(
      () =>
        role
          ? inheritedFromParents(
              role,
              roles,
            )
          : new Map<string, "allow" | "deny">(),
      [role, roles],
    );

  function change(
    codes: string[],
    state: "none" | "allow" | "deny",
  ) {
    const result =
      applyWithViewRule(
        draft,
        codes,
        state,
        catalogCodes,
        inherited,
      );

    setEdit({
      base: original,
      draft: result.draft,
    });

    if (result.viewAdded.length > 0) {
      toast.info(t("permissions.viewAutoAdded"));
    } else if (result.actionsRemoved.length > 0) {
      toast.info(t("permissions.viewRemovedActions"));
    }

    setSaveAlert(null);
  }

  function discard() {
    setEdit(null);
    setSaveAlert(null);
  }

  /*
   * ---------- Save ----------
   */
  const replace =
    useReplaceRolePermissions(
      roleId,
      role?.code,
    );

  const [
    confirmOpen,
    setConfirmOpen,
  ] =
    useState(false);

  const [
    saveAlert,
    setSaveAlert,
  ] =
    useState<FormAlert | null>(null);

  const heldByMe =
    Boolean(
      role &&
        profile?.roles.includes(
          role.code,
        ),
    );

  async function save() {
    try {
      await replace.mutateAsync(
        draftToPermissions(draft),
      );

      setEdit(null);
      setSaveAlert(null);

      toast.success(
        t("editor.saved", {
          name: label,
        }),
      );
    } catch (error) {
      const mapped =
        mapServerError(error);

      /*
       * Keep the edits; explain on the
       * page (escalation lists what's
       * missing).
       */
      setSaveAlert(
        mapped.alert ?? {
          messageKey:
            "server.GENERIC",
        },
      );

      throw error;
    }
  }

  /*
   * ---------- Create a similar role ----------
   */
  const [
    copyOpen,
    setCopyOpen,
  ] =
    useState(false);

  /*
   * ---------- Edit details / delete ----------
   * (the owner's own roles only)
   */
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

  const remove =
    useDeleteRole(
      roleId,
      role?.code,
    );

  /*
   * ---------- Status ----------
   */
  const status =
    query.isPending
      ? "loading"
      : query.isError
        ? [400, 404].includes(
            toApiError(query.error)
              .status ?? 0,
          )
          ? "notFound"
          : "error"
        : "ready";

  const opensNoApp =
    role &&
    APP_CODES.every(
      (app) => {
        const state =
          appAccessState(
            app,
            draft,
            inherited,
          );

        return (
          state !== "allow" &&
          state !== "inherited"
        );
      },
    );

  const summaryNames = (
    codes: string[],
  ) =>
    codes.map((code) => {
      const parsed =
        parsePermissionCode(code);

      const app =
        APP_CODES.find(
          (item) =>
            APP_ACCESS_PERMISSION[item] ===
            code,
        );

      return app
        ? tPermissions(
            `apps.${app}.title`,
          )
        : `${text.labels.resource(
            parsed.resource,
            parsed.resource,
          )} · ${text.labels.action(
            parsed.action,
          )}`;
    });

  return (
    <>
      <DetailPageTemplate
        status={status}
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/security/roles",
          label: t("detail.back"),
        }}
        tabsLabel={t(
          "detail.tabsLabel",
        )}
        header={{
          title: label,
          subtitle:
            role
              ? roleDescription(role) ||
                undefined
              : undefined,
          badges: role ? (
            <>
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
              <RoleAppBadges
                role={role}
              />
            </>
          ) : undefined,
          actions: role ? (
            <div className="flex flex-wrap gap-2">
              {/* X2 §1: the CFO role is unique — no copy */}
              {canCopyRole(role) && (
              <Can permission="sec.role.create">
                <Button
                  variant={
                    role.isSystemRole
                      ? "primary"
                      : "outline"
                  }
                  onClick={() =>
                    setCopyOpen(true)
                  }
                >
                  <Copy
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t(
                    "detail.createSimilar",
                  )}
                </Button>
              </Can>
              )}
              {editable && (
                <>
                  <Button
                    variant="outline"
                    onClick={() =>
                      setEditOpen(true)
                    }
                  >
                    <Pencil
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("edit.button")}
                  </Button>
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
                </>
              )}
            </div>
          ) : undefined,
        }}
        notices={
          role ? (
            <div className="grid gap-2">
              {role.isSystemRole && (
                <InfoBanner
                  tone="info"
                  icon={<Lock />}
                  title={t(
                    "notices.system.title",
                  )}
                  description={t(
                    "notices.system.description",
                  )}
                />
              )}

              {!role.isSystemRole &&
                !canUpdate && (
                  <InfoBanner
                    tone="neutral"
                    icon={<Lock />}
                    title={t(
                      "notices.readOnly",
                    )}
                  />
                )}

              {opensNoApp && (
                <InfoBanner
                  tone="warning"
                  icon={<AppWindow />}
                  title={t(
                    "notices.noApp.title",
                  )}
                  description={t(
                    "notices.noApp.description",
                  )}
                />
              )}

              {heldByMe &&
                editable && (
                  <InfoBanner
                    tone="warning"
                    icon={<LogOut />}
                    title={t(
                      "notices.heldByMe",
                    )}
                  />
                )}

              <FormAlertBox
                alert={saveAlert}
              />
            </div>
          ) : undefined
        }
        tabs={
          role
            ? [
                {
                  value: "access",
                  label: t(
                    "detail.tabs.access",
                  ),
                  icon: <AppWindow />,
                  content: (
                    <RoleAccessTab
                      draft={draft}
                      inherited={inherited}
                      editable={editable}
                      onChange={change}
                    />
                  ),
                },
                {
                  value: "permissions",
                  label: t(
                    "detail.tabs.permissions",
                  ),
                  icon: <KeyRound />,
                  count:
                    draft.size,
                  content: (
                    <RolePermissionsTab
                      catalog={
                        catalog.data ?? []
                      }
                      catalogLoading={
                        catalog.isPending
                      }
                      draft={draft}
                      inherited={inherited}
                      editable={editable}
                      onChange={change}
                    />
                  ),
                },
                {
                  value: "parent",
                  label: t(
                    "detail.tabs.parent",
                  ),
                  icon: <GitFork />,
                  content: (
                    <RoleParentTab
                      role={role}
                      roles={roles}
                      editable={editable}
                    />
                  ),
                },
              ]
            : []
        }
      />

      {dirty && (
        <UnsavedChangesBar
          className="mt-6"
          message={t(
            "editor.unsaved",
            {
              count:
                changes.total,
            },
          )}
          discardLabel={t(
            "editor.discard",
          )}
          saveLabel={t(
            "editor.save",
          )}
          savingLabel={t(
            "editor.saving",
          )}
          isSaving={
            replace.isPending
          }
          onDiscard={discard}
          onSave={() =>
            setConfirmOpen(true)
          }
        />
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={
          setConfirmOpen
        }
        title={t(
          "editor.confirm.title",
          {
            name: label,
          },
        )}
        description={t(
          "editor.confirm.description",
        )}
        cancelLabel={t(
          "editor.confirm.cancel",
        )}
        confirmLabel={t(
          "editor.save",
        )}
        confirmLoadingLabel={t(
          "editor.saving",
        )}
        confirmVariant="primary"
        onConfirm={save}
        onConfirmError={(error) => {
          const mapped =
            mapServerError(error);

          toast.error(
            tErrors(
              mapped.alert?.messageKey ??
                "server.GENERIC",
              mapped.alert?.values,
            ),
          );

          setConfirmOpen(false);
        }}
      >
        <ChangeSummary
          added={summaryNames(
            changes.added,
          )}
          removed={summaryNames(
            changes.removed,
          )}
          changed={summaryNames(
            changes.changed,
          )}
          heldByMe={heldByMe}
        />
      </ConfirmDialog>

      <LeavePageGuard
        when={dirty}
      />

      {role && editOpen && (
        <EditRoleSheet
          role={role}
          open={editOpen}
          onOpenChange={
            setEditOpen
          }
        />
      )}

      {role && deleteOpen && (
        <DeleteEntityDialog
          open={deleteOpen}
          onOpenChange={
            setDeleteOpen
          }
          name={label}
          description={t(
            "remove.description",
          )}
          request={() =>
            remove.mutateAsync()
          }
          onDone={() =>
            navigate(
              "/security/roles",
            )
          }
        />
      )}

      {role && (
        <CreateRoleSheet
          open={copyOpen}
          onOpenChange={
            setCopyOpen
          }
          roles={roles}
          initialCopyFromId={
            role.id
          }
          onCreated={(newId) =>
            navigate(
              `/security/roles/${newId}?tab=access`,
            )
          }
        />
      )}
    </>
  );
}

/*
 * What the save will do, in words.
 */
function ChangeSummary({
  added,
  removed,
  changed,
  heldByMe,
}: {
  added: string[];
  removed: string[];
  changed: string[];
  heldByMe: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/roles",
    );

  const block = (
    title: string,
    items: string[],
    tone: string,
  ) =>
    items.length > 0 && (
      <div>
        <p className={`type-body-sm font-semibold ${tone}`}>
          {title}
        </p>
        <ul className="mt-1 max-h-28 list-disc space-y-0.5 overflow-y-auto ps-5 type-caption text-fg-secondary">
          {items.map(
            (item) => (
              <li key={item}>
                {item}
              </li>
            ),
          )}
        </ul>
      </div>
    );

  return (
    <div className="space-y-3">
      {block(
        t("editor.confirm.added", {
          count: added.length,
        }),
        added,
        "text-success",
      )}
      {block(
        t("editor.confirm.removed", {
          count: removed.length,
        }),
        removed,
        "text-danger",
      )}
      {block(
        t("editor.confirm.changed", {
          count: changed.length,
        }),
        changed,
        "text-warning",
      )}

      <p className="inline-flex items-start gap-2 rounded-input bg-warning/10 px-3 py-2 type-caption text-fg-secondary">
        <ShieldAlert
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-warning"
        />
        {heldByMe
          ? t("editor.confirm.signOutSelf")
          : t("editor.confirm.signOutOthers")}
      </p>
    </div>
  );
}
