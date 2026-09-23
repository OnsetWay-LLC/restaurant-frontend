import {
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
  MfaSetupQr,
  MfaTotpForm,
} from "../components";

import type {
  MfaCodeFormValues,
} from "../schemas";

type MfaSetupStatus =
  | "loading"
  | "active"
  | "expired"
  | "unavailable"
  | "success";

const PREVIEW_SETUP = {
  otpauthUri:
    "otpauth://totp/Onsetway:manager@demo.com?secret=JBSWY3DPEHPK3PXP&issuer=Onsetway&digits=6&period=30",

  manualEntryKey:
    "JBSWY3DPEHPK3PXP",

  issuer:
    "Onsetway",

  accountLabel:
    "manager@demo.com",
};

export function MfaSetupPage() {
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
   * ==================================
   * DEV PREVIEW
   * ==================================
   *
   * بعد API:
   * البيانات الفعلية تأتي من Backend.
   */
  const preview =
    import.meta.env.DEV &&
    searchParams.get(
      "preview",
    ) ===
      "1";

  const previewState =
    searchParams.get(
      "state",
    );

  const initialStatus:
    MfaSetupStatus =
    !preview
      ? "unavailable"
      : previewState ===
          "loading"
        ? "loading"
        : previewState ===
            "expired"
          ? "expired"
          : previewState ===
              "success"
            ? "success"
            : "active";

  const [
    status,
    setStatus,
  ] =
    useState<MfaSetupStatus>(
      initialStatus,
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

  async function handleEnableMfa(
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
       * DEV PREVIEW ONLY.
       *
       * بعد Backend:
       *
       * confirmMfaSetup({
       *   challengeId,
       *   code: values.code,
       * })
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

      /*
       * Test invalid code:
       *
       * 000000
       */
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

      setStatus(
        "success",
      );
    } finally {
      setIsSubmitting(
        false,
      );
    }
  }

  /*
   * ==================================
   * LOADING
   * ==================================
   */
  if (
    status ===
    "loading"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfaSetup.title",
          )
        }

        subtitle={
          tAuth(
            "mfaSetup.loading",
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
          <Spinner
            label={
              tAuth(
                "mfaSetup.loading",
              )
            }
          />
        </div>
      </AuthLayout>
    );
  }

  /*
   * ==================================
   * EXPIRED
   * ==================================
   */
  if (
    status ===
    "expired"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfaSetup.expiredTitle",
          )
        }

        subtitle={
          tAuth(
            "mfaSetup.expiredMessage",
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
              size-11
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
              "mfaSetup.backToSignIn",
            )}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  /*
   * ==================================
   * UNAVAILABLE
   * ==================================
   */
  if (
    status ===
    "unavailable"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfaSetup.unavailableTitle",
          )
        }

        subtitle={
          tAuth(
            "mfaSetup.unavailableMessage",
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
              size-11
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
              "mfaSetup.backToSignIn",
            )}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  /*
   * ==================================
   * SUCCESS
   * ==================================
   */
  if (
    status ===
    "success"
  ) {
    return (
      <AuthLayout
        title={
          tAuth(
            "mfaSetup.successTitle",
          )
        }

        subtitle={
          tAuth(
            "mfaSetup.successMessage",
          )
        }
      >
        <div
          className="
            space-y-6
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
              "mfaSetup.backToSignIn",
            )}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  /*
   * ==================================
   * ACTIVE SETUP
   * ==================================
   */
  return (
    <AuthLayout
      title={
        tAuth(
          "mfaSetup.title",
        )
      }

      subtitle={
        tAuth(
          "mfaSetup.subtitle",
        )
      }
    >
      <div
        className="
          space-y-6
        "
      >
        {/* Instructions */}
        <div
          className="
            rounded-input

            border
            border-border/70

            bg-surface-muted/35

            p-4

            text-start
          "
        >
          <p
            className="
              type-label
              font-semibold

              text-fg
            "
          >
            {tAuth(
              "mfaSetup.instructionsTitle",
            )}
          </p>

          <ol
            className="
              mt-3
              space-y-2

              ps-5

              type-body-sm

              text-fg-secondary

              list-decimal
            "
          >
            <li>
              {tAuth(
                "mfaSetup.step1",
              )}
            </li>

            <li>
              {tAuth(
                "mfaSetup.step2",
              )}
            </li>

            <li>
              {tAuth(
                "mfaSetup.step3",
              )}
            </li>
          </ol>
        </div>

        <MfaSetupQr
          otpauthUri={
            PREVIEW_SETUP
              .otpauthUri
          }

          manualEntryKey={
            PREVIEW_SETUP
              .manualEntryKey
          }

          issuer={
            PREVIEW_SETUP
              .issuer
          }

          accountLabel={
            PREVIEW_SETUP
              .accountLabel
          }
        />

        <MfaTotpForm
          onSubmit={
            handleEnableMfa
          }

          submitLabel={
            tAuth(
              "mfaSetup.submit",
            )
          }

          submittingLabel={
            tAuth(
              "mfaSetup.submitting",
            )
          }

          helpText={
            tAuth(
              "mfaSetup.codeHelp",
            )
          }

          isSubmitting={
            isSubmitting
          }

          error={
            error
          }
        />
      </div>
    </AuthLayout>
  );
}