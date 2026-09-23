import {
  useState,
} from "react";
import {
  useTranslation,
} from "@onsetway/i18n";
import {
  Eye,
  EyeOff,
  KeyRound,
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
  loginSchema,
  type LoginFormValues,
} from "../schemas";

import type {
  LoginCredentials,
} from "../types";

export interface LoginFormProps {
  onSubmit:
    (
      credentials:
        LoginCredentials,
    ) =>
      void
      | Promise<void>;

  isSubmitting?: boolean;

  error?:
    string
    | null;

  onCredentialsChange?:
    () => void;
}


export function LoginForm({
    
    
  onSubmit,

  isSubmitting =
    false,

  error =
    null,

  onCredentialsChange,
}: LoginFormProps) {
    
  /*
   * UI state only.
   *
   * هل الـPassword ظاهر
   * أو مخفي؟
   */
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

  /*
   * Form state.
   *
   * React Hook Form مسؤول عن:
   *
   * values
   * validation
   * errors
   * submit state
   * focus on errors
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
    useForm<LoginFormValues>({
      /*
       * اربط React Hook Form
       * مع Zod.
       */
      resolver:
        zodResolver(
          loginSchema,
        ),

      /*
       * أول validation للField
       * يصير لما المستخدم
       * يطلع منها.
       *
       * UX أفضل من إظهار error
       * من أول حرف.
       */
      mode:
        "onBlur",

      /*
       * إذا ظهر Error،
       * وبعدها المستخدم بدأ يصلحه،
       * نعيد validation أثناء الكتابة.
       */
      reValidateMode:
        "onChange",

      /*
       * أول field فيها error
       * تاخذ focus عند submit.
       */
      shouldFocusError:
        true,

    defaultValues: {
        email:
            "",

        password:
            "",

        
        },
    });

  /*
   * في الوقت الحالي عندنا
   * submitting state من Page
   * وReact Hook Form.
   *
   * لاحقًا مع TanStack Query
   * رح نبسطها أكثر.
   */
  const submitting =
    isSubmitting ||
    formIsSubmitting;

  /*
   * هذا function لا يعمل
   * إلا إذا Zod قالت:
   *
   * FORM VALID.
   */
  const submit:
    SubmitHandler<LoginFormValues> =
    async (
      values,
    ) => {
      await onSubmit({
        email:
          values.email,

        password:
          values.password,

     
      });
    };

  return (
    <form
      onSubmit={
        handleSubmit(
          submit,
        )
      }
      className="
        w-full
        space-y-5

        text-start
      "
      /*
       * نعطل Browser native
       * validation messages.
       *
       * لأن Zod هي المصدر
       * الموحد للValidation.
       */
      noValidate
    >
      {/* ==================================
          SERVER / LOGIN ERROR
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

      <div className="space-y-2">
        <label
          htmlFor="login-email"
          className="
            type-label
            font-medium

            text-fg
          "
        >
                {tAuth(
                "login.emailLabel",
                )}
        </label>

        <div className="relative">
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
            id="login-email"
            type="email"

            /*
            * Login identifier.
            *
            * "username" is intentional here,
            * even though the value is an email.
            *
            * It helps browser/cloud password
            * managers understand that this
            * field belongs to the login credential.
            */
            autoComplete="username"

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
      "login.emailPlaceholder",
    )
  }

              aria-invalid={
                Boolean(
                  errors.email,
                )
              }

              aria-describedby={
                errors.email
                  ? "login-email-error"
                  : undefined
              }

              {...register(
                "email",
                {
                  onChange: () => {
                    /*
                    * إذا كان عندنا
                    * Server error قديم:
                    *
                    * Invalid credentials
                    *
                    * وبعدين المستخدم
                    * عدّل البيانات،
                    * نشيله.
                    */
                    onCredentialsChange?.();
                  },
                },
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

       {errors.email?.message && (
            <p
                id="login-email-error"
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
          PASSWORD
         ================================== */}

      <div className="space-y-2">
        {/* Label + Forgot Password */}
       <label
        htmlFor="login-password"
        className="
            type-label
            font-medium
            text-fg
        "
        >
        {tAuth(
            "login.passwordLabel",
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
            id="login-password"

            type={
              showPassword
                ? "text"
                : "password"
            }

            /*
            * Tells browser/cloud password managers
            * that this is the user's existing
            * account password.
            */
            autoComplete="current-password"

            disabled={
              submitting
            }
              placeholder={
            tAuth(
              "login.passwordPlaceholder",
            )
          }

            aria-invalid={
              Boolean(
                errors.password,
              )
            }

            aria-describedby={
              errors.password
                ? "login-password-error"
                : undefined
            }

            {...register(
              "password",
              {
                onChange: () => {
                  onCredentialsChange?.();
                },
              },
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

          {/* Show / Hide Password */}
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
                    "login.hidePassword",
                )
                : tAuth(
                    "login.showPassword",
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

        {errors.password?.message && (
        <p
            id="login-password-error"
            role="alert"
            className="
            type-caption
            text-danger
            "
        >
            {tValidation(
            errors.password.message,
            )}
        </p>
        )}
        <div
  className="
    flex
    items-center
    justify-end
    gap-4
  "
>
    {/*
      ==========================================
      REMEMBER ME — DISABLED FOR NOW
      ==========================================

      Do not persist Email/Password credentials
      in localStorage, sessionStorage,
      IndexedDB, or application-managed storage.

      Password saving/autofill is handled by
      the user's browser/cloud password manager.

      If a real "Keep me signed in" feature is
      introduced later, it should be designed
      separately as session persistence.

      <label>
        <input
          type="checkbox"
          {...register("rememberMe")}
        />

        {tAuth("login.rememberMe")}
      </label>
    */}
  {/* Forgot password */}
  <Link
    to="/forgot-password"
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
      "login.forgotPassword",
    )}
  </Link>
</div>
      </div>

      {/* ==================================
          SIGN IN BUTTON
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
            "login.submitting",
            )
        : tAuth(
            "login.submit",
            )}
      </button>
    </form>
  );
}