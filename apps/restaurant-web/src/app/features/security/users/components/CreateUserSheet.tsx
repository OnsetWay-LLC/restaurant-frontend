import {
  useEffect,
  useState,
} from "react";

import {
  Controller,
} from "react-hook-form";

import {
  Check,
  Copy,
  Wand2,
} from "lucide-react";

import {
  PasswordRequirements,
  generatePassword,
} from "@onsetway/auth";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  IconButton,
  Input,
  PasswordInput,
  toast,
} from "@onsetway/ui";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  CREATE_USER_DEFAULTS,
  createUserSchema,
  suggestUsername,
  toCreateUserRequest,
} from "../user-form";

import {
  useCreateUser,
} from "../users.queries";

import type {
  CreateUserFormValues,
} from "../users.types";

import {
  DefaultBranchField,
} from "./DefaultBranchField";

import {
  fieldErrorText,
} from "./field-error";

import {
  PhoneField,
} from "../../../../lib/phone-field";

export interface CreateUserSheetProps {
  open: boolean;

  onOpenChange: (open: boolean) => void;

  onCreated?: (userId: string) => void;
}

/*
 * ==========================================
 * ADD USER
 * ==========================================
 *
 * POST /security/users — sec.user.create
 * (App Access Contract v1.2 §2)
 *
 * - initial password: typed or generated in
 *   the browser (never by the Backend)
 * - the user starts active with NO roles,
 *   so after saving we open their Roles tab
 * - Email Verification v1.3: the server
 *   emails a verification link; the user
 *   can't sign in before opening it
 * - 409 codes land under their field
 */
export function CreateUserSheet({
  open,
  onOpenChange,
  onCreated,
}: CreateUserSheetProps) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const createUser =
    useCreateUser();

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<CreateUserFormValues>({
      schema:
        createUserSchema,
      defaultValues:
        CREATE_USER_DEFAULTS,
      fieldCodes: {
        SEC_USERNAME_EXISTS:
          "username",
        SEC_USER_EMAIL_EXISTS:
          "email",
        SEC_USER_PHONE_EXISTS:
          "phone",
        INVALID_PHONE:
          "phone",
        BRANCH_NOT_FOUND:
          "defaultBranchId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
    dirtyFields,
  } =
    form.formState;

  const [
    passwordRevealed,
    setPasswordRevealed,
  ] =
    useState(false);

  const [
    copied,
    setCopied,
  ] =
    useState(false);

  /*
   * Fresh form every time it opens.
   */
  useEffect(() => {
    if (open) {
      form.reset(
        CREATE_USER_DEFAULTS,
      );
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /*
   * Closing hides the password again, so it
   * is never shown when the sheet reopens.
   */
  function handleOpenChange(
    next: boolean,
  ) {
    if (!next) {
      setPasswordRevealed(false);
      setCopied(false);
    }

    onOpenChange(next);
  }

  /*
   * Suggest a username from the name until
   * the username is typed by hand.
   */
  const fullName =
    form.watch(
      "fullName",
    );

  useEffect(() => {
    if (!dirtyFields.username) {
      form.setValue(
        "username",
        suggestUsername(
          fullName,
        ),
      );
    }
  }, [fullName, dirtyFields.username, form]);

  const password =
    form.watch(
      "password",
    );

  function handleGenerate() {
    form.setValue(
      "password",
      generatePassword(),
      {
        shouldDirty: true,
        shouldValidate: true,
      },
    );

    setPasswordRevealed(true);
    setCopied(false);
  }

  async function handleCopy() {
    if (!password) {
      return;
    }

    try {
      await navigator.clipboard.writeText(
        password,
      );

      setCopied(true);

      toast.success(
        t("form.passwordCopied"),
      );
    } catch {
      /*
       * Clipboard blocked (e.g. plain http):
       * show it so it can be copied by hand.
       */
      setPasswordRevealed(true);
    }
  }

  const onSubmit =
    submit(
      async (values) => {
        const {
          user,
          verificationEmailSent,
        } =
          await createUser.mutateAsync(
            toCreateUserRequest(
              values,
            ),
          );

        /*
         * v1.3: the user can't sign in until
         * they open the link we emailed. If it
         * didn't go out, say so — the profile
         * shows "Resend link".
         */
        if (verificationEmailSent) {
          toast.success(
            t("form.created", {
              name: user.fullName,
            }),
            {
              description: t(
                "form.verificationSent",
                {
                  email: user.email ?? "",
                },
              ),
              duration: 7000,
            },
          );
        } else {
          toast.warning(
            t("form.created", {
              name: user.fullName,
            }),
            {
              description: t(
                "form.verificationNotSent",
              ),
              duration: 9000,
            },
          );
        }

        handleOpenChange(false);

        onCreated?.(
          user.id,
        );
      },
    );

  const optional = (label: string) =>
    `${label} (${t("form.optional")})`;

  const passwordField =
    form.register(
      "password",
      {
        onChange: () =>
          setCopied(false),
      },
    );

  return (
    <FormSheet
      open={open}
      onOpenChange={handleOpenChange}
      title={t("form.createTitle")}
      description={t("form.createDescription")}
      submitLabel={t("form.create")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
    >
      <FormField
        id="user-full-name"
        label={t("form.fullName")}
        required
        error={fieldErrorText(
          errors.fullName,
          t,
        )}
      >
        <Input
          id="user-full-name"
          autoComplete="off"
          maxLength={200}
          {...form.register(
            "fullName",
          )}
        />
      </FormField>

      <FormField
        id="user-username"
        label={t("form.username")}
        required
        description={t(
          "form.usernameHint",
        )}
        error={fieldErrorText(
          errors.username,
          t,
        )}
      >
        <Input
          id="user-username"
          dir="ltr"
          autoComplete="off"
          maxLength={100}
          {...form.register(
            "username",
          )}
        />
      </FormField>

      <FormField
        id="user-email"
        label={t("form.email")}
        required
        description={t(
          "form.emailHint",
        )}
        error={fieldErrorText(
          errors.email,
          t,
        )}
      >
        <Input
          id="user-email"
          type="email"
          dir="ltr"
          autoComplete="off"
          maxLength={255}
          {...form.register(
            "email",
          )}
        />
      </FormField>

      <FormField
        id="user-phone"
        label={optional(
          t("form.phone"),
        )}
        error={fieldErrorText(
          errors.phone,
          t,
        )}
        description={tCommon(
          "phone.hint",
        )}
      >
        <Controller
          control={form.control}
          name="phone"
          render={({ field }) => (
            <PhoneField
              id="user-phone"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isInvalid={Boolean(
                errors.phone,
              )}
            />
          )}
        />
      </FormField>

      <Controller
        control={form.control}
        name="defaultBranchId"
        render={({ field }) => (
          <DefaultBranchField
            value={field.value}
            onChange={field.onChange}
            error={fieldErrorText(
              errors.defaultBranchId,
              t,
            )}
          />
        )}
      />

      <div className="space-y-3">
        <FormField
          id="user-password"
          label={t("form.password")}
          required
          description={t(
            "form.passwordHint",
          )}
          error={fieldErrorText(
            errors.password,
            t,
          )}
        >
          <PasswordInput
            id="user-password"
            autoComplete="new-password"
            aria-describedby="user-password-requirements"
            showLabel={t("form.showPassword")}
            hideLabel={t("form.hidePassword")}
            revealed={passwordRevealed}
            onRevealedChange={setPasswordRevealed}
            actions={[
              <IconButton
                key="generate"
                size="sm"
                aria-label={t("form.generatePassword")}
                title={t("form.generatePassword")}
                icon={<Wand2 aria-hidden="true" />}
                onClick={handleGenerate}
              />,
              <IconButton
                key="copy"
                size="sm"
                aria-label={t("form.copyPassword")}
                title={t("form.copyPassword")}
                disabled={!password}
                icon={
                  copied ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <Copy aria-hidden="true" />
                  )
                }
                onClick={() => {
                  void handleCopy();
                }}
              />,
            ]}
            {...passwordField}
          />
        </FormField>

        <PasswordRequirements
          id="user-password-requirements"
          password={password}
        />
      </div>
    </FormSheet>
  );
}
