import {
  useEffect,
} from "react";

import {
  Copy,
} from "lucide-react";

import {
  Controller,
} from "react-hook-form";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Select,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../users/components/field-error";

import type {
  Role,
} from "../../users/users.types";

import {
  useCloneRole,
  useCreateRole,
} from "../roles.queries";

import {
  CREATE_ROLE_DEFAULTS,
  canCopyRole,
  cloneRoleName,
  createRoleSchema,
  generateRoleCode,
  roleDescription,
  roleLabel,
  type CreateRoleFormValues,
} from "../role-logic";

/*
 * Radix Select items can't use "".
 */
const EMPTY = "__empty__";

/*
 * ==========================================
 * NEW ROLE
 * ==========================================
 *
 * POST /security/roles (sec.role.create)
 * { code, name, description, requires_mfa }
 *
 * - the owner only types a name (Arabic or
 *   English). The code the contract needs is
 *   made for them and never shown
 *   (generateRoleCode); if it is taken we
 *   retry with a random tail
 * - two roles can't share a name (checked
 *   here and by the server:
 *   ROLE_NAME_ALREADY_EXISTS)
 * - "Start from" another role = "Create a
 *   similar role": POST /roles/:id/clone
 *   copies its permissions and parent in one
 *   step (after-test contract §F). Opened
 *   from a role, the name is suggested
 *   ("Copy of …") and 2FA follows the source
 * - a new role opens no app and does nothing
 *   yet: we open it on "App access"
 */
export function CreateRoleSheet({
  open,
  onOpenChange,
  roles,
  initialCopyFromId = "",
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: readonly Role[];
  initialCopyFromId?: string;
  onCreated?: (roleId: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/roles",
    );

  const createRole =
    useCreateRole();

  const cloneRole =
    useCloneRole();

  const fromRole =
    roles.find(
      (item) =>
        item.id ===
        initialCopyFromId,
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<CreateRoleFormValues>({
      schema:
        createRoleSchema,
      defaultValues:
        CREATE_ROLE_DEFAULTS,
      fieldCodes: {
        ROLE_NAME_ALREADY_EXISTS: "name",
        // X2 §1: only one CFO role
        CFO_ROLE_IS_UNIQUE: "name",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  /*
   * Fresh form each time it opens (with the
   * role to copy, when opened from a role).
   */
  useEffect(() => {
    if (open) {
      form.reset({
        ...CREATE_ROLE_DEFAULTS,
        copyFromRoleId:
          initialCopyFromId,
        name: fromRole
          ? cloneRoleName(
              roleLabel(fromRole),
            )
          : "",
        description: fromRole
          ? roleDescription(fromRole)
          : "",
        requiresMfa:
          fromRole?.requiresMfa ??
          false,
      });
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialCopyFromId]);

  const onSubmit =
    submit(
      async (values) => {
        const name =
          values.name.trim();

        if (
          roles.some(
            (item) =>
              [item.name, roleLabel(item)].some(
                (existing) =>
                  existing
                    .trim()
                    .toLowerCase() ===
                  name.toLowerCase(),
              ),
          )
        ) {
          form.setError(
            "name",
            {
              type: "server",
              message: t(
                "create.errors.nameTaken",
              ),
            },
            {
              shouldFocus: true,
            },
          );

          return;
        }

        const source =
          roles.find(
            (item) =>
              item.id ===
              values.copyFromRoleId,
          );

        const role =
          await createWithFreshCode({
            name,
            description:
              values.description.trim(),
            requiresMfa:
              values.requiresMfa,
            sourceRoleId:
              source?.id,
          });

        toast.success(
          source
            ? t("clone.created", {
                name: role.name,
                source: roleLabel(source),
              })
            : t("create.created", {
                name: role.name,
              }),
        );

        onOpenChange(false);

        onCreated?.(role.id);
      },
    );

  /*
   * The hidden code must be unique: when
   * the server says it's taken, try again
   * with a random tail (twice at most).
   */
  async function createWithFreshCode({
    name,
    description,
    requiresMfa,
    sourceRoleId,
  }: {
    name: string;
    description: string;
    requiresMfa: boolean;
    sourceRoleId?: string;
  }) {
    for (
      let attempt = 0;
      ;
      attempt += 1
    ) {
      const body = {
        code:
          generateRoleCode(
            name,
            attempt,
          ),
        name,
        ...(description
          ? {
              description,
            }
          : {}),
        requires_mfa:
          requiresMfa,
      };

      try {
        return sourceRoleId
          ? await cloneRole.mutateAsync({
              sourceRoleId,
              body,
            })
          : await createRole.mutateAsync(
              body,
            );
      } catch (error) {
        if (
          attempt < 2 &&
          toApiError(error).code ===
            "ROLE_CODE_ALREADY_EXISTS"
        ) {
          continue;
        }

        throw error;
      }
    }
  }

  const copyFromRoleId =
    form.watch(
      "copyFromRoleId",
    );

  const optional = (label: string) =>
    `${label} (${t("create.optional")})`;

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        fromRole
          ? t("clone.title", {
              name: roleLabel(fromRole),
            })
          : t("create.title")
      }
      description={
        fromRole
          ? t("clone.description")
          : t("create.description")
      }
      submitLabel={
        fromRole
          ? t("clone.submit")
          : t("create.submit")
      }
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
    >
      <FormField
        id="role-name"
        label={t("create.name")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="role-name"
          autoComplete="off"
          maxLength={100}
          placeholder={t(
            "create.namePlaceholder",
          )}
          {...form.register("name")}
        />
      </FormField>

      <FormField
        id="role-description"
        label={optional(
          t("create.descriptionLabel"),
        )}
        error={fieldErrorText(
          errors.description,
          t,
        )}
      >
        <Textarea
          id="role-description"
          rows={2}
          maxLength={500}
          {...form.register(
            "description",
          )}
        />
      </FormField>

      <Controller
        control={form.control}
        name="copyFromRoleId"
        render={({ field }) => (
          <FormField
            id="role-copy-from"
            label={optional(
              t("create.copyFrom"),
            )}
            description={t(
              "create.copyFromHint",
            )}
          >
            <Select
              aria-label={t(
                "create.copyFrom",
              )}
              dir={i18n.dir()}
              value={
                field.value ||
                EMPTY
              }
              onValueChange={(value) =>
                field.onChange(
                  value === EMPTY
                    ? ""
                    : value,
                )
              }
              options={[
                {
                  value: EMPTY,
                  label: t(
                    "create.copyFromNone",
                  ),
                },
                ...roles.filter(canCopyRole).map(
                  (role) => ({
                    value: role.id,
                    label: t(
                      "create.copyFromOption",
                      {
                        name: roleLabel(role),
                        count:
                          role.permissionCount,
                      },
                    ),
                  }),
                ),
              ]}
            />
          </FormField>
        )}
      />

      <CloneSummary
        source={roles.find(
          (item) =>
            item.id ===
            copyFromRoleId,
        )}
        roles={roles}
      />

      <Controller
        control={form.control}
        name="requiresMfa"
        render={({ field }) => (
          <label
            htmlFor="role-mfa"
            className="flex cursor-pointer items-start justify-between gap-4 rounded-card border border-border p-4"
          >
            <span>
              <span className="block type-body-sm font-medium text-fg">
                {t("create.mfa")}
              </span>
              <span className="mt-0.5 block type-caption text-fg-secondary">
                {t("create.mfaHint")}
              </span>
            </span>

            <Switch
              id="role-mfa"
              checked={field.value}
              onCheckedChange={
                field.onChange
              }
            />
          </label>
        )}
      />

      {!copyFromRoleId && (
        <p className="type-caption text-fg-muted">
          {t("create.finalNote")}
        </p>
      )}
    </FormSheet>
  );
}

/*
 * What "Start from" will copy, in words:
 * "It takes 91 permissions from «Branch
 * manager». It also inherits from «…»."
 */
function CloneSummary({
  source,
  roles,
}: {
  source: Role | undefined;
  roles: readonly Role[];
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/roles",
    );

  if (!source) {
    return null;
  }

  const parent =
    source.parentRoleId
      ? roles.find(
          (item) =>
            item.id ===
            source.parentRoleId,
        )
      : undefined;

  return (
    <p className="flex items-start gap-2 rounded-input border border-brand-primary/25 bg-brand-primary/5 px-3 py-2.5 type-body-sm text-fg">
      <Copy
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-brand-primary"
      />
      <span>
        {t("clone.willCopy", {
          count:
            source.permissionCount,
          source: roleLabel(source),
        })}
        {parent && (
          <>
            {" "}
            {t("clone.willInherit", {
              parent: roleLabel(parent),
            })}
          </>
        )}
      </span>
    </p>
  );
}
