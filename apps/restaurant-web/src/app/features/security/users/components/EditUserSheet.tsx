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
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../../lib/idempotency";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  buildUserPatch,
  editUserSchema,
  userToEditValues,
} from "../user-form";

import {
  useUpdateUser,
} from "../users.queries";

import type {
  EditUserFormValues,
  UserDetail,
} from "../users.types";

import {
  DefaultBranchField,
} from "./DefaultBranchField";

import {
  fieldErrorText,
} from "./field-error";

/*
 * ==========================================
 * EDIT USER
 * ==========================================
 *
 * PATCH /security/users/:id — sec.user.update
 * (App Access Contract v1.2 §3)
 *
 * Only the full name and the default branch
 * can change (username / email / phone
 * can't). Only changed fields are sent;
 * Save stays off until something changes.
 * New Idempotency-Key each time it opens.
 */
export function EditUserSheet({
  user,
  open,
  onOpenChange,
}: {
  /*
   * The profile's record or a list row.
   */
  user: Pick<UserDetail, "id" | "fullName" | "defaultBranchId">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  const updateUser =
    useUpdateUser(
      user.id,
    );

  const {
    key: idempotencyKey,
    renew: renewIdempotencyKey,
  } =
    useIdempotencyKey();

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<EditUserFormValues>({
      schema:
        editUserSchema,
      defaultValues:
        userToEditValues(user),
      fieldCodes: {
        BRANCH_NOT_FOUND:
          "defaultBranchId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  /*
   * Fresh values + a new operation key every
   * time the sheet opens.
   */
  useEffect(() => {
    if (open) {
      form.reset(
        userToEditValues(user),
      );
      clearAlert();
      renewIdempotencyKey();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onSubmit =
    submit(
      async (values) => {
        const body =
          buildUserPatch(
            user,
            values,
          );

        if (
          Object.keys(body)
            .length === 0
        ) {
          onOpenChange(false);

          return;
        }

        try {
          await updateUser.mutateAsync({
            body,
            idempotencyKey,
          });
        } catch (error) {
          if (
            !shouldKeepIdempotencyKey(
              error,
            )
          ) {
            renewIdempotencyKey();
          }

          throw error;
        }

        toast.success(
          t("form.saved"),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("form.editTitle", {
        name: user.fullName,
      })}
      description={t(
        "form.editDescription",
      )}
      submitLabel={t("form.save")}
      submitDisabled={!isDirty}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
    >
      <FormField
        id="user-full-name"
        label={t("form.fullName")}
        required
        error={fieldErrorText(
          errors.fullName,
          t,
        )}
      >
        <Input
          id="user-full-name"
          autoComplete="off"
          maxLength={200}
          {...form.register(
            "fullName",
          )}
        />
      </FormField>

      <Controller
        control={form.control}
        name="defaultBranchId"
        render={({ field }) => (
          <DefaultBranchField
            value={field.value}
            onChange={field.onChange}
            error={fieldErrorText(
              errors.defaultBranchId,
              t,
            )}
          />
        )}
      />
    </FormSheet>
  );
}
