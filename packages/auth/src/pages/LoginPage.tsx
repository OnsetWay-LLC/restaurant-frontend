import {
  useEffect,
  useState,
} from "react";

import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  ShieldAlert,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  InfoBanner,
} from "@onsetway/ui";

import {
  login,
} from "../api";

import {
  AuthLayout,
  LoginForm,
} from "../components";

import {
  buildMfaUrl,
  clearPendingMfaChallenge,
  clearLoginReason,
  goToAfterSignIn,
  parseLoginReason,
  readLoginReason,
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

  /*
   * Page the user was trying to open
   * (sanitized again before use).
   */
  const [
    searchParams,
  ] =
    useSearchParams();

  const returnTo =
    searchParams.get(
      "returnTo",
    );

  /*
   * Why we were sent here (e.g. roles changed
   * → AUTHORIZATION_CHANGED). Unknown values
   * are ignored.
   */
  const [
    reason,
  ] =
    useState(
      () =>
        parseLoginReason(
          searchParams.get(
            "reason",
          ),
        ) ??
        readLoginReason(),
    );

  /*
   * Shown once: a later visit to /login
   * starts clean.
   */
  useEffect(() => {
    clearLoginReason();
  }, []);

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

        /*
         * Carry returnTo through MFA.
         */
        navigate(
          buildMfaUrl(
            returnTo,
          ),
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
            * Back to the page the user asked
            * for, otherwise /apps (which loads
            * GET /security/me/access-profile).
            */
            goToAfterSignIn(
              returnTo,
              navigate,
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

        /*
         * 403, not 401: no token was issued.
         * Just explain it (Email Verification
         * v1.3 §1.3).
         */
        case "EMAIL_NOT_VERIFIED":
          setError(
            tAuth(
              "login.errors.emailNotVerified",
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
      {reason ===
        "authorization-changed" && (
        <InfoBanner
          tone="info"
          icon={<ShieldAlert />}
          className="mb-5"
          title={tAuth(
            "login.reasons.authorizationChanged.title",
          )}
          description={tAuth(
            "login.reasons.authorizationChanged.description",
          )}
        />
      )}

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