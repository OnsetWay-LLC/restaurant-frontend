import {
  useState,
} from "react";

import {
  CheckCircle2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";
import {
  forgotPassword,
} from "../api";

import type {
  AuthApiError,
} from "../types";
import {
  AuthLayout,
  ForgotPasswordForm,
} from "../components";

import type {
  ForgotPasswordFormValues,
} from "../schemas";

export function ForgotPasswordPage() {
  const {
    t: tAuth,
  } =
    useTranslation(
      "auth",
    );

  /*
   * TEMP state.
   *
   * Before backend:
   *
   * false
   * → show form
   *
   * true
   * → show generic success state
   */
  const [
    submitted,
    setSubmitted,
  ] =
    useState(false);

  const [
    isSubmitting,
    setIsSubmitting,
  ] =
    useState(false);

  const [
    error,
    setError,
  ] =
    useState<
      string
      | null
    >(null);

  async function handleForgotPassword(
  values:
    ForgotPasswordFormValues,
) {
  setError(
    null,
  );

  setIsSubmitting(
    true,
  );

  try {
    /*
     * ======================================
     * REAL FORGOT PASSWORD REQUEST
     * ======================================
     *
     * POST /auth/forgot-password
     *
     * Body:
     *
     * {
     *   email
     * }
     */
    const result =
      await forgotPassword({
        email:
          values.email,
      });

    /*
     * Backend intentionally returns:
     *
     * success = true
     *
     * whether the account exists or not.
     *
     * We do NOT expose account existence.
     */
    if (
      result.success
    ) {
      setSubmitted(
        true,
      );

      return;
    }

    /*
     * Defensive fallback.
     *
     * Contract currently says success=true
     * for successful processing.
     */
    setError(
      tAuth(
        "forgotPassword.errors.generic",
      ),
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
      case "EMAIL_DELIVERY_FAILED":
        setError(
          tAuth(
            "forgotPassword.errors.emailDeliveryFailed",
          ),
        );
        break;

      case "EMAIL_SERVICE_NOT_CONFIGURED":
        setError(
          tAuth(
            "forgotPassword.errors.emailServiceUnavailable",
          ),
        );
        break;

      case "NETWORK_ERROR":
        setError(
          tAuth(
            "forgotPassword.errors.network",
          ),
        );
        break;

      case "VALIDATION_ERROR":
        setError(
          tAuth(
            "forgotPassword.errors.invalidRequest",
          ),
        );
        break;

      default:
        setError(
          tAuth(
            "forgotPassword.errors.generic",
          ),
        );
        break;
    }
  } finally {
    setIsSubmitting(
      false,
    );
  }
}

  return (
    <AuthLayout
      title={
        submitted
          ? tAuth(
              "forgotPassword.successTitle",
            )
          : tAuth(
              "forgotPassword.title",
            )
      }

      subtitle={
        submitted
          ? tAuth(
              "forgotPassword.successMessage",
            )
          : tAuth(
              "forgotPassword.subtitle",
            )
      }
    >
      {submitted ? (
        /*
         * ==============================
         * SUCCESS STATE
         * ==============================
         */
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
              h-11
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
              "forgotPassword.backToSignIn",
            )}
          </Link>
        </div>
      ) : (
        /*
         * ==============================
         * FORM STATE
         * ==============================
         */
        <ForgotPasswordForm
          onSubmit={
            handleForgotPassword
          }

          isSubmitting={
            isSubmitting
          }

          error={
            error
          }
        />
      )}
    </AuthLayout>
  );
}