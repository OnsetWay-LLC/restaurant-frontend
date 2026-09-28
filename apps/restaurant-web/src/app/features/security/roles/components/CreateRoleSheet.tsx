import {
  useEffect,
} from "react";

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
  mapServerError,
} from "../../../../lib/server-errors";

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
  replaceRolePermissions,
} from "../roles.api";

import {
  useCreateRole,
} from "../roles.queries";

import {
  CREATE_ROLE_DEFAULTS,
  createRoleSchema,
  generateRoleCode,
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
 *   here, the server only checks codes)
 * - the name can't be changed later (the
 *   contract has no edit)
 * - "Start from": copy another role's
 *   permissions right after creating
 *   (PUT …/permissions) — the quick way to a
 *   custom version of a system role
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

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const createRole =
    useCreateRole();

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
              item.name
                .trim()
                .toLowerCase() ===
              name.toLowerCase(),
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

        const role =
          await createWithFreshCode({
            name,
            description:
              values.description.trim(),
            requiresMfa:
              values.requiresMfa,
          });

        const source =
          roles.find(
            (item) =>
              item.id ===
              values.copyFromRoleId,
          );

        if (
          source &&
          source.permissions.length > 0
        ) {
          try {
            await replaceRolePermissions(
              role.id,
              source.permissions,
            );

            toast.success(
              t("create.createdCopied", {
                name: role.name,
                source: source.name,
              }),
            );
          } catch (error) {
            /*
             * The role exists; only the copy
             * failed (e.g. permissions you
             * don't hold yourself).
             */
            const mapped =
              mapServerError(error);

            toast.warning(
              t("create.createdCopyFailed", {
                name: role.name,
              }),
              {
                description: tErrors(
                  mapped.alert?.messageKey ??
                    "server.GENERIC",
                  mapped.alert?.values,
                ),
                duration: 9000,
              },
            );
          }
        } else {
          toast.success(
            t("create.created", {
              name: role.name,
            }),
          );
        }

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
  }: {
    name: string;
    description: string;
    requiresMfa: boolean;
  }) {
    for (
      let attempt = 0;
      ;
      attempt += 1
    ) {
      try {
        return await createRole.mutateAsync({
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
        });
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

  const optional = (label: string) =>
    `${label} (${t("create.optional")})`;

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("create.title")}
      description={t(
        "create.description",
      )}
      submitLabel={t("create.submit")}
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
                ...roles.map(
                  (role) => ({
                    value: role.id,
                    label: t(
                      "create.copyFromOption",
                      {
                        name: role.name,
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

      <p className="type-caption text-fg-muted">
        {t("create.finalNote")}
      </p>
    </FormSheet>
  );
}
