import {
  useEffect,
} from "react";

import {
  FolderTree,
  Info,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  z,
} from "zod";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  accountLabel,
} from "../accounting-logic";

import {
  useCreateAccount,
  useNextCode,
  useUpdateAccount,
} from "../accounting.queries";

import type {
  Account,
} from "../accounting.types";

import {
  AccountTypeBadge,
} from "../components/accounting-ui";

const accountFormSchema = z.object({
  name: z.string().trim().min(1, "accounts.form.errors.nameRequired").max(200, "accounts.form.errors.tooLong"),
  code: z.string().trim().regex(/^\d*$/, "accounts.form.errors.codeDigits"),
  isActive: z.boolean(),
});

type AccountFormValues = z.infer<typeof accountFormSchema>;

/*
 * ==========================================
 * ADD / EDIT AN ACCOUNT (§3.5, §3.6)
 * ==========================================
 *
 * Add under a parent (acc.chart-of-accounts
 * .configure):
 *   POST /accounting/accounts
 *   - the code is suggested by the server
 *     (GET …/next-code), digits only, may be
 *     changed (empty = the next one)
 *   - it takes its parent's type
 *   - a parent that took entries can't get
 *     children (PARENT_ACCOUNT_HAS_ENTRIES);
 *     a leaf parent becomes a group account
 *
 * Edit: PATCH name / active only (code, type
 * and parent never change). Roots can only
 * be renamed; an account the system uses
 * (mapping) can't be turned off until it's
 * re-mapped (ACCOUNT_IS_MAPPED).
 *
 * Mounted per opening.
 */
export function AccountFormSheet({
  parent,
  account,
  onOpenChange,
}: {
  parent?: Account;
  account?: Account;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const create =
    useCreateAccount();

  const update =
    useUpdateAccount(
      account?.id ?? "",
    );

  const nextCode =
    useNextCode(
      account
        ? null
        : (parent?.id ?? null),
    );

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<AccountFormValues>({
      schema:
        accountFormSchema,
      defaultValues: {
        name:
          account?.name ?? "",
        code: "",
        isActive:
          account?.isActive ?? true,
      },
      fieldCodes: {
        ACCOUNT_CODE_DUPLICATE:
          "code",
        ACCOUNT_CODE_OUT_OF_RANGE:
          "code",
        ACCOUNT_CODE_RANGE_EXHAUSTED:
          "code",
        SYSTEM_ACCOUNT_LOCKED:
          "isActive",
        ACCOUNT_IS_MAPPED:
          "isActive",
        ACCOUNT_HAS_ACTIVE_CHILDREN:
          "isActive",
        PARENT_ACCOUNT_INACTIVE:
          "isActive",
      },
    });

  /*
   * The suggested code arrives after the
   * form opens: fill it unless typed over.
   */
  useEffect(() => {
    if (
      nextCode.data &&
      !form.getFieldState("code")
        .isDirty
    ) {
      form.setValue(
        "code",
        nextCode.data,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextCode.data]);

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({
      control:
        form.control,
    }) as AccountFormValues;

  const target =
    account ?? parent;

  const changed =
    !account ||
    values.name.trim() !==
      account.name ||
    values.isActive !==
      account.isActive;

  const onSubmit =
    submit(
      async (form_) => {
        if (account) {
          const patch: {
            name?: string;
            is_active?: boolean;
          } = {};

          if (form_.name.trim() !== account.name) {
            patch.name = form_.name.trim();
          }

          if (form_.isActive !== account.isActive) {
            patch.is_active = form_.isActive;
          }

          if (Object.keys(patch).length > 0) {
            await update.mutateAsync(patch);
          }

          toast.success(
            t("accounts.form.updated", {
              name: form_.name.trim(),
            }),
          );
          onOpenChange(false);

          return;
        }

        if (!parent) {
          return;
        }

        const saved =
          await create.mutateAsync({
            parent_account_id:
              parent.id,
            name: form_.name.trim(),
            code:
              form_.code.trim() ||
              undefined,
            account_type:
              parent.type,
          });

        toast.success(
          t("accounts.form.created", {
            account:
              accountLabel(saved),
          }),
        );
        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={
        account
          ? t("accounts.form.editTitle", {
              account:
                accountLabel(account),
            })
          : t("accounts.form.newTitle")
      }
      description={
        account
          ? t("accounts.form.editDescription")
          : t("accounts.form.newDescription")
      }
      submitLabel={
        account
          ? t("accounts.form.save")
          : t("accounts.form.create")
      }
      submitDisabled={!changed}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      {target && (
        <div className="flex items-center gap-3 rounded-card border border-border bg-surface-muted/60 px-4 py-3">
          <FolderTree
            aria-hidden="true"
            className="size-4 shrink-0 text-brand-primary"
          />
          <div className="min-w-0 flex-1">
            <p className="type-caption text-fg-muted">
              {account
                ? t("accounts.form.thisAccount")
                : t("accounts.form.under")}
            </p>
            <p className="truncate type-body-sm font-semibold text-fg">
              {accountLabel(target)}
            </p>
          </div>
          <AccountTypeBadge
            type={target.type}
          />
        </div>
      )}

      {!account &&
        parent?.isPostable && (
          <InfoBanner
            tone="info"
            icon={<Info />}
            title={t("accounts.form.becomesGroup", {
              name: parent.name,
            })}
          />
        )}

      <FormField
        id="account-name"
        label={t("accounts.fields.name")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="account-name"
          autoComplete="off"
          maxLength={200}
          autoFocus
          isInvalid={Boolean(
            errors.name,
          )}
          {...form.register("name")}
        />
      </FormField>

      {!account && (
        <FormField
          id="account-code"
          label={t("accounts.fields.code")}
          description={t(
            "accounts.form.codeHint",
            {
              prefix:
                parent?.code ?? "",
            },
          )}
          error={fieldErrorText(
            errors.code,
            t,
          )}
        >
          <Input
            id="account-code"
            inputMode="numeric"
            dir="ltr"
            autoComplete="off"
            className="font-mono"
            placeholder={
              nextCode.isPending
                ? "…"
                : undefined
            }
            isInvalid={Boolean(
              errors.code,
            )}
            {...form.register("code")}
          />
        </FormField>
      )}

      {account && (
        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FormField
              id="account-active"
              label={t("accounts.fields.active")}
              error={fieldErrorText(
                errors.isActive,
                t,
              )}
            >
              <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3.5">
                <span className="type-caption text-fg-secondary">
                  {account.isSystem
                    ? t("accounts.form.systemLocked")
                    : field.value
                      ? t("accounts.form.activeOn")
                      : t("accounts.form.activeOff")}
                </span>
                <Switch
                  checked={field.value}
                  disabled={account.isSystem}
                  onCheckedChange={
                    field.onChange
                  }
                />
              </label>
            </FormField>
          )}
        />
      )}
    </FormSheet>
  );
}
