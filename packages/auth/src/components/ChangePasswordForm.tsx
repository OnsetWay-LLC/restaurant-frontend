import {
  useState,
} from "react";

import {
  zodResolver,
} from "@hookform/resolvers/zod";

import {
  AlertCircle,
  LockKeyhole,
} from "lucide-react";

import {
  useForm,
} from "react-hook-form";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  PasswordInput,
  toast,
} from "@onsetway/ui";

import {
  changePassword,
} from "../api";

import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from "../schemas";

import {
  updateAuthUser,
  useAuthSession,
} from "../session";

import {
  PasswordRequirements,
} from "./PasswordRequirements";

export interface ChangePasswordFormProps {
  onChanged?: () => void;
}

const EMPTY_VALUES: ChangePasswordFormValues = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

/*
 * ==========================================
 * CHANGE PASSWORD FORM (My Account)
 * ==========================================
 *
 * App Access Contract v1.2 §4
 * POST /security/users/:myId/change-password
 *
 * - SEC_CURRENT_PASSWORD_INVALID (422) →
 *   under "current password". NOT a
 *   sign-out.
 * - SEC_PASSWORD_REUSE_DENIED (422) → under
 *   "new password".
 * - SEC_CHANGE_PASSWORD_SELF_ONLY (403) and
 *   anything else → alert on top.
 * - Success: mustChangePassword → false in
 *   the session (hides the reminder banner).
 */
export function ChangePasswordForm({
  onChanged,
}: ChangePasswordFormProps) {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  const {
    t: tValidation,
  } =
    useTranslation(
      "validation",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const {
    t: tAuth,
  } =
    useTranslation(
      "auth",
    );

  const session =
    useAuthSession();

  const [
    alert,
    setAlert,
  ] =
    useState<string | null>(
      null,
    );

  const form =
    useForm<ChangePasswordFormValues>({
      resolver:
        zodResolver(
          changePasswordSchema,
        ),
      defaultValues:
        EMPTY_VALUES,
      mode:
        "onTouched",
    });

  const {
    errors,
    isSubmitting,
  } =
    form.formState;

  const newPassword =
    form.watch(
      "newPassword",
    );

  function fieldError(
    name: keyof ChangePasswordFormValues,
  ): string | undefined {
    const error =
      errors[name];

    if (!error?.message) {
      return undefined;
    }

    return error.type === "server"
      ? error.message
      : tValidation(
          error.message,
        );
  }

  /*
   * Move focus to the field the server
   * rejected, once the submit has settled
   * (focusing inside the handler gets lost
   * while the form is still submitting).
   */
  function focusField(
    name: keyof ChangePasswordFormValues,
  ) {
    window.setTimeout(() => {
      form.setFocus(name);
    }, 0);
  }

  const onSubmit =
    form.handleSubmit(
      async (values) => {
        setAlert(null);

        if (!session) {
          return;
        }

        try {
          const result =
            await changePassword({
              userId:
                session.user.id,
              currentPassword:
                values.currentPassword,
              newPassword:
                values.newPassword,
            });

          updateAuthUser({
            mustChangePassword:
              result.mustChangePassword,
          });

          form.reset(
            EMPTY_VALUES,
          );

          toast.success(
            t("password.success"),
          );

          onChanged?.();
        } catch (error) {
          const apiError =
            toApiError(
              error,
            );

          if (
            apiError.code ===
            "SEC_CURRENT_PASSWORD_INVALID"
          ) {
            form.setError(
              "currentPassword",
              {
                type: "server",
                message: tErrors(
                  "server.SEC_CURRENT_PASSWORD_INVALID",
                ),
              },
            );

            focusField(
              "currentPassword",
            );

            return;
          }

          if (
            apiError.code ===
            "SEC_PASSWORD_REUSE_DENIED"
          ) {
            form.setError(
              "newPassword",
              {
                type: "server",
                message: tErrors(
                  "server.SEC_PASSWORD_REUSE_DENIED",
                ),
              },
            );

            focusField(
              "newPassword",
            );

            return;
          }

          if (
            apiError.code ===
            "SEC_CHANGE_PASSWORD_SELF_ONLY"
          ) {
            setAlert(
              tErrors(
                "server.SEC_CHANGE_PASSWORD_SELF_ONLY",
              ),
            );

            return;
          }

          setAlert(
            apiError.kind === "network"
              ? tErrors("server.NETWORK")
              : apiError.status === 400
                ? t("password.errors.rejected")
                : tErrors("server.GENERIC"),
          );
        }
      },
    );

  const passwordLabels = {
    showLabel:
      tAuth("resetPassword.showPassword"),
    hideLabel:
      tAuth("resetPassword.hidePassword"),
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void onSubmit(event);
      }}
      className="space-y-5"
    >
      {alert && (
        <InfoBanner
          tone="danger"
          icon={<AlertCircle />}
          title={alert}
        />
      )}

      {/*
        * Wide: the policy on the start side,
        * the fields next to it (checked live
        * while typing). Phones: fields first.
        */}
      <div className="grid gap-5 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:items-start lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5 md:order-last">
          <FormField
            id="current-password"
            label={t("password.current")}
            required
            error={fieldError(
              "currentPassword",
            )}
          >
            <PasswordInput
              id="current-password"
              autoComplete="current-password"
              placeholder={t("password.currentPlaceholder")}
              {...passwordLabels}
              {...form.register(
                "currentPassword",
              )}
            />
          </FormField>

          <FormField
            id="new-password"
            label={t("password.new")}
            required
            error={fieldError(
              "newPassword",
            )}
          >
            <PasswordInput
              id="new-password"
              autoComplete="new-password"
              aria-describedby="change-password-requirements"
              placeholder={t("password.newPlaceholder")}
              {...passwordLabels}
              {...form.register(
                "newPassword",
              )}
            />
          </FormField>

          <FormField
            id="confirm-password"
            label={t("password.confirm")}
            required
            error={fieldError(
              "confirmPassword",
            )}
          >
            <PasswordInput
              id="confirm-password"
              autoComplete="new-password"
              placeholder={t("password.confirmPlaceholder")}
              {...passwordLabels}
              {...form.register(
                "confirmPassword",
              )}
            />
          </FormField>
        </div>

        <PasswordRequirements
          id="change-password-requirements"
          password={newPassword}
        />
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        isLoading={isSubmitting}
        loadingText={t("password.saving")}
      >
        <LockKeyhole
          aria-hidden="true"
          className="size-4"
        />
        {t("password.submit")}
      </Button>
    </form>
  );
}
