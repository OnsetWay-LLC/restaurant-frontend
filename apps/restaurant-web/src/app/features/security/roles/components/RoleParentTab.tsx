import {
  useMemo,
  useState,
} from "react";

import {
  GitFork,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Select,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import type {
  Role,
} from "../../users/users.types";

import {
  useSetRoleParent,
} from "../roles.queries";

import {
  descendantIds,
  inheritedFromParents,
  roleLabel,
} from "../role-logic";

const NONE = "__none__";

/*
 * ==========================================
 * PARENT ROLE TAB
 * ==========================================
 *
 * PUT /security/roles/:id/parent
 * (sec.role.update) — one parent, whose
 * permissions this role also gets
 * (rbac §22, §29).
 *
 * Only active roles are offered, never the
 * role itself or anything that already
 * inherits from it (that would be a loop —
 * the server also answers
 * ROLE_INHERITANCE_CYCLE).
 */
export function RoleParentTab({
  role,
  roles,
  editable,
}: {
  role: Role;
  roles: readonly Role[];
  editable: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/roles",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const setParent =
    useSetRoleParent(
      role.id,
      role.code,
    );

  const current =
    role.parentRoleId ?? "";

  const [
    picked,
    setPicked,
  ] =
    useState<string | null>(null);

  const value =
    picked ?? current;

  const [
    error,
    setError,
  ] =
    useState<string | null>(null);

  const options =
    useMemo(
      () => {
        const blocked =
          descendantIds(
            role.id,
            roles,
          );

        return roles.filter(
          (item) =>
            item.id !== role.id &&
            !blocked.has(item.id) &&
            (item.isActive ||
              item.id === current),
        );
      },
      [roles, role.id, current],
    );

  const parent =
    roles.find(
      (item) =>
        item.id === value,
    );

  const inheritedCount =
    useMemo(
      () =>
        value
          ? inheritedFromParents(
              {
                id: role.id,
                parentRoleId: value,
              },
              roles,
            ).size
          : 0,
      [value, role.id, roles],
    );

  const changed =
    value !== current;

  async function save() {
    setError(null);

    try {
      await setParent.mutateAsync(
        value || null,
      );

      setPicked(null);

      toast.success(
        value
          ? t("parent.saved", {
              name:
                parent ? roleLabel(parent) : "",
            })
          : t("parent.removed"),
      );
    } catch (caught) {
      const mapped =
        mapServerError(caught);

      setError(
        tErrors(
          mapped.alert?.messageKey ??
            "server.GENERIC",
          mapped.alert?.values,
        ),
      );
    }
  }

  return (
    <section className="max-w-2xl space-y-5">
      <div>
        <h2 className="type-section-title font-semibold text-fg">
          {t("parent.title")}
        </h2>
        <p className="mt-1 type-body-sm text-fg-secondary">
          {t(
            "parent.description",
          )}
        </p>
      </div>

      {error && (
        <InfoBanner
          tone="danger"
          icon={<GitFork />}
          title={error}
        />
      )}

      <FormField
        id="role-parent"
        label={t("parent.label")}
        description={
          value
            ? t(
                "parent.inheritsCount",
                {
                  count:
                    inheritedCount,
                },
              )
            : t("parent.noneHint")
        }
      >
        <Select
          aria-label={t(
            "parent.label",
          )}
          dir={i18n.dir()}
          disabled={
            !editable ||
            setParent.isPending
          }
          value={
            value || NONE
          }
          onValueChange={(next) => {
            setError(null);
            setPicked(
              next === NONE
                ? ""
                : next,
            );
          }}
          options={[
            {
              value: NONE,
              label: t(
                "parent.none",
              ),
            },
            ...options.map(
              (item) => ({
                value: item.id,
                label: roleLabel(item),
              }),
            ),
          ]}
        />
      </FormField>

      {parent &&
        !changed && (
          <Link
            to={`/security/roles/${parent.id}`}
            className="inline-flex items-center gap-1.5 type-body-sm font-medium text-brand-primary hover:underline"
          >
            <GitFork
              aria-hidden="true"
              className="size-4"
            />
            {t("parent.open", {
              name: roleLabel(parent),
            })}
          </Link>
        )}

      {editable && (
        <div className="flex gap-2">
          <Button
            disabled={!changed}
            isLoading={
              setParent.isPending
            }
            loadingText={t(
              "editor.saving",
            )}
            onClick={() => {
              void save();
            }}
          >
            {t("parent.save")}
          </Button>

          {changed && (
            <Button
              variant="outline"
              disabled={
                setParent.isPending
              }
              onClick={() => {
                setPicked(null);
                setError(null);
              }}
            >
              {t(
                "editor.discard",
              )}
            </Button>
          )}
        </div>
      )}

      <p className="type-caption text-fg-muted">
        {t("parent.signOutNote")}
      </p>
    </section>
  );
}
