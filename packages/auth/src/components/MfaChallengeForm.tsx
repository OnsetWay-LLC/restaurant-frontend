import {
  Controller,
  useForm,
  type SubmitHandler,
} from "react-hook-form";

import {
  zodResolver,
} from "@hookform/resolvers/zod";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  mfaCodeSchema,
  type MfaCodeFormValues,
} from "../schemas";

import type {
  MfaMethod,
} from "../types";

import {
  MfaCodeInput,
} from "./MfaCodeInput";

export interface MfaChallengeFormProps {
  method:
    MfaMethod;

  onSubmit:
    (
      values:
        MfaCodeFormValues,
    ) =>
      void
      | Promise<void>;

  onResend?:
    () =>
      void
      | Promise<void>;

  onUseRecoveryCode?:
    () => void;

  isSubmitting?:
    boolean;

  isResending?:
    boolean;

  resendAvailableInSeconds?:
    number;

  resendSuccess?:
    boolean;

  recoveryCodesAvailable?:
    boolean;

  error?:
    string
    | null;
}

export function MfaChallengeForm({
  method,

  onSubmit,

  onResend,

  onUseRecoveryCode,

  isSubmitting =
    false,

  isResending =
    false,

  resendAvailableInSeconds =
    0,

  resendSuccess =
    false,

  recoveryCodesAvailable =
    false,

  error =
    null,
}: MfaChallengeFormProps) {
  const {
    t: tAuth,
  } =
    useTranslation(
      "auth",
    );

  const {
    t: tValidation,
  } =
    useTranslation(
      "validation",
    );

  const {
    control,

    handleSubmit,

    formState: {
      errors,

      isSubmitting:
        formIsSubmitting,
    },
  } =
    useForm<MfaCodeFormValues>({
      resolver:
        zodResolver(
          mfaCodeSchema,
        ),

      mode:
        "onBlur",

      reValidateMode:
        "onChange",

      defaultValues: {
        code:
          "",
      },
    });

  const submitting =
    isSubmitting ||
    formIsSubmitting;

  const canResend =
    method ===
      "email" ||
    method ===
      "sms";

  const submit:
    SubmitHandler<MfaCodeFormValues> =
    async (
      values,
    ) => {
      await onSubmit(
        values,
      );
    };

  return (
    <form
      onSubmit={
        handleSubmit(
          submit,
        )
      }
      noValidate
      className="
        w-full
        space-y-6
      "
    >
      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="
            rounded-input

            border
            border-danger/25

            bg-danger/5

            px-4
            py-3

            text-start
            type-body-sm

            text-danger
          "
        >
          {error}
        </div>
      )}

      {/* OTP */}
      <div
        className="
          space-y-3
        "
      >
        <label
          className="
            block

            text-start

            type-label
            font-medium

            text-fg
          "
        >
          {tAuth(
            "mfa.codeLabel",
          )}
        </label>

        <Controller
          name="code"

          control={
            control
          }

          render={({
            field,
          }) => (
            <MfaCodeInput
              value={
                field.value
              }

              onChange={
                field.onChange
              }

              disabled={
                submitting
              }

              hasError={
                Boolean(
                  errors.code,
                )
              }

              ariaLabel={
                tAuth(
                  "mfa.codeAriaLabel",
                )
              }
            />
          )}
        />

        {errors.code
          ?.message && (
          <p
            role="alert"
            className="
              text-start

              type-caption

              text-danger
            "
          >
            {tValidation(
              errors
                .code
                .message,
            )}
          </p>
        )}
      </div>

      {/* Verify */}
      <button
        type="submit"

        disabled={
          submitting
        }

        className="
          flex
          h-12
          w-full

          items-center
          justify-center

          rounded-button

          bg-action-primary

          px-5

          type-body
          font-semibold

          text-action-primary-fg

          transition

          hover:bg-action-primary-hover

          active:bg-action-primary-active

          disabled:cursor-not-allowed
          disabled:opacity-60
        "
      >
        {submitting
          ? tAuth(
              "mfa.verifying",
            )
          : tAuth(
              "mfa.verify",
            )}
      </button>

      {/* Resend */}
      {canResend && (
        <div
          className="
            text-center

            type-body-sm
          "
        >
          <span
            className="
              text-fg-secondary
            "
          >
            {tAuth(
              "mfa.resendQuestion",
            )}{" "}
          </span>

          {resendAvailableInSeconds >
          0 ? (
            <span
              className="
                font-medium
                text-fg-muted
              "
            >
              {tAuth(
                "mfa.resendIn",
                {
                  seconds:
                    resendAvailableInSeconds,
                },
              )}
            </span>
          ) : (
            <button
              type="button"

              disabled={
                isResending
              }

              onClick={() => {
                void onResend?.();
              }}

              className="
                font-medium

                text-brand-primary

                hover:underline

                disabled:cursor-not-allowed
                disabled:opacity-60
              "
            >
              {isResending
                ? tAuth(
                    "mfa.resending",
                  )
                : tAuth(
                    "mfa.resend",
                  )}
            </button>
          )}

          {resendSuccess && (
            <p
              className="
                mt-2
                text-success
              "
            >
              {tAuth(
                "mfa.resent",
              )}
            </p>
          )}
        </div>
      )}

      {/* TOTP help */}
      {method ===
        "totp" && (
        <p
          className="
            text-center

            type-caption

            text-fg-muted
          "
        >
          {tAuth(
            "mfa.totpHelp",
          )}
        </p>
      )}

      {/* Recovery */}
      {recoveryCodesAvailable && (
        <div
          className="
            text-center
          "
        >
          <button
            type="button"

            onClick={
              onUseRecoveryCode
            }

            className="
              type-body-sm
              font-medium

              text-brand-primary

              hover:underline
            "
          >
            {tAuth(
              "mfa.useRecoveryCode",
            )}
          </button>
        </div>
      )}
    </form>
  );
}