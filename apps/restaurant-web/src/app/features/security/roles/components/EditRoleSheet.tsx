import {
  useEffect,
} from "react";

import {
  Controller,
} from "react-hook-form";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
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
  useUpdateRole,
} from "../roles.queries";

import {
  roleDetailsPatch,
  roleDetailsSchema,
  type RoleDetailsValues,
} from "../role-logic";

/*
 * ==========================================
 * EDIT ROLE DETAILS
 * ==========================================
 *
 * PATCH /security/roles/:id (sec.role.update)
 * { name?, description?, requires_mfa? }
 *
 * The owner's own roles only (system roles
 * are read-only). Only what changed is sent;
 * nothing changed → just close.
 */
export function EditRoleSheet({
  role,
  open,
  onOpenChange,
}: {
  role: Role;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/roles",
    );

  const update =
    useUpdateRole(
      role.id,
      role.code,
    );

  const defaults: RoleDetailsValues = {
    name: role.name,
    description:
      role.description ?? "",
    requiresMfa:
      role.requiresMfa,
  };

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<RoleDetailsValues>({
      schema:
        roleDetailsSchema,
      defaultValues:
        defaults,
      fieldCodes: {
        ROLE_NAME_ALREADY_EXISTS: "name",
        // X2 §1: a role can't be renamed to the CFO
        CFO_ROLE_IS_UNIQUE: "name",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  useEffect(() => {
    if (open) {
      form.reset(defaults);
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, role.id]);

  const onSubmit =
    submit(
      async (values) => {
        const patch =
          roleDetailsPatch(
            role,
            values,
          );

        if (Object.keys(patch).length === 0) {
          toast.info(
            t("edit.noChanges"),
          );
          onOpenChange(false);
          return;
        }

        const saved =
          await update.mutateAsync(
            patch,
          );

        toast.success(
          t("edit.saved", {
            name: saved.name,
          }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("edit.title", {
        name: role.name,
      })}
      description={t(
        "edit.description",
      )}
      submitLabel={t("edit.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
    >
      <FormField
        id="edit-role-name"
        label={t("create.name")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="edit-role-name"
          autoComplete="off"
          maxLength={100}
          {...form.register("name")}
        />
      </FormField>

      <FormField
        id="edit-role-description"
        label={`${t("create.descriptionLabel")} (${t("create.optional")})`}
        error={fieldErrorText(
          errors.description,
          t,
        )}
      >
        <Textarea
          id="edit-role-description"
          rows={3}
          maxLength={500}
          {...form.register(
            "description",
          )}
        />
      </FormField>

      <Controller
        control={form.control}
        name="requiresMfa"
        render={({ field }) => (
          <label
            htmlFor="edit-role-mfa"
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
              id="edit-role-mfa"
              checked={field.value}
              onCheckedChange={
                field.onChange
              }
            />
          </label>
        )}
      />
    </FormSheet>
  );
}
