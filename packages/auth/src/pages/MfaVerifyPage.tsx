import {
  useEffect,
  useState,
} from "react";

import {
  
  MailCheck,
  ShieldX,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  resendEmailOtp,
  verifyEmailOtp,
} from "../api";

import {
  AuthLayout,
  EmailOtpForm,
} from "../components";

import {
  buildLoginUrl,
  clearPendingMfaChallenge,
  getPendingMfaChallenge,
  goToAfterSignIn,
  setAuthSession,
  setPendingMfaChallenge,
} from "../session";

import type {
  AuthApiError,
} from "../types";

import type {
  MfaCodeFormValues,
} from "../schemas";

/*
 * ==========================================
 * MFA PAGE STATUS
 * ==========================================
 */
type MfaVerifyStatus =
  | "active"
  | "expired"
  | "unavailable"
  | "locked"
  ;

/*
 * ==========================================
 * RESEND COOLDOWN
 * ==========================================
 *
 * Backend contract currently defines
 * a 60-second resend cooldown.
 *
 * Backend remains the source of truth.
 *
 * If Backend returns retry_after_seconds,
 * we use that value instead.
 */
const MFA_RESEND_COOLDOWN_SECONDS =
  60;

/*
 * setTimeout's maximum delay (~24.8 days).
 * Longer delays fire immediately.
 */
const MAX_TIMEOUT_MS =
  2_147_483_647;

export function MfaVerifyPage() {

  const navigate =
  useNavigate();

  /*
   * Destination after sign-in, carried from
   * /login?returnTo=...
   */
  const [
    searchParams,
  ] =
    useSearchParams();

  const returnTo =
    searchParams.get(
      "returnTo",
    );

  const {
    t: tAuth,
  } =
    useTranslation(
      "auth",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  /*
   * ==========================================
   * PENDING CHALLENGE
   * ==========================================
   *
   * Created after:
   *
   * POST /auth/login
   *
   * when Backend returns:
   *
   * mfa_required = true
   */
  const [
    challenge,
    setChallenge,
  ] =
    useState(
      () =>
        getPendingMfaChallenge(),
    );

  /*
   * ==========================================
   * INITIAL STATUS
   * ==========================================
   */
  const [
    status,
    setStatus,
  ] =
    useState<MfaVerifyStatus>(
      () => {
        const current =
          getPendingMfaChallenge();

        if (
          !current
        ) {
          return "unavailable";
        }

        const challengeExpiresAt =
          Date.parse(
            current
              .challengeExpiresAt,
          );

        if (
          Number.isFinite(
            challengeExpiresAt,
          ) &&
          challengeExpiresAt <=
            Date.now()
        ) {
          return "expired";
        }

        return "active";
      },
    );

  const [
    isSubmitting,
    setIsSubmitting,
  ] =
    useState(false);

  const [
    isResending,
    setIsResending,
  ] =
    useState(false);

  const [
    resendSuccess,
    setResendSuccess,
  ] =
    useState(false);

  /*
   * Initial OTP was already sent
   * during POST /auth/login.
   *
   * Start UX cooldown immediately.
   */
  const [
    resendSeconds,
    setResendSeconds,
  ] =
    useState(
      challenge
        ? MFA_RESEND_COOLDOWN_SECONDS
        : 0,
    );

  /*
   * Keep error as a semantic code,
   * not translated text.
   *
   * This allows the message to update
   * immediately when language changes.
   */
  const [
    errorType,
    setErrorType,
  ] =
    useState<
      | "INVALID_CODE"
      | "CODE_EXPIRED"
      | "SEND_FAILED"
      | "NETWORK"
      | "GENERIC"
      | null
    >(null);

  /*
   * Backend may send attempts_remaining
   * with INVALID_MFA_CODE.
   */
  const [
    attemptsRemaining,
    setAttemptsRemaining,
  ] =
    useState<
      number
      | null
    >(null);

  /*
   * ==========================================
   * CHALLENGE EXPIRY TIMER
   * ==========================================
   *
   * Switch to the Expired screen the moment
   * challenge_expires_at passes, instead of
   * waiting for the next failed submit.
   */
  const challengeExpiresAt =
    challenge
      ?.challengeExpiresAt;

  useEffect(
    () => {
      if (!challengeExpiresAt) {
        return;
      }

      const expiresAt =
        Date.parse(
          challengeExpiresAt,
        );

      if (
        !Number.isFinite(
          expiresAt,
        )
      ) {
        return;
      }

      const expire =
        () => {
          clearPendingMfaChallenge();

          setChallenge(
            null,
          );

          setStatus(
            "expired",
          );
        };

      const delay =
        expiresAt -
        Date.now();

      if (delay <= 0) {
        expire();

        return;
      }

      if (
        delay >
        MAX_TIMEOUT_MS
      ) {
        return;
      }

      const timer =
        window.setTimeout(
          expire,
          delay,
        );

      return () => {
        window.clearTimeout(
          timer,
        );
      };
    },
    [
      challengeExpiresAt,
    ],
  );

  /*
   * ==========================================
   * TRANSLATED ERROR
   * ==========================================
   */
  const error =
    errorType ===
    "INVALID_CODE"
      ? attemptsRemaining !==
        null
        ? `${tErrors(
            "auth.mfaInvalidCode",
          )} ${tAuth(
            "mfaEmail.attemptsRemaining",
            {
              count:
                attemptsRemaining,
            },
          )}`
        : tErrors(
            "auth.mfaInvalidCode",
          )
      : errorType ===
          "CODE_EXPIRED"
        ? tAuth(
            "mfaEmail.codeExpired",
          )
      : errorType ===
          "SEND_FAILED"
        ? tErrors(
            "auth.mfaResendFailed",
          )
        : errorType ===
            "NETWORK"
          ? tAuth(
              "login.errors.network",
            )
          : errorType ===
              "GENERIC"
            ? tAuth(
                "login.errors.generic",
              )
            : null;

  /*
   * ==========================================
   * RESEND COUNTDOWN
   * ==========================================
   */
  useEffect(
    () => {
      if (
        resendSeconds <=
        0
      ) {
        return;
      }

      const timer =
        window.setTimeout(
          () => {
            setResendSeconds(
              (
                current,
              ) =>
                Math.max(
                  0,
                  current -
                    1,
                ),
            );
          },
          1000,
        );

      return () => {
        window.clearTimeout(
          timer,
        );
      };
    },
    [
      resendSeconds,
    ],
  );

  /*
   * ==========================================
   * VERIFY EMAIL OTP
   * ==========================================
   */
  async function handleVerify(
    values:
      MfaCodeFormValues,
  ) {
    if (
      !challenge
    ) {
      setStatus(
        "unavailable",
      );

      return;
    }

    setErrorType(
      null,
    );

    setResendSuccess(
      false,
    );

    setIsSubmitting(
      true,
    );

    try {
      /*
       * POST /security/mfa/verify
       *
       * Header:
       *
       * Authorization:
       * Bearer <challenge_token>
       *
       * Body:
       *
       * {
       *   code
       * }
       */
        const result =
        await verifyEmailOtp(
          challenge
            .challengeToken,
          {
            code:
              values.code,
          },
        );

      setAuthSession(
        result.session,
      );

      clearPendingMfaChallenge();

      /*
       * Back to the page the user asked for,
       * otherwise /apps.
       */
      goToAfterSignIn(
        returnTo,
        navigate,
      );

      return;


    } catch (
      caughtError
    ) {
      const authError =
        caughtError as
          AuthApiError;

      switch (
        authError.code
      ) {
        case "INVALID_MFA_CODE":
          setAttemptsRemaining(
            authError.attemptsRemaining ??
              null,
          );

          setErrorType(
            "INVALID_CODE",
          );
          break;

        case "MFA_CODE_EXPIRED":
          /*
           * Current OTP expired.
           *
           * Allow user to request
           * another code.
           */
          setErrorType(
            "CODE_EXPIRED",
          );

          setResendSeconds(
            0,
          );
          break;

        case "INVALID_MFA_CHALLENGE":
          clearPendingMfaChallenge();

          setChallenge(
            null,
          );

          setStatus(
            "expired",
          );
          break;

        case "MFA_TOO_MANY_ATTEMPTS":
        case "SEC_ACCOUNT_LOCKED":
          clearPendingMfaChallenge();

          setChallenge(
            null,
          );

          setStatus(
            "locked",
          );
          break;

        case "NETWORK_ERROR":
          setErrorType(
            "NETWORK",
          );
          break;

        default:
          setErrorType(
            "GENERIC",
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
   * RESEND EMAIL OTP
   * ==========================================
   */
  async function handleResend() {
    if (
      !challenge
    ) {
      setStatus(
        "unavailable",
      );

      return;
    }

    /*
     * Frontend UX protection.
     *
     * Backend ALSO enforces cooldown.
     */
    if (
      resendSeconds >
      0
    ) {
      return;
    }

    setErrorType(
      null,
    );

    setResendSuccess(
      false,
    );

    setIsResending(
      true,
    );

    try {
      /*
       * IMPORTANT:
       *
       * Send CURRENT challengeToken.
       */
      const result =
        await resendEmailOtp(
          challenge
            .challengeToken,
        );

      /*
       * CRITICAL:
       *
       * Backend returns a NEW
       * challenge_token.
       *
       * Old challenge:
       *
       * ❌ must not be used again
       *
       * New challenge:
       *
       * ✅ becomes current challenge
       */

      setPendingMfaChallenge(
        result.challenge,
      );

      setChallenge(
        result.challenge,
      );

      /*
       * New OTP email sent.
       *
       * Start new 60-second cooldown.
       */
      setResendSeconds(
        MFA_RESEND_COOLDOWN_SECONDS,
      );

      setResendSuccess(
        true,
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
        case "MFA_RESEND_TOO_SOON":
          /*
           * Backend is the source
           * of truth.
           *
           * Example:
           *
           * retry_after_seconds = 35
           */
          setResendSeconds(
            authError
              .retryAfterSeconds ??
              MFA_RESEND_COOLDOWN_SECONDS,
          );
          break;

        case "INVALID_MFA_CHALLENGE":
          clearPendingMfaChallenge();

          setChallenge(
            null,
          );

          setStatus(
            "expired",
          );
          break;

        case "MFA_TOO_MANY_ATTEMPTS":
        case "SEC_ACCOUNT_LOCKED":
          clearPendingMfaChallenge();

          setChallenge(
            null,
          );

          setStatus(
            "locked",
          );
          break;

        case "MFA_EMAIL_NOT_AVAILABLE":
        case "EMAIL_DELIVERY_FAILED":
        case "EMAIL_SERVICE_NOT_CONFIGURED":
          setErrorType(
            "SEND_FAILED",
          );
          break;

        case "NETWORK_ERROR":
          setErrorType(
            "NETWORK",
          );
          break;

        default:
          setErrorType(
            "GENERIC",
          );
          break;
      }
    } finally {
      setIsResending(
        false,
      );
    }
  }

  /*
   * ==========================================
   * EXPIRED
   * ==========================================
   */
  if (
    status ===
    "expired"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfaEmail.expiredTitle",
          )
        }

        subtitle={
          tAuth(
            "mfaEmail.expiredMessage",
          )
        }
      >
        <MfaVerifyStateAction
          loginHref={
            buildLoginUrl(
              returnTo,
            )
          }
        />
      </AuthLayout>
    );
  }

  /*
   * ==========================================
   * LOCKED
   * ==========================================
   */
  if (
    status ===
    "locked"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfaEmail.lockedTitle",
          )
        }

        subtitle={
          tAuth(
            "mfaEmail.lockedMessage",
          )
        }
      >
        <MfaVerifyStateAction
          loginHref={
            buildLoginUrl(
              returnTo,
            )
          }
        />
      </AuthLayout>
    );
  }

  /*
   * ==========================================
   * UNAVAILABLE
   * ==========================================
   */
  if (
    status ===
    "unavailable"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfaEmail.unavailableTitle",
          )
        }

        subtitle={
          tAuth(
            "mfaEmail.unavailableMessage",
          )
        }
      >
        <MfaVerifyStateAction
          loginHref={
            buildLoginUrl(
              returnTo,
            )
          }
        />
      </AuthLayout>
    );
  }

  /*
   * ==========================================
   * SUCCESS
   * ==========================================
   *
   * Temporary until PHASE 7
   * Session Layer.
   */


  /*
   * Safety check.
   */
  if (
    !challenge
  ) {
    return null;
  }

  /*
   * ==========================================
   * ACTIVE EMAIL OTP
   * ==========================================
   */
  return (
    <AuthLayout
      title={
        tAuth(
          "mfaEmail.title",
        )
      }

      subtitle={
        tAuth(
          "mfaEmail.subtitle",
          {
            destination:
              challenge.destination,
          },
        )
      }
    >
      <div
        className="
          space-y-5
        "
      >
        <div
          className="
            flex
            items-start
            gap-3

            rounded-input

            border
            border-border/70

            bg-surface-muted/35

            px-4
            py-3

            text-start
          "
        >
          <div
            className="
              flex
              size-9
              shrink-0

              items-center
              justify-center

              rounded-full

              bg-brand-soft/60

              text-brand-primary
            "
          >
            <MailCheck
              aria-hidden="true"

              className="
                size-4
              "
            />
          </div>

          <div
            className="
              min-w-0
            "
          >
            <p
              className="
                type-body-sm
                font-medium

                text-fg
              "
            >
              {tAuth(
                "mfaEmail.sentTitle",
              )}
            </p>

            <p
              dir="ltr"

              className="
                mt-1

                truncate

                text-start

                type-caption
                font-medium

                text-fg-secondary
              "
            >
              {
                challenge
                  .destination
              }
            </p>
          </div>
        </div>

        <EmailOtpForm
          onSubmit={
            handleVerify
          }

          onResend={
            handleResend
          }

          isSubmitting={
            isSubmitting
          }

          isResending={
            isResending
          }

          resendAvailableInSeconds={
            resendSeconds
          }

          resendSuccess={
            resendSuccess
          }

          error={
            error
          }
        />
      </div>
    </AuthLayout>
  );
}



/*
 * ==========================================
 * NON-ACTIVE MFA STATE
 * ==========================================
 */
function MfaVerifyStateAction({
  loginHref,
}: {
  /*
   * /login, keeping returnTo.
   */
  loginHref:
    string;
}) {
  const {
    t: tAuth,
  } =
    useTranslation(
      "auth",
    );

  return (
    <div
      className="
        space-y-6
        text-center
      "
    >
      <ShieldX
        aria-hidden="true"

        className="
          mx-auto
          size-11
          text-warning
        "
      />

      <Link
        to={
          loginHref
        }

        className="
          inline-flex
          min-h-11

          items-center
          justify-center

          rounded-button

          bg-action-primary

          px-6

          font-semibold

          text-action-primary-fg

          transition

          hover:bg-action-primary-hover

          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-focus-ring
        "
      >
        {tAuth(
          "mfaEmail.backToSignIn",
        )}
      </Link>
    </div>
  );
}