import {
  Mail,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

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
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from "../schemas";

export interface ForgotPasswordFormProps {
  onSubmit:
    (
      values:
        ForgotPasswordFormValues,
    ) =>
      void
      | Promise<void>;

  isSubmitting?: boolean;

  error?:
    string
    | null;
}

export function ForgotPasswordForm({
  onSubmit,

  isSubmitting =
    false,

  error =
    null,
}: ForgotPasswordFormProps) {
  /*
   * Auth UI translations:
   *
   * forgotPassword.title
   * forgotPassword.submit
   * ...
   */
  const {
    t: tAuth,
  } =
    useTranslation(
      "auth",
    );

  /*
   * Validation translations:
   *
   * auth.emailRequired
   * auth.emailInvalid
   */
  const {
    t: tValidation,
  } =
    useTranslation(
      "validation",
    );

  /*
   * React Hook Form owns:
   *
   * email value
   * validation
   * errors
   * submit state
   */
  const {
    register,

    handleSubmit,

    formState: {
      errors,

      isSubmitting:
        formIsSubmitting,
    },
  } =
    useForm<ForgotPasswordFormValues>({
      /*
       * Connect:
       *
       * React Hook Form
       *       ↓
       * Zod
       */
      resolver:
        zodResolver(
          forgotPasswordSchema,
        ),

      /*
       * First validation:
       *
       * when user leaves field.
       */
      mode:
        "onBlur",

      /*
       * After an error exists:
       *
       * re-check while user types.
       */
      reValidateMode:
        "onChange",

      /*
       * On submit error:
       *
       * focus first invalid field.
       */
      shouldFocusError:
        true,

      defaultValues: {
        email:
          "",
      },
    });

  /*
   * We may later have:
   *
   * form submitting
   * OR
   * TanStack Query mutation pending.
   */
  const submitting =
    formIsSubmitting ||
    isSubmitting;

  /*
   * This function only runs
   * if Zod validation succeeds.
   */
  const submit:
    SubmitHandler<ForgotPasswordFormValues> =
    async (
      values,
    ) => {
      await onSubmit({
        email:
          values.email,
      });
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
          EMAIL
         ================================== */}
      <div
        className="
          space-y-2
        "
      >
        <label
          htmlFor="forgot-password-email"
          className="
            type-label
            font-medium

            text-fg
          "
        >
          {tAuth(
            "forgotPassword.emailLabel",
          )}
        </label>

        <div
          className="
            relative
          "
        >
          <Mail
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
            id="forgot-password-email"

            type="email"

            autoComplete="email"

            inputMode="email"

            autoCapitalize="none"

            spellCheck={
              false
            }

            disabled={
              submitting
            }

            placeholder={
              tAuth(
                "forgotPassword.emailPlaceholder",
              )
            }

            aria-invalid={
              Boolean(
                errors.email,
              )
            }

            aria-describedby={
              errors.email
                ? "forgot-password-email-error"
                : undefined
            }

            {...register(
              "email",
            )}

            className={`
              h-12
              w-full

              rounded-input

              border

              bg-surface

              ps-11
              pe-4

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
                errors.email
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
        </div>

        {/* Validation error */}
        {errors.email?.message && (
          <p
            id="forgot-password-email-error"
            role="alert"
            className="
              type-caption
              text-danger
            "
          >
            {tValidation(
              errors.email.message,
            )}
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
              "forgotPassword.submitting",
            )
          : tAuth(
              "forgotPassword.submit",
            )}
      </button>

      {/* ==================================
          BACK TO LOGIN
         ================================== */}
      <div
        className="
          text-center
        "
      >
        <Link
          to="/login"
          className="
            type-body-sm
            font-medium

            text-brand-primary

            transition-colors

            hover:text-brand-secondary
            hover:underline

            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
          "
        >
          {tAuth(
            "forgotPassword.backToSignIn",
          )}
        </Link>
      </div>
    </form>
  );
}