import {
  useEffect,
  useState,
} from "react";

import {
  CheckCircle2,
  
  ShieldX,
} from "lucide-react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  Spinner,
} from "@onsetway/ui";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  AuthLayout,
  MfaChallengeForm,
  MfaRecoveryCodeForm,
} from "../components";

import type {
  MfaCodeFormValues,
  RecoveryCodeFormValues,
} from "../schemas";

import type {
  MfaMethod,
} from "../types";

type MfaView =
  | "code"
  | "recovery"
  | "success";

type MfaPageStatus =
  | "loading"
  | "active"
  | "expired"
  | "unavailable";

function isMfaMethod(
  value:
    string
    | null,
): value is MfaMethod {
  return (
    value ===
      "totp" ||
    value ===
      "email" ||
    value ===
      "sms"
  );
}

export function MfaChallengePage() {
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

  const [
    searchParams,
  ] =
    useSearchParams();

  /*
   * DEV PREVIEW ONLY.
   *
   * بعد API:
   * نشيل هذا ونجيب challenge
   * من Auth pending state/backend.
   */
  const preview =
    import.meta.env.DEV &&
    searchParams.get(
      "preview",
    ) ===
      "1";

  const methodParam =
    searchParams.get(
      "method",
    );

  const method:
    MfaMethod =
    isMfaMethod(
      methodParam,
    )
      ? methodParam
      : "email";

  const previewState =
    searchParams.get(
      "state",
    );

  const initialStatus:
    MfaPageStatus =
    !preview
      ? "unavailable"
      : previewState ===
          "expired"
        ? "expired"
        : previewState ===
            "loading"
          ? "loading"
          : "active";

  const [
    status,
    setStatus,
  ] =
    useState<MfaPageStatus>(
      initialStatus,
    );

  const [
    view,
    setView,
  ] =
    useState<MfaView>(
      "code",
    );

  const [
    error,
    setError,
  ] =
    useState<
      string
      | null
    >(null);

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

  const [
    resendSeconds,
    setResendSeconds,
  ] =
    useState(
      method ===
        "totp"
        ? 0
        : 30,
    );

  /*
   * Frontend countdown = UX only.
   *
   * Backend MUST enforce
   * real resend limits.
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
        window.setInterval(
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
        window.clearInterval(
          timer,
        );
      };
    },
    [
      resendSeconds,
    ],
  );

  /*
   * DEV loading preview.
   */
  useEffect(
    () => {
      if (
        status !==
        "loading"
      ) {
        return;
      }

      if (!preview) {
        return;
      }

      const timer =
        window.setTimeout(
          () => {
            setStatus(
              "active",
            );
          },
          1200,
        );

      return () => {
        window.clearTimeout(
          timer,
        );
      };
    },
    [
      preview,
      status,
    ],
  );

  async function handleVerifyCode(
    values:
      MfaCodeFormValues,
  ) {
    setError(
      null,
    );

    setIsSubmitting(
      true,
    );

    try {
      /*
       * TEMP DEV TEST.
       *
       * بعد API نحذف هذا.
       */
      await new Promise(
        (
          resolve,
        ) =>
          window.setTimeout(
            resolve,
            700,
          ),
      );

      if (
        values.code ===
        "000000"
      ) {
        setError(
          tErrors(
            "auth.mfaInvalidCode",
          ),
        );

        return;
      }

      /*
       * Later:
       *
       * verifyMfaMutation.mutateAsync({
       *   challengeId,
       *   code: values.code,
       * });
       */

      setView(
        "success",
      );
    } finally {
      setIsSubmitting(
        false,
      );
    }
  }

  async function handleRecoveryCode(
    values:
      RecoveryCodeFormValues,
  ) {
    setError(
      null,
    );

    setIsSubmitting(
      true,
    );

    try {
      await Promise.resolve(
        values,
      );

      setView(
        "success",
      );
    } finally {
      setIsSubmitting(
        false,
      );
    }
  }

  async function handleResend() {
    if (
      method ===
      "totp"
    ) {
      return;
    }

    if (
      resendSeconds >
      0
    ) {
      return;
    }

    setIsResending(
      true,
    );

    setResendSuccess(
      false,
    );

    try {
      /*
       * Later:
       *
       * resendMfaMutation
       *   .mutateAsync(...)
       */

      await new Promise(
        (
          resolve,
        ) =>
          window.setTimeout(
            resolve,
            600,
          ),
      );

      setResendSeconds(
        30,
      );

      setResendSuccess(
        true,
      );
    } catch {
      setError(
        tErrors(
          "auth.mfaResendFailed",
        ),
      );
    } finally {
      setIsResending(
        false,
      );
    }
  }

  /*
   * LOADING STATE
   */
  if (
    status ===
    "loading"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfa.title",
          )
        }
        subtitle={
          tAuth(
            "mfa.loading",
          )
        }
      >
        <div
          className="
            flex
            justify-center

            py-6
          "
        >
          <Spinner label="Loading" />
        </div>
      </AuthLayout>
    );
  }

  /*
   * EXPIRED
   */
  if (
    status ===
    "expired"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfa.expiredTitle",
          )
        }
        subtitle={
          tAuth(
            "mfa.expiredMessage",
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
            <ShieldX
              aria-hidden="true"
              className="size-6"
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

              font-semibold

              text-action-primary-fg
            "
          >
            {tAuth(
              "mfa.restartLogin",
            )}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  /*
   * NO ACTIVE CHALLENGE
   */
  if (
    status ===
    "unavailable"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfa.unavailableTitle",
          )
        }
        subtitle={
          tAuth(
            "mfa.unavailableMessage",
          )
        }
      >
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
              size-10

              text-warning
            "
          />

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

              font-semibold

              text-action-primary-fg
            "
          >
            {tAuth(
              "mfa.restartLogin",
            )}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  /*
   * SUCCESS
   */
  if (
    view ===
    "success"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfa.successTitle",
          )
        }
        subtitle={
          tAuth(
            "mfa.successMessage",
          )
        }
      >
        <div
          className="
            text-center
          "
        >
          <CheckCircle2
            aria-hidden="true"
            className="
              mx-auto
              size-12

              text-success
            "
          />
        </div>
      </AuthLayout>
    );
  }

  /*
   * Recovery mode
   */
  if (
    view ===
    "recovery"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfa.recoveryTitle",
          )
        }
        subtitle={
          tAuth(
            "mfa.recoverySubtitle",
          )
        }
      >
        <MfaRecoveryCodeForm
          onSubmit={
            handleRecoveryCode
          }

          onBack={() =>
            setView(
              "code",
            )
          }

          isSubmitting={
            isSubmitting
          }

          error={
            error
          }
        />
      </AuthLayout>
    );
  }

  /*
   * Method-specific subtitle
   */
  const destination =
    method ===
    "email"
      ? "m***@company.com"
      : "+962 7* *** 1234";

  const subtitle =
    method ===
      "totp"
      ? tAuth(
          "mfa.methods.totp",
        )
      : method ===
          "email"
        ? tAuth(
            "mfa.methods.email",
            {
              destination,
            },
          )
        : tAuth(
            "mfa.methods.sms",
            {
              destination,
            },
          );

  return (
    <AuthLayout
      title={
        tAuth(
          "mfa.title",
        )
      }

      subtitle={
        subtitle
      }
    >
      <MfaChallengeForm
        method={
          method
        }

        onSubmit={
          handleVerifyCode
        }

        onResend={
          handleResend
        }

        onUseRecoveryCode={() =>
          setView(
            "recovery",
          )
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

        recoveryCodesAvailable={
          true
        }

        error={
          error
        }
      />
    </AuthLayout>
  );
}