import {
  FolderTree,
  Languages,
  Lock,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import {
  Collapsible,
  FormField,
  InfoBanner,
  Input,
  Select,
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
  accountFormSchema,
  accountFormValues,
  accountLabel,
  motherLinkChoices,
  NAME_LANGUAGES,
  toCreateAccountBody,
  toUpdateAccountBody,
  type AccountCaps,
  type AccountFormValues,
} from "../accounting-logic";

import {
  useAccountTree,
  useCreateAccount,
  useNextCode,
  useUpdateAccount,
} from "../accounting.queries";

import {
  CASH_FLOW_CLASSES,
  type Account,
  type Book,
} from "../accounting.types";

import {
  AccountPicker,
  AccountTypeBadge,
} from "../components/accounting-ui";

/*
 * ==========================================
 * ADD / EDIT AN ACCOUNT (§4)
 * ==========================================
 *
 * Add under a category (level 3,
 * chart-of-accounts.configure):
 *   POST /accounting/accounts — the code is
 *   given by the server (shown from
 *   …/next-code); name + its translations
 *   (9 languages); under "Other" also the
 *   balance side and the statement.
 *
 * Edit (PATCH, only what changed and what
 * the user may change — accountCaps):
 *   name + names (sent together: a name
 *   alone wipes the translations) · on / off
 *   (CFO) · cash-flow class · the mother
 *   account it rolls into (a branch's own
 *   chart).
 *
 * Mounted per opening.
 */
export function AccountFormSheet({
  parent,
  account,
  book,
  mother,
  caps,
  onOpenChange,
}: {
  parent?: Account;
  account?: Account;
  book: Book;
  mother: Book | null;
  caps?: AccountCaps;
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
    useUpdateAccount(account?.id ?? "");

  const nextCode =
    useNextCode(account ? null : (parent?.id ?? null));

  const motherTree =
    useAccountTree(mother?.branchId, Boolean(caps?.motherLink && mother));

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<AccountFormValues>({
      schema: accountFormSchema,
      defaultValues: accountFormValues(account ?? null, parent ?? null),
      fieldCodes: {
        ACCOUNT_CODE_RANGE_EXHAUSTED: "name",
        ACC_OTHER_NATURE_REQUIRED: "normalBalance",
        SYSTEM_ACCOUNT_LOCKED: "isActive",
        ACCOUNT_IS_MAPPED: "isActive",
        ACCOUNT_HAS_ACTIVE_CHILDREN: "isActive",
        PARENT_ACCOUNT_INACTIVE: "isActive",
        ACC_MOTHER_ACCOUNT_INVALID: "motherCode",
        ACC_MOTHER_LINK_NOT_NEEDED: "motherCode",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({ control: form.control }) as AccountFormValues;

  const target =
    account ?? parent;

  const can =
    caps ?? { add: true, rename: true, toggle: false, cashFlow: false, motherLink: false, remove: false };

  const changed =
    !account || Object.keys(toUpdateAccountBody(values, account, can)).length > 0;

  const onSubmit =
    submit(async (current) => {
      if (account) {
        const body = toUpdateAccountBody(current, account, can);

        if (Object.keys(body).length > 0) {
          await update.mutateAsync(body);
        }

        toast.success(t("accounts.form.updated", { name: current.name.trim() }));
        onOpenChange(false);

        return;
      }

      if (!parent) {
        return;
      }

      const saved = await create.mutateAsync(toCreateAccountBody(current, parent.id));

      toast.success(t("accounts.form.created", { account: accountLabel(saved) }));
      onOpenChange(false);
    });

  const languageName =
    (code: string) => SUPPORTED_LANGUAGES.find((language) => language.code === code)?.nativeName ?? code;

  const motherChoices =
    account ? motherLinkChoices(account, motherTree.data ?? []) : [];

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={account ? t("accounts.form.editTitle", { account: accountLabel(account) }) : t("accounts.form.newTitle")}
      description={account ? t("accounts.form.editDescription") : t("accounts.form.newDescription")}
      submitLabel={account ? t("accounts.form.save") : t("accounts.form.create")}
      submitDisabled={!changed}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      {target && (
        <div className="flex items-center gap-3 rounded-card border border-border bg-surface-muted/60 px-4 py-3">
          <FolderTree
            aria-hidden="true"
            className="size-4 shrink-0 text-brand-primary"
          />
          <div className="min-w-0 flex-1">
            <p className="type-caption text-fg-muted">{account ? t("accounts.form.thisAccount") : t("accounts.form.under")}</p>
            <p className="truncate type-body-sm font-semibold text-fg">{accountLabel(target)}</p>
            <p className="type-caption text-fg-muted">{t("accounts.form.inBook", { name: book.branchName })}</p>
          </div>
          <AccountTypeBadge type={target.type} />
        </div>
      )}

      {account && !can.rename && (
        <InfoBanner
          tone="info"
          icon={<Lock />}
          title={account.fromMother ? t("accounts.form.fromMother") : t("accounts.autoLocked")}
        />
      )}

      <FormField
        id="account-name"
        label={t("accounts.fields.name")}
        description={t("accounts.form.nameHint")}
        required
        error={fieldErrorText(errors.name, t)}
      >
        <Input
          id="account-name"
          autoComplete="off"
          maxLength={200}
          autoFocus={can.rename}
          disabled={!can.rename}
          isInvalid={Boolean(errors.name)}
          {...form.register("name")}
        />
      </FormField>

      <Collapsible
        title={
          <span className="inline-flex items-center gap-2">
            <Languages
              aria-hidden="true"
              className="size-4 text-brand-primary"
            />
            {t("accounts.form.translations", { count: NAME_LANGUAGES.filter((lang) => values.names?.[lang]?.trim()).length })}
          </span>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {NAME_LANGUAGES.map((lang) => (
            <FormField
              key={lang}
              id={`account-name-${lang}`}
              label={languageName(lang)}
              error={fieldErrorText(errors.names?.[lang], t)}
            >
              <Input
                id={`account-name-${lang}`}
                dir={i18n.dir(lang)}
                lang={lang}
                autoComplete="off"
                maxLength={200}
                disabled={!can.rename}
                {...form.register(`names.${lang}`)}
              />
            </FormField>
          ))}
        </div>
      </Collapsible>

      {!account && (
        <FormField
          id="account-code"
          label={t("accounts.fields.code")}
          description={t("accounts.form.codeAuto")}
        >
          <Input
            id="account-code"
            dir="ltr"
            readOnly
            className="font-mono"
            value={nextCode.data ?? "…"}
          />
        </FormField>
      )}

      {values.needsNature && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="normalBalance"
            render={({ field }) => (
              <FormField
                id="account-nature"
                label={t("accounts.fields.nature")}
                required
                error={fieldErrorText(errors.normalBalance, t)}
              >
                <Select
                  aria-label={t("accounts.fields.nature")}
                  dir={i18n.dir()}
                  value={field.value}
                  placeholder={t("accounts.form.pick")}
                  isInvalid={Boolean(errors.normalBalance)}
                  onValueChange={field.onChange}
                  options={[
                    { value: "debit", label: t("accounts.nature.debit") },
                    { value: "credit", label: t("accounts.nature.credit") },
                  ]}
                />
              </FormField>
            )}
          />
          <Controller
            control={form.control}
            name="statement"
            render={({ field }) => (
              <FormField
                id="account-statement"
                label={t("accounts.fields.statement")}
                required
                error={fieldErrorText(errors.statement, t)}
              >
                <Select
                  aria-label={t("accounts.fields.statement")}
                  dir={i18n.dir()}
                  value={field.value}
                  placeholder={t("accounts.form.pick")}
                  isInvalid={Boolean(errors.statement)}
                  onValueChange={field.onChange}
                  options={[
                    { value: "balance_sheet", label: t("accounts.statement.balance_sheet") },
                    { value: "income_statement", label: t("accounts.statement.income_statement") },
                  ]}
                />
              </FormField>
            )}
          />
        </div>
      )}

      {account && can.cashFlow && (
        <Controller
          control={form.control}
          name="cashFlowClass"
          render={({ field }) => (
            <FormField
              id="account-cash-flow"
              label={t("accounts.fields.cashFlow")}
              description={t("accounts.form.cashFlowHint")}
            >
              <Select
                aria-label={t("accounts.fields.cashFlow")}
                dir={i18n.dir()}
                value={field.value || "none"}
                onValueChange={(value) => field.onChange(value === "none" ? "" : value)}
                options={[
                  { value: "none", label: t("accounts.cashFlow.none") },
                  ...CASH_FLOW_CLASSES.map((value) => ({ value, label: t(`accounts.cashFlow.${value}`) })),
                ]}
              />
            </FormField>
          )}
        />
      )}

      {account && can.motherLink && (
        <Controller
          control={form.control}
          name="motherCode"
          render={({ field }) => (
            <FormField
              id="account-mother"
              label={t("accounts.fields.motherAccount")}
              description={t("accounts.form.motherHint")}
              error={fieldErrorText(errors.motherCode, t)}
            >
              <AccountPicker
                id="account-mother"
                accounts={motherChoices}
                value={motherChoices.find((item) => item.code === field.value)?.id ?? ""}
                onChange={(id) => field.onChange(motherChoices.find((item) => item.id === id)?.code ?? "")}
                allowEmptyLabel={t("accounts.form.sameCode")}
                isInvalid={Boolean(errors.motherCode)}
              />
            </FormField>
          )}
        />
      )}

      {account && (
        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FormField
              id="account-active"
              label={t("accounts.fields.active")}
              error={fieldErrorText(errors.isActive, t)}
            >
              <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3.5">
                <span className="type-caption text-fg-secondary">
                  {account.isSystem
                    ? t("accounts.form.systemLocked")
                    : !can.toggle
                      ? t("accounts.form.toggleNoPermission")
                      : field.value
                        ? t("accounts.form.activeOn")
                        : t("accounts.form.activeOff")}
                </span>
                <Switch
                  checked={field.value}
                  disabled={!can.toggle}
                  onCheckedChange={field.onChange}
                />
              </label>
            </FormField>
          )}
        />
      )}
    </FormSheet>
  );
}
