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

import {
  MfaCodeInput,
} from "./MfaCodeInput";

export interface EmailOtpFormProps {
  /*
   * Called when user submits
   * the 6-digit OTP.
   */
  onSubmit:
    (
      values:
        MfaCodeFormValues,
    ) =>
      void
      | Promise<void>;

  /*
   * Called when user requests
   * another OTP by email.
   */
  onResend:
    () =>
      void
      | Promise<void>;

  /*
   * External loading state.
   *
   * Later this will come from
   * verify email OTP mutation.
   */
  isSubmitting?:
    boolean;

  /*
   * External resend loading state.
   */
  isResending?:
    boolean;

  /*
   * UX countdown only.
   *
   * Backend remains the source
   * of truth for resend limits.
   */
  resendAvailableInSeconds?:
    number;

  /*
   * Show confirmation after
   * successful resend.
   */
  resendSuccess?:
    boolean;

  /*
   * Server / normalized auth error.
   */
  error?:
    string
    | null;
}

export function EmailOtpForm({
  onSubmit,

  onResend,

  isSubmitting =
    false,

  isResending =
    false,

  resendAvailableInSeconds =
    0,

  resendSuccess =
    false,

  error =
    null,
}: EmailOtpFormProps) {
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

  const submit:
    SubmitHandler<MfaCodeFormValues> =
    async (
      values,
    ) => {
      await onSubmit(
        values,
      );
    };

  const resendDisabled =
    isResending ||
    resendAvailableInSeconds >
      0;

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
        space-y-5
      "
    >
      {/* ==================================
          SERVER ERROR
         ================================== */}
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

      {/* ==================================
          OTP CODE
         ================================== */}
      <div
        className="
          space-y-2.5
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
            "mfaEmail.codeLabel",
          )}
        </label>

        <div
          className="
            mx-auto

            w-full
            max-w-[22rem]
          "
        >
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

                onBlur={
                  field.onBlur
                }

                disabled={
                  submitting
                }

                hasError={
                  Boolean(
                    errors.code,
                  )
                }

                autoFocus

                ariaLabel={
                  tAuth(
                    "mfaEmail.codeAriaLabel",
                  )
                }
              />
            )}
          />
        </div>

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

        <p
          className="
            text-start

            type-caption

            text-fg-muted
          "
        >
          {tAuth(
            "mfaEmail.codeHelp",
          )}
        </p>
      </div>

      {/* ==================================
          VERIFY BUTTON
         ================================== */}
      <button
        type="submit"

        disabled={
          submitting
        }

        className="
          flex
          h-11
          w-full

          items-center
          justify-center

          rounded-button

          bg-action-primary

          px-5

          type-body
          font-semibold

          text-action-primary-fg

          shadow-[0_7px_22px_rgba(180,83,9,0.20)]

          transition
          duration-150

          hover:bg-action-primary-hover

          active:bg-action-primary-active

          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-focus-ring
          focus-visible:ring-offset-2
          focus-visible:ring-offset-surface

          disabled:cursor-not-allowed
          disabled:opacity-60
        "
      >
        {submitting
          ? tAuth(
              "mfaEmail.submitting",
            )
          : tAuth(
              "mfaEmail.submit",
            )}
      </button>

      {/* ==================================
          RESEND OTP
         ================================== */}
      <div
        className="
          border-t
          border-border/60

          pt-4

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
            "mfaEmail.resendQuestion",
          )}{" "}
        </span>

        {resendAvailableInSeconds >
        0 ? (
          <span
            className="
              font-medium

              tabular-nums

              text-fg-muted
            "
          >
            {tAuth(
              "mfaEmail.resendIn",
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
              resendDisabled
            }

            onClick={() => {
              void onResend();
            }}

            className="
              font-medium

              text-brand-primary

              transition

              hover:underline

              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-focus-ring

              disabled:cursor-not-allowed
              disabled:opacity-60
            "
          >
            {isResending
              ? tAuth(
                  "mfaEmail.resending",
                )
              : tAuth(
                  "mfaEmail.resend",
                )}
          </button>
        )}

        {resendSuccess && (
          <p
            role="status"

            aria-live="polite"

            className="
              mt-2

              type-caption

              text-success
            "
          >
            {tAuth(
              "mfaEmail.resent",
            )}
          </p>
        )}
      </div>
    </form>
  );
}