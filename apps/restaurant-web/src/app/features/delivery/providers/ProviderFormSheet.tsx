import {
  Controller,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Select,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  useServerForm,
} from "@onsetway/app-kit";

import {
  PhoneField,
} from "../../../lib/phone-field";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  usePostableAccounts,
} from "../../accounting/accounting.queries";

import {
  AccountPicker,
} from "../../accounting/components/accounting-ui";

import {
  providerFormSchema,
  providerFormValues,
  toProviderBody,
  type ProviderFormValues,
} from "./providers-logic";

import {
  useSaveProvider,
} from "./providers.queries";

import {
  INTEGRATION_MODES,
  PROVIDER_TYPES,
  type Provider,
} from "./providers.types";

/*
 * ==========================================
 * ADD / EDIT A DELIVERY COMPANY (DLV §4)
 * ==========================================
 *
 * Code (fixed after creation), name, kind
 * (marketplace / own fleet / both), how
 * orders arrive, tax number, contact, and the
 * two accounts its money goes through:
 * receivable (an asset) and commission
 * expense (an expense) — postable and active.
 */
export function ProviderFormSheet({
  provider,
  onOpenChange,
  onSaved,
}: {
  provider: Provider | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (provider: Provider) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const save =
    useSaveProvider(provider?.id ?? null);

  const accounts =
    usePostableAccounts();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ProviderFormValues>({
      schema: providerFormSchema,
      defaultValues: providerFormValues(provider),
      fieldCodes: {
        DLV_PROVIDER_CODE_DUPLICATE: "code",
        DLV_INVALID_ACCOUNT: "receivableAccountId",
        INVALID_PHONE: "contactPhone",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onSubmit =
    submit(async (values) => {
      const saved = await save.mutateAsync(toProviderBody(values, Boolean(provider)));

      toast.success(provider ? t("providers.form.updated", { name: saved.name }) : t("providers.form.created", { name: saved.name }));
      onSaved?.(saved);
      onOpenChange(false);
    });

  const assets =
    (accounts.data ?? []).filter((account) => account.type === "asset");

  const expenses =
    (accounts.data ?? []).filter((account) => account.type === "expense");

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={provider ? t("providers.form.editTitle", { name: provider.name }) : t("providers.form.newTitle")}
      description={t("providers.form.description")}
      submitLabel={provider ? t("common.save") : t("providers.form.create")}
      submitDisabled={Boolean(provider) && !isDirty}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <FormField
          id="provider-name"
          label={t("providers.fields.name")}
          required
          error={fieldErrorText(errors.name, t)}
        >
          <Input
            id="provider-name"
            autoComplete="off"
            maxLength={120}
            placeholder={t("providers.fields.namePlaceholder")}
            isInvalid={Boolean(errors.name)}
            {...form.register("name")}
          />
        </FormField>
        <FormField
          id="provider-code"
          label={t("providers.fields.code")}
          description={provider ? t("providers.fields.codeLocked") : undefined}
          required={!provider}
          error={fieldErrorText(errors.code, t)}
        >
          <Input
            id="provider-code"
            dir="ltr"
            autoComplete="off"
            maxLength={20}
            disabled={Boolean(provider)}
            className="font-mono uppercase"
            placeholder="TLB"
            isInvalid={Boolean(errors.code)}
            {...form.register("code")}
          />
        </FormField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormField
              id="provider-type"
              label={t("providers.fields.type")}
            >
              <Select
                aria-label={t("providers.fields.type")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                options={PROVIDER_TYPES.map((type) => ({ value: type, label: t(`providers.type.${type}`) }))}
              />
            </FormField>
          )}
        />
        <Controller
          control={form.control}
          name="integration"
          render={({ field }) => (
            <FormField
              id="provider-integration"
              label={t("providers.fields.integration")}
            >
              <Select
                aria-label={t("providers.fields.integration")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                options={INTEGRATION_MODES.map((mode) => ({ value: mode, label: t(`providers.integration.${mode}`) }))}
              />
            </FormField>
          )}
        />
      </div>

      <FormField
        id="provider-tax"
        label={t("providers.fields.taxNumber")}
        error={fieldErrorText(errors.taxNumber, t)}
      >
        <Input
          id="provider-tax"
          dir="ltr"
          autoComplete="off"
          maxLength={50}
          isInvalid={Boolean(errors.taxNumber)}
          {...form.register("taxNumber")}
        />
      </FormField>

      <fieldset className="space-y-3 rounded-card border border-border p-3">
        <legend className="px-1 type-label font-medium text-fg">{t("providers.fields.contact")}</legend>
        <FormField
          id="provider-contact-name"
          label={t("providers.fields.contactName")}
          error={fieldErrorText(errors.contactName, t)}
        >
          <Input
            id="provider-contact-name"
            autoComplete="off"
            maxLength={120}
            {...form.register("contactName")}
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="contactPhone"
            render={({ field }) => (
              <FormField
                id="provider-contact-phone"
                label={t("providers.fields.contactPhone")}
                error={fieldErrorText(errors.contactPhone, t)}
              >
                <PhoneField
                  id="provider-contact-phone"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  isInvalid={Boolean(errors.contactPhone)}
                />
              </FormField>
            )}
          />
          <FormField
            id="provider-contact-email"
            label={t("providers.fields.contactEmail")}
            error={fieldErrorText(errors.contactEmail, t)}
          >
            <Input
              id="provider-contact-email"
              type="email"
              dir="ltr"
              autoComplete="off"
              isInvalid={Boolean(errors.contactEmail)}
              {...form.register("contactEmail")}
            />
          </FormField>
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="receivableAccountId"
          render={({ field }) => (
            <FormField
              id="provider-receivable"
              label={t("providers.fields.receivable")}
              description={t("providers.fields.receivableHint")}
              error={fieldErrorText(errors.receivableAccountId, t)}
            >
              <AccountPicker
                id="provider-receivable"
                accounts={assets}
                value={field.value}
                onChange={field.onChange}
                allowEmptyLabel={t("providers.fields.noAccount")}
                isInvalid={Boolean(errors.receivableAccountId)}
              />
            </FormField>
          )}
        />
        <Controller
          control={form.control}
          name="commissionAccountId"
          render={({ field }) => (
            <FormField
              id="provider-commission-account"
              label={t("providers.fields.commissionAccount")}
              description={t("providers.fields.commissionAccountHint")}
              error={fieldErrorText(errors.commissionAccountId, t)}
            >
              <AccountPicker
                id="provider-commission-account"
                accounts={expenses}
                value={field.value}
                onChange={field.onChange}
                allowEmptyLabel={t("providers.fields.noAccount")}
                isInvalid={Boolean(errors.commissionAccountId)}
              />
            </FormField>
          )}
        />
      </div>

      <FormField
        id="provider-notes"
        label={t("providers.fields.notes")}
        error={fieldErrorText(errors.notes, t)}
      >
        <Input
          id="provider-notes"
          autoComplete="off"
          maxLength={500}
          {...form.register("notes")}
        />
      </FormField>
    </FormSheet>
  );
}
