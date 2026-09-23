import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  CheckCircle2,
  Link2Off,
  LoaderCircle,
  RotateCcw,
} from "lucide-react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  resetPassword,
  validateResetPasswordToken,
} from "../api";

import {
  AuthLayout,
  ResetPasswordForm,
} from "../components";

import type {
  AuthApiError,
} from "../types";

import type {
  ResetPasswordFormValues,
} from "../schemas";

/*
 * ==========================================
 * RESET PASSWORD VIEW STATE
 * ==========================================
 */
type ResetPasswordView =
  | "validating"
  | "validationError"
  | "invalid"
  | "form"
  | "success";

type ResetPasswordSubmitError =
  | "network"
  | "passwordRejected"
  | "generic"
  | null;

type ResetPasswordValidationError =
  | "network"
  | "generic"
  | null;

export function ResetPasswordPage() {
  const {
    t: tAuth,
  } =
    useTranslation(
      "auth",
    );

  /*
   * ==========================================
   * READ TOKEN FROM URL
   * ==========================================
   *
   * Example:
   *
   * /reset-password?token=ABC123
   */
  const [
    searchParams,
  ] =
    useSearchParams();

  /*
   * Important:
   *
   * Do NOT persist this token in:
   *
   * localStorage ❌
   * sessionStorage ❌
   * persisted Zustand ❌
   * IndexedDB / SQLite ❌
   */
  const resetToken =
    searchParams
      .get(
        "token",
      )
      ?.trim() ??
    "";

  /*
   * If token exists:
   *
   * validating
   *
   * If URL contains no token:
   *
   * invalid
   */
  const [
    view,
    setView,
  ] =
    useState<ResetPasswordView>(
      resetToken
        ? "validating"
        : "invalid",
    );

  const [
    isSubmitting,
    setIsSubmitting,
  ] =
    useState(false);

  const [
    submitErrorType,
    setSubmitErrorType,
  ] =
    useState<
      ResetPasswordSubmitError
    >(null);

  const [
    validationErrorType,
    setValidationErrorType,
  ] =
    useState<
      ResetPasswordValidationError
    >(null);

  /*
   * ==========================================
   * TRANSLATED SUBMIT ERROR
   * ==========================================
   */
  const submitError =
    submitErrorType ===
    "network"
      ? tAuth(
          "resetPassword.errors.network",
        )
      : submitErrorType ===
          "passwordRejected"
        ? tAuth(
            "resetPassword.errors.passwordRejected",
          )
        : submitErrorType ===
            "generic"
          ? tAuth(
              "resetPassword.errors.generic",
            )
          : null;

  /*
   * ==========================================
   * VALIDATE RESET TOKEN
   * ==========================================
   */
  const validateToken =
    useCallback(
      async () => {
        if (
          !resetToken
        ) {
          setView(
            "invalid",
          );

          return;
        }

        setValidationErrorType(
          null,
        );

        setView(
          "validating",
        );

        try {
          /*
           * POST
           * /auth/reset-password/validate
           */
          const result =
            await validateResetPasswordToken(
              {
                token:
                  resetToken,
              },
            );

          if (
            result.valid
          ) {
            setView(
              "form",
            );

            return;
          }

          /*
           * Backend returned:
           *
           * {
           *   valid: false
           * }
           */
          setView(
            "invalid",
          );
        } catch (
          caughtError
        ) {
          const authError =
            caughtError as
              AuthApiError;

          /*
           * Backend may return the reset
           * token error either through:
           *
           * valid=false
           *
           * or an error code.
           */
          if (
            authError.code ===
            "INVALID_OR_EXPIRED_RESET_TOKEN"
          ) {
            setView(
              "invalid",
            );

            return;
          }

          if (
            authError.code ===
            "NETWORK_ERROR"
          ) {
            setValidationErrorType(
              "network",
            );
          } else {
            setValidationErrorType(
              "generic",
            );
          }

          setView(
            "validationError",
          );
        }
      },
      [
        resetToken,
      ],
    );

  /*
   * ==========================================
   * VALIDATE ON PAGE LOAD
   * ==========================================
   */
  useEffect(
    () => {
      void validateToken();
    },
    [
      validateToken,
    ],
  );

  /*
   * ==========================================
   * RESET PASSWORD
   * ==========================================
   */
  async function handleResetPassword(
    values:
      ResetPasswordFormValues,
  ) {
    if (
      !resetToken
    ) {
      setView(
        "invalid",
      );

      return;
    }

    setSubmitErrorType(
      null,
    );

    setIsSubmitting(
      true,
    );

    try {
      /*
       * POST
       * /auth/reset-password
       *
       * Frontend sends:
       *
       * token
       * newPassword
       *
       * API layer converts:
       *
       * newPassword
       * ↓
       * new_password
       *
       * confirmPassword is NOT sent.
       */
      const result =
        await resetPassword({
          token:
            resetToken,

          newPassword:
            values.password,
        });

      if (
        result.success
      ) {
        /*
         * Token is no longer needed
         * after successful reset.
         *
         * Remove it from browser URL
         * so it does not remain visible
         * in the address bar.
         */
        window.history.replaceState(
          {},
          "",
          "/reset-password",
        );

        setView(
          "success",
        );

        return;
      }

      setSubmitErrorType(
        "generic",
      );
    } catch (
      caughtError
    ) {
      const authError =
        caughtError as
          AuthApiError;

      switch (
        authError.code
      ) {
        /*
         * Token may have been valid
         * when page loaded,
         *
         * but expired / got used
         * before user submitted.
         */
        case "INVALID_OR_EXPIRED_RESET_TOKEN":
          setView(
            "invalid",
          );
          break;

        /*
         * Backend remains final
         * authority for password policy.
         */
        case "VALIDATION_ERROR":
          setSubmitErrorType(
            "passwordRejected",
          );
          break;

        case "NETWORK_ERROR":
          setSubmitErrorType(
            "network",
          );
          break;

        default:
          setSubmitErrorType(
            "generic",
          );
          break;
      }
    } finally {
      setIsSubmitting(
        false,
      );
    }
  }

  /*
   * ==========================================
   * VALIDATING
   * ==========================================
   */
  if (
    view ===
    "validating"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "resetPassword.validatingTitle",
          )
        }

        subtitle={
          tAuth(
            "resetPassword.validatingMessage",
          )
        }
      >
        <div
          className="
            py-4
            text-center
          "
        >
          <LoaderCircle
            aria-hidden="true"

            className="
              mx-auto
              size-10

              animate-spin

              text-brand-primary
            "
          />
        </div>
      </AuthLayout>
    );
  }

  /*
   * ==========================================
   * VALIDATION REQUEST FAILED
   * ==========================================
   *
   * This does NOT mean the token
   * itself is invalid.
   */
  if (
    view ===
    "validationError"
  ) {
    const validationMessage =
      validationErrorType ===
      "network"
        ? tAuth(
            "resetPassword.validationNetworkMessage",
          )
        : tAuth(
            "resetPassword.validationErrorMessage",
          );

    return (
      <AuthLayout
        title={
          tAuth(
            "resetPassword.validationErrorTitle",
          )
        }

        subtitle={
          validationMessage
        }
      >
        <div
          className="
            space-y-4
            text-center
          "
        >
          <button
            type="button"

            onClick={() => {
              void validateToken();
            }}

            className="
              inline-flex
              min-h-11

              items-center
              justify-center
              gap-2

              rounded-button

              bg-action-primary

              px-6

              type-body
              font-semibold

              text-action-primary-fg

              transition-colors

              hover:bg-action-primary-hover

              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-focus-ring
            "
          >
            <RotateCcw
              aria-hidden="true"

              className="
                size-4
              "
            />

            {tAuth(
              "resetPassword.retryValidation",
            )}
          </button>

          <div>
            <Link
              to="/forgot-password"

              className="
                type-body-sm
                font-medium

                text-brand-primary

                hover:underline

                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-focus-ring
              "
            >
              {tAuth(
                "resetPassword.requestNewLink",
              )}
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  /*
   * ==========================================
   * INVALID / EXPIRED / USED TOKEN
   * ==========================================
   */
  if (
    view ===
    "invalid"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "resetPassword.invalidLinkTitle",
          )
        }

        subtitle={
          tAuth(
            "resetPassword.invalidLinkMessage",
          )
        }
      >
        <div
          className="
            space-y-6
            text-center
          "
        >
          <div
            className="
              mx-auto

              flex
              size-12

              items-center
              justify-center

              rounded-full

              border
              border-warning/20

              bg-warning/10

              text-warning
            "
          >
            <Link2Off
              aria-hidden="true"

              className="
                size-6
              "
            />
          </div>

          <Link
            to="/forgot-password"

            className="
              inline-flex
              min-h-11

              items-center
              justify-center

              rounded-button

              bg-action-primary

              px-6

              type-body
              font-semibold

              text-action-primary-fg

              transition-colors

              hover:bg-action-primary-hover

              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-focus-ring
            "
          >
            {tAuth(
              "resetPassword.requestNewLink",
            )}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  /*
   * ==========================================
   * SUCCESS
   * ==========================================
   */
  if (
    view ===
    "success"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "resetPassword.successTitle",
          )
        }

        subtitle={
          tAuth(
            "resetPassword.successMessage",
          )
        }
      >
        <div
          className="
            space-y-6
            text-center
          "
        >
          <div
            className="
              mx-auto

              flex
              size-12

              items-center
              justify-center

              rounded-full

              border
              border-success/20

              bg-success/10

              text-success
            "
          >
            <CheckCircle2
              aria-hidden="true"

              className="
                size-6
              "
            />
          </div>

          <Link
            to="/login"

            className="
              inline-flex
              min-h-11

              items-center
              justify-center

              rounded-button

              bg-action-primary

              px-6

              type-body
              font-semibold

              text-action-primary-fg

              transition-colors

              hover:bg-action-primary-hover

              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-focus-ring
            "
          >
            {tAuth(
              "resetPassword.backToSignIn",
            )}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  /*
   * ==========================================
   * VALID TOKEN — RESET FORM
   * ==========================================
   */
  return (
    <AuthLayout
      title={
        tAuth(
          "resetPassword.title",
        )
      }

      subtitle={
        tAuth(
          "resetPassword.subtitle",
        )
      }
    >
      <ResetPasswordForm
        onSubmit={
          handleResetPassword
        }

        isSubmitting={
          isSubmitting
        }

        error={
          submitError
        }
      />
    </AuthLayout>
  );
}