import {
  useState,
} from "react";

import {
  Eye,
  EyeOff,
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
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "../schemas";

import {
  PasswordRequirements,
} from "./PasswordRequirements";

export interface ResetPasswordFormProps {
  onSubmit:
    (
      values:
        ResetPasswordFormValues,
    ) =>
      void
      | Promise<void>;

  isSubmitting?: boolean;

  error?:
    string
    | null;
}

export function ResetPasswordForm({
  onSubmit,

  isSubmitting =
    false,

  error =
    null,
}: ResetPasswordFormProps) {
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

  const [
    showPassword,
    setShowPassword,
  ] =
    useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] =
    useState(false);

  const {
    register,

    handleSubmit,

    watch,

    formState: {
      errors,

      isSubmitting:
        formIsSubmitting,
    },
  } =
    useForm<ResetPasswordFormValues>({
      resolver:
        zodResolver(
          resetPasswordSchema,
        ),

      mode:
        "onBlur",

      reValidateMode:
        "onChange",

      shouldFocusError:
        true,

      defaultValues: {
        password:
          "",

        confirmPassword:
          "",
      },
    });

  const submitting =
    isSubmitting ||
    formIsSubmitting;

  /*
   * watch:
   *
   * نخلي UI تراقب password
   * حتى PasswordRequirements
   * تتحدث مباشرة.
   */
  const password =
    watch(
      "password",
    ) ?? "";

  const submit:
    SubmitHandler<ResetPasswordFormValues> =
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

            type-body-sm

            text-danger
          "
        >
          {error}
        </div>
      )}

      {/* ==================================
          NEW PASSWORD
         ================================== */}
      <div className="space-y-2">
        <label
          htmlFor="reset-password"
          className="
            type-label
            font-medium
            text-fg
          "
        >
          {tAuth(
            "resetPassword.newPasswordLabel",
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
            id="reset-password"

            type={
              showPassword
                ? "text"
                : "password"
            }

            autoComplete="new-password"

            disabled={
              submitting
            }

            placeholder={
              tAuth(
                "resetPassword.newPasswordPlaceholder",
              )
            }

            aria-invalid={
              Boolean(
                errors.password,
              )
            }

            aria-describedby={
              errors.password
                ? "reset-password-error reset-password-requirements"
                : "reset-password-requirements"
            }

            {...register(
              "password",
            )}

            className={`
              h-12
              w-full

              rounded-input
              border

              bg-surface

              ps-11
              pe-12

              type-body
              text-fg

              shadow-[0_3px_12px_rgba(17,17,17,0.055)]

              outline-none

              transition
              duration-150

              placeholder:text-fg-muted

              disabled:cursor-not-allowed
              disabled:opacity-60

              dark:shadow-[0_3px_12px_rgba(0,0,0,0.20)]

              ${
                errors.password
                  ? `
                      border-danger/70
                      focus:border-danger
                      focus:ring-2
                      focus:ring-danger/15
                    `
                  : `
                      border-border/90
                      hover:border-border-strong
                      focus:border-brand-primary/60
                      focus:ring-2
                      focus:ring-focus-ring/20
                    `
              }
            `}
          />

          <button
            type="button"

            onClick={() =>
              setShowPassword(
                (
                  current,
                ) =>
                  !current,
              )
            }

            disabled={
              submitting
            }

            aria-label={
              showPassword
                ? tAuth(
                    "resetPassword.hidePassword",
                  )
                : tAuth(
                    "resetPassword.showPassword",
                  )
            }

            aria-pressed={
              showPassword
            }

            className="
              absolute
              end-2
              top-1/2

              flex
              size-9

              -translate-y-1/2

              items-center
              justify-center

              rounded-button

              text-fg-muted

              transition-colors

              hover:bg-surface-muted
              hover:text-fg

              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-focus-ring

              disabled:cursor-not-allowed
              disabled:opacity-60
            "
          >
            {showPassword ? (
              <EyeOff
                aria-hidden="true"
                className="size-[1.1rem]"
              />
            ) : (
              <Eye
                aria-hidden="true"
                className="size-[1.1rem]"
              />
            )}
          </button>
        </div>

        {errors.password
          ?.message && (
          <p
            id="reset-password-error"
            role="alert"
            className="
              type-caption
              text-danger
            "
          >
            {tValidation(
              errors
                .password
                .message,
            )}
          </p>
        )}
      </div>

      {/* ==================================
          LIVE PASSWORD REQUIREMENTS
         ================================== */}
      <PasswordRequirements
        password={
          password
        }
      />

      {/* ==================================
          CONFIRM PASSWORD
         ================================== */}
      <div className="space-y-2">
        <label
          htmlFor="reset-confirm-password"
          className="
            type-label
            font-medium
            text-fg
          "
        >
          {tAuth(
            "resetPassword.confirmPasswordLabel",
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
            id="reset-confirm-password"

            type={
              showConfirmPassword
                ? "text"
                : "password"
            }

            autoComplete="new-password"

            disabled={
              submitting
            }

            placeholder={
              tAuth(
                "resetPassword.confirmPasswordPlaceholder",
              )
            }

            aria-invalid={
              Boolean(
                errors.confirmPassword,
              )
            }

            aria-describedby={
              errors.confirmPassword
                ? "reset-confirm-password-error"
                : undefined
            }

            {...register(
              "confirmPassword",
            )}

            className={`
              h-12
              w-full

              rounded-input
              border

              bg-surface

              ps-11
              pe-12

              type-body
              text-fg

              shadow-[0_3px_12px_rgba(17,17,17,0.055)]

              outline-none

              transition
              duration-150

              placeholder:text-fg-muted

              disabled:cursor-not-allowed
              disabled:opacity-60

              dark:shadow-[0_3px_12px_rgba(0,0,0,0.20)]

              ${
                errors
                  .confirmPassword
                  ? `
                      border-danger/70
                      focus:border-danger
                      focus:ring-2
                      focus:ring-danger/15
                    `
                  : `
                      border-border/90
                      hover:border-border-strong
                      focus:border-brand-primary/60
                      focus:ring-2
                      focus:ring-focus-ring/20
                    `
              }
            `}
          />

          <button
            type="button"

            onClick={() =>
              setShowConfirmPassword(
                (
                  current,
                ) =>
                  !current,
              )
            }

            disabled={
              submitting
            }

            aria-label={
              showConfirmPassword
                ? tAuth(
                    "resetPassword.hidePassword",
                  )
                : tAuth(
                    "resetPassword.showPassword",
                  )
            }

            aria-pressed={
              showConfirmPassword
            }

            className="
              absolute
              end-2
              top-1/2

              flex
              size-9

              -translate-y-1/2

              items-center
              justify-center

              rounded-button

              text-fg-muted

              transition-colors

              hover:bg-surface-muted
              hover:text-fg

              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-focus-ring

              disabled:cursor-not-allowed
              disabled:opacity-60
            "
          >
            {showConfirmPassword ? (
              <EyeOff
                aria-hidden="true"
                className="size-[1.1rem]"
              />
            ) : (
              <Eye
                aria-hidden="true"
                className="size-[1.1rem]"
              />
            )}
          </button>
        </div>

        {errors
          .confirmPassword
          ?.message && (
          <p
            id="reset-confirm-password-error"
            role="alert"
            className="
              type-caption
              text-danger
            "
          >
            {tValidation(
              errors
                .confirmPassword
                .message,
            )}
          </p>
        )}
      </div>

      {/* ==================================
          RESET BUTTON
         ================================== */}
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

          shadow-[0_7px_22px_rgba(180,83,9,0.20)]

          transition
          duration-150

          hover:bg-action-primary-hover

          hover:shadow-[0_9px_26px_rgba(180,83,9,0.24)]

          active:translate-y-px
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
              "resetPassword.submitting",
            )
          : tAuth(
              "resetPassword.submit",
            )}
      </button>
    </form>
  );
}