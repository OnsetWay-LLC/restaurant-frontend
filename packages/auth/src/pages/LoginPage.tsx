import {
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  login,
} from "../api";

import {
  AuthLayout,
  LoginForm,
} from "../components";

import {
  clearPendingMfaChallenge,
  setAuthSession,
  setPendingMfaChallenge,
} from "../session";

import type {
  AuthApiError,
  LoginCredentials,
} from "../types";

export function LoginPage() {
  const navigate =
    useNavigate();

  const {
    t: tAuth,
  } =
    useTranslation(
      "auth",
    );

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
      string | null
    >(null);

  async function handleLogin(
    credentials:
      LoginCredentials,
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
       * REAL BACKEND LOGIN
       * ======================================
       *
       * POST /auth/login
       */
      const result =
        await login(
          credentials,
        );

      /*
       * ======================================
       * MFA REQUIRED
       * ======================================
       *
       * Password is valid,
       * but authentication is not complete.
       */
      if (
        result.nextStep ===
        "MFA_REQUIRED"
      ) {
        /*
         * Keep challenge in memory.
         *
         * Never expose challengeToken
         * through URL/query parameters.
         */
        setPendingMfaChallenge(
          result.challenge,
        );

        navigate(
          "/mfa",
          {
            replace:
              true,
          },
        );

        return;
      }

              /*
          * ======================================
          * AUTHENTICATED
          * ======================================
          *
          * Password authentication is complete.
          *
          * Backend returned:
          *
          * accessToken
          * refreshToken
          * expiresAt
          * sessionId
          * user
          */
          if (
            result.nextStep ===
            "AUTHENTICATED"
          ) {
            /*
            * Store the complete authenticated
            * session.
            *
            * Do not store password.
            */
            setAuthSession(
              result.session,
            );

            /*
            * Defensive cleanup.
            *
            * A normal non-MFA login must not
            * leave an old MFA challenge behind.
            */
            clearPendingMfaChallenge();

            /*
            * PHASE AC will later load:
            *
            * GET /security/me/access-profile
            *
            * before deciding final application
            * routing.
            *
            * For now /apps is the temporary
            * authenticated landing page.
            */
            navigate(
              "/apps",
              {
                replace:
                  true,
              },
            );

            return;
          }
    } catch (
      caughtError
    ) {
      /*
       * auth.api.ts already normalizes
       * Axios / Backend errors.
       */
      const authError =
        caughtError as
          AuthApiError;

      switch (
        authError.code
      ) {
        case "INVALID_CREDENTIALS":
          setError(
            tAuth(
              "login.errors.invalidCredentials",
            ),
          );
          break;

        case "SEC_ACCOUNT_LOCKED":
          setError(
            tAuth(
              "login.errors.accountLocked",
            ),
          );
          break;
          case "MFA_EMAIL_NOT_AVAILABLE":
        setError(
          tAuth(
            "login.errors.mfaEmailNotAvailable",
          ),
        );
        break;

      case "EMAIL_DELIVERY_FAILED":
        setError(
          tAuth(
            "login.errors.emailDeliveryFailed",
          ),
        );
        break;

      case "EMAIL_SERVICE_NOT_CONFIGURED":
        setError(
          tAuth(
            "login.errors.emailServiceUnavailable",
          ),
        );
        break;
        case "NETWORK_ERROR":
          setError(
            tAuth(
              "login.errors.network",
            ),
          );
          break;

        default:
          setError(
            tAuth(
              "login.errors.generic",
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
        tAuth(
          "login.title",
        )
      }

      subtitle={
        tAuth(
          "login.subtitle",
        )
      }
    >
      <LoginForm
        onSubmit={
          handleLogin
        }

        isSubmitting={
          isSubmitting
        }

        error={
          error
        }

        onCredentialsChange={() => {
          setError(
            null,
          );
        }}
      />
    </AuthLayout>
  );
}