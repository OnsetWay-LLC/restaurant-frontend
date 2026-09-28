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
  WifiOff,
} from "lucide-react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  StatusIcon,
  buttonVariants,
} from "@onsetway/ui";

import {
  verifyEmail,
} from "../api";

import {
  AuthLayout,
} from "../components";

import type {
  AuthApiError,
} from "../types";

type VerifyEmailView =
  | "verifying"
  | "success"
  | "invalid"
  | "error";

const LINK_BUTTON_CLASS =
  buttonVariants({
    variant: "primary",
    size: "lg",
  });

/*
 * ==========================================
 * VERIFY EMAIL — /verify-email?token=…
 * ==========================================
 *
 * Email Verification v1.3 §2. Public page
 * (no sign-in), opened from the link in the
 * email the new user receives.
 *
 * On open it sends the token once
 * (POST /auth/verify-email) and shows:
 * - verifying…  (spinner)
 * - success     ("Your email is verified" +
 *                the email + Sign in)
 * - invalid     (wrong / expired / used /
 *                replaced link → ask the
 *                administrator for a new one)
 * - error       (offline / server down →
 *                Try again)
 *
 * The token is never stored (same rule as
 * reset-password).
 */
export function VerifyEmailPage() {
  const {
    t,
  } =
    useTranslation(
      "auth",
    );

  const [
    searchParams,
  ] =
    useSearchParams();

  const token =
    searchParams
      .get("token")
      ?.trim() ?? "";

  const [
    view,
    setView,
  ] =
    useState<VerifyEmailView>(
      token
        ? "verifying"
        : "invalid",
    );

  const [
    email,
    setEmail,
  ] =
    useState("");

  const [
    isOffline,
    setIsOffline,
  ] =
    useState(false);

  const verify =
    useCallback(
      async () => {
        if (!token) {
          return;
        }

        try {
          const result =
            await verifyEmail(
              token,
            );

          setEmail(
            result.email,
          );

          setView(
            "success",
          );
        } catch (error) {
          const authError =
            error as AuthApiError;

          if (
            authError.code ===
              "INVALID_OR_EXPIRED_VERIFICATION_TOKEN" ||
            authError.code ===
              "VALIDATION_ERROR"
          ) {
            setView(
              "invalid",
            );

            return;
          }

          setIsOffline(
            authError.code ===
              "NETWORK_ERROR",
          );

          setView(
            "error",
          );
        }
      },
      [token],
    );

  /*
   * verifyEmail() sends one request per
   * token, even when StrictMode runs this
   * twice.
   */
  useEffect(() => {
    void verify();
  }, [verify]);

  function retry() {
    setView(
      "verifying",
    );

    void verify();
  }

  if (
    view ===
    "verifying"
  ) {
    return (
      <AuthLayout
        title={t(
          "verifyEmail.verifyingTitle",
        )}
        subtitle={t(
          "verifyEmail.verifyingMessage",
        )}
      >
        <div
          role="status"
          aria-live="polite"
          className="py-2"
        >
          <StatusIcon
            tone="loading"
            icon={<LoaderCircle />}
          />

          <span className="sr-only">
            {t(
              "verifyEmail.verifyingTitle",
            )}
          </span>
        </div>
      </AuthLayout>
    );
  }

  if (
    view ===
    "success"
  ) {
    return (
      <AuthLayout
        title={t(
          "verifyEmail.successTitle",
        )}
        subtitle={t(
          "verifyEmail.successMessage",
        )}
      >
        <div className="space-y-6 text-center">
          <StatusIcon
            tone="success"
            icon={<CheckCircle2 />}
          />

          {email && (
            <p
              dir="ltr"
              className="
                mx-auto
                w-fit
                max-w-full
                truncate
                rounded-chip
                bg-surface-muted
                px-3
                py-1
                type-body-sm
                font-medium
                text-fg
              "
            >
              {email}
            </p>
          )}

          <Link
            to="/login"
            className={`${LINK_BUTTON_CLASS} w-full`}
          >
            {t(
              "verifyEmail.signIn",
            )}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  if (
    view ===
    "error"
  ) {
    return (
      <AuthLayout
        title={t(
          "verifyEmail.errorTitle",
        )}
        subtitle={
          isOffline
            ? t("verifyEmail.networkMessage")
            : t("verifyEmail.errorMessage")
        }
      >
        <div className="space-y-6 text-center">
          <StatusIcon
            tone="danger"
            icon={<WifiOff />}
          />

          <Button
            size="lg"
            className="w-full"
            onClick={retry}
          >
            <RotateCcw
              aria-hidden="true"
              className="size-4"
            />
            {t(
              "verifyEmail.retry",
            )}
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={t(
        "verifyEmail.invalidTitle",
      )}
      subtitle={t(
        "verifyEmail.invalidMessage",
      )}
    >
      <div className="space-y-6 text-center">
        <StatusIcon
          tone="warning"
          icon={<Link2Off />}
        />

        <Link
          to="/login"
          className={`${buttonVariants({
            variant: "outline",
            size: "lg",
          })} w-full`}
        >
          {t(
            "verifyEmail.backToSignIn",
          )}
        </Link>
      </div>
    </AuthLayout>
  );
}
