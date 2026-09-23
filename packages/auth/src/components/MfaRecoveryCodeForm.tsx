import {
  KeyRound,
} from "lucide-react";

import {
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
  recoveryCodeSchema,
  type RecoveryCodeFormValues,
} from "../schemas";

export interface MfaRecoveryCodeFormProps {
  onSubmit:
    (
      values:
        RecoveryCodeFormValues,
    ) =>
      void
      | Promise<void>;

  onBack:
    () => void;

  isSubmitting?:
    boolean;

  error?:
    string
    | null;
}

export function MfaRecoveryCodeForm({
  onSubmit,

  onBack,

  isSubmitting =
    false,

  error =
    null,
}: MfaRecoveryCodeFormProps) {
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
    register,

    handleSubmit,

    formState: {
      errors,

      isSubmitting:
        formIsSubmitting,
    },
  } =
    useForm<RecoveryCodeFormValues>({
      resolver:
        zodResolver(
          recoveryCodeSchema,
        ),

      defaultValues: {
        recoveryCode:
          "",
      },
    });

  const submitting =
    isSubmitting ||
    formIsSubmitting;

  const submit:
    SubmitHandler<RecoveryCodeFormValues> =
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
        space-y-5

        text-start
      "
    >
      {error && (
        <div
          role="alert"
          className="
            rounded-input

            border
            border-danger/25

            bg-danger/5

            px-4
            py-3

            type-body-sm

            text-danger
          "
        >
          {error}
        </div>
      )}

      <div className="space-y-2">
        <label
          htmlFor="mfa-recovery-code"
          className="
            type-label
            font-medium

            text-fg
          "
        >
          {tAuth(
            "mfa.recoveryCodeLabel",
          )}
        </label>

        <div className="relative">
          <KeyRound
            aria-hidden="true"
            className="
              pointer-events-none

              absolute
              start-4
              top-1/2

              size-[1.1rem]

              -translate-y-1/2

              text-fg-muted
            "
          />

          <input
            id="mfa-recovery-code"

            type="text"

            autoCapitalize="none"

            autoComplete="off"

            spellCheck={
              false
            }

            disabled={
              submitting
            }

            placeholder={
              tAuth(
                "mfa.recoveryCodePlaceholder",
              )
            }

            {...register(
              "recoveryCode",
            )}

            className="
              h-12
              w-full

              rounded-input

              border
              border-border/90

              bg-surface

              ps-11
              pe-4

              type-body

              text-fg

              outline-none

              focus:border-brand-primary/60
              focus:ring-2
              focus:ring-focus-ring/20
            "
          />
        </div>

        {errors
          .recoveryCode
          ?.message && (
          <p
            role="alert"
            className="
              type-caption
              text-danger
            "
          >
            {tValidation(
              errors
                .recoveryCode
                .message,
            )}
          </p>
        )}
      </div>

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

          type-body
          font-semibold

          text-action-primary-fg

          disabled:opacity-60
        "
      >
        {submitting
          ? tAuth(
              "mfa.verifying",
            )
          : tAuth(
              "mfa.verifyRecoveryCode",
            )}
      </button>

      <div className="text-center">
        <button
          type="button"
          onClick={
            onBack
          }
          className="
            type-body-sm
            font-medium

            text-brand-primary

            hover:underline
          "
        >
          {tAuth(
            "mfa.backToVerification",
          )}
        </button>
      </div>
    </form>
  );
}