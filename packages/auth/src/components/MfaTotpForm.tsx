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

export interface MfaTotpFormProps {
  onSubmit:
    (
      values:
        MfaCodeFormValues,
    ) =>
      void
      | Promise<void>;

  submitLabel:
    string;

  submittingLabel:
    string;

  helpText?:
    string;

  isSubmitting?:
    boolean;

  error?:
    string
    | null;
}

export function MfaTotpForm({
  onSubmit,

  submitLabel,

  submittingLabel,

  helpText,

  isSubmitting =
    false,

  error =
    null,
}: MfaTotpFormProps) {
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
        space-y-4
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
          TOTP CODE
         ================================== */}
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
            "mfaCommon.codeLabel",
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
           <div
  className="
    mx-auto
    w-full
    max-w-[22rem]
  "
>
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
        "mfaCommon.codeAriaLabel",
      )
    }
  />
</div>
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

        {helpText && (
          <p
            className="
              text-start

              type-caption

              text-fg-muted
            "
          >
            {helpText}
          </p>
        )}
      </div>

      {/* ==================================
          SUBMIT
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
          ? submittingLabel
          : submitLabel}
      </button>
    </form>
  );
}