import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Combobox,
  FormField,
  Input,
  SegmentedControl,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  useServerForm,
} from "@onsetway/app-kit";

import {
  todayDay,
} from "../../../lib/calendar-day";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useProviders,
} from "../../delivery/providers/providers.queries";

import {
  useEmployees,
} from "../../hr/employees/employees.queries";

import {
  useSuppliers,
} from "../../purchasing/suppliers/suppliers.queries";

import {
  type Book,
} from "../accounting.types";

import {
  usePostableAccounts,
} from "../accounting.queries";

import {
  AccountPicker,
} from "../components/accounting-ui";

import {
  toVoucherBody,
  voucherFormSchema,
  voucherFormValues,
  type VoucherFormValues,
} from "./vouchers-logic";

import {
  useCreateVoucher,
} from "./vouchers.api";

import {
  keepAccountFor,
} from "./method-accounts";

import {
  PayingAccountNotice,
} from "./PayingAccountNotice";

import {
  usePayingAccountHint,
  usePayingAccounts,
} from "./use-paying-accounts";

import {
  PARTY_TYPES,
  PAYMENT_METHODS,
  type CashVoucher,
  type VoucherKind,
} from "./vouchers.types";

/*
 * ==========================================
 * NEW RECEIPT / PAYMENT VOUCHER (§8)
 * ==========================================
 *
 * POST /accounting/cash-vouchers
 * (acc.cash-voucher.create) on the book on
 * screen:
 *   Receipt | Payment
 *   Date · Cash or bank account (that book)
 *   From / to: supplier · delivery company ·
 *   employee (advance | salary) · an account
 *   (owner's money, a cash expense, bank
 *   fees…)
 *   Amount (tax included) · how · reference
 * It posts at once (an entry is made).
 */
export function VoucherFormSheet({
  kind,
  book,
  onOpenChange,
  onSaved,
}: {
  kind: VoucherKind;
  book: Book;
  onOpenChange: (open: boolean) => void;
  onSaved?: (voucher: CashVoucher) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const create =
    useCreateVoucher();

  const accounts =
    usePostableAccounts(true, book.branchId);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<VoucherFormValues>({
      schema: voucherFormSchema,
      defaultValues: voucherFormValues(kind, todayDay()),
      fieldCodes: {
        INVALID_CASH_ACCOUNT: "cashAccountId",
        INVALID_COUNTER_ACCOUNT: "counterAccountId",
        PARTY_NOT_FOUND: "partyId",
        PERIOD_CLOSED: "date",
        PERIOD_LOCKED: "date",
        FISCAL_YEAR_CLOSED: "date",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({ control: form.control }) as VoucherFormValues;

  const suppliers =
    useSuppliers({ page: 1, limit: 100, status: "active" }, values.partyType === "supplier");

  const providers =
    useProviders({ page: 1, limit: 100, status: "active" });

  const employees =
    useEmployees({ page: 1, limit: 100 }, values.partyType === "employee");

  /*
   * 2026-11-23 §1: the method narrows the
   * list (cash → 1101 boxes; the others →
   * 1102 banks, or 1103 collections when
   * receiving), so PAYMENT_METHOD_ACCOUNT_MISMATCH
   * can't happen.
   */
  const paying =
    usePayingAccounts({ bookId: book.branchId, method: values.method, direction: values.kind });

  const payingHint =
    usePayingAccountHint(values.method, values.kind);

  const parties =
    values.partyType === "supplier"
      ? (suppliers.data?.items ?? []).map((item) => ({ value: item.id, label: `${item.code} · ${item.name}` }))
      : values.partyType === "delivery_provider"
        ? (providers.data?.items ?? []).map((item) => ({ value: item.id, label: item.name }))
        : (employees.data?.items ?? []).map((item) => ({ value: item.id, label: `${item.code} · ${item.fullName}` }));

  const onSubmit =
    submit(async (current) => {
      const saved = await create.mutateAsync(toVoucherBody(current, book.branchId));

      toast.success(t("vouchers.created", { number: saved.number }));
      onSaved?.(saved);
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t(`vouchers.newTitle.${values.kind}`)}
      description={t("vouchers.formDescription", { name: book.branchName })}
      submitLabel={t("vouchers.post")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <Controller
        control={form.control}
        name="kind"
        render={({ field }) => (
          <SegmentedControl
            aria-label={t("vouchers.kind")}
            dir={i18n.dir()}
            tone="primary"
            value={field.value}
            onValueChange={(value) => {
              field.onChange(value);
              form.setValue("cashAccountId", keepAccountFor(paying.all, form.getValues("cashAccountId"), form.getValues("method"), value as VoucherKind));
            }}
            options={[
              { value: "receipt", label: t("vouchers.kinds.receipt") },
              { value: "payment", label: t("vouchers.kinds.payment") },
            ]}
          />
        )}
      />
      <p className="type-caption text-fg-secondary">{t(`vouchers.kindHint.${values.kind}`)}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="voucher-date"
          label={t("vouchers.fields.date")}
          required
          error={fieldErrorText(errors.date, t)}
        >
          <Input
            id="voucher-date"
            type="date"
            isInvalid={Boolean(errors.date)}
            {...form.register("date")}
          />
        </FormField>

        <FormField
          id="voucher-amount"
          label={t("vouchers.fields.amount")}
          description={t("vouchers.amountHint")}
          required
          error={fieldErrorText(errors.amount, t)}
        >
          <Input
            id="voucher-amount"
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            isInvalid={Boolean(errors.amount)}
            {...form.register("amount")}
          />
        </FormField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="method"
          render={({ field }) => (
            <FormField
              id="voucher-method"
              label={t("vouchers.fields.method")}
            >
              <Select
                aria-label={t("vouchers.fields.method")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value);
                  form.setValue("cashAccountId", keepAccountFor(paying.all, form.getValues("cashAccountId"), value, values.kind));
                }}
                options={PAYMENT_METHODS.map((value) => ({ value, label: t(`vouchers.methods.${value}`) }))}
              />
            </FormField>
          )}
        />

        <Controller
          control={form.control}
          name="cashAccountId"
          render={({ field }) => (
            <FormField
              id="voucher-cash"
              label={t("vouchers.fields.cash")}
              description={payingHint}
              required
              error={fieldErrorText(errors.cashAccountId, t)}
            >
              <AccountPicker
                id="voucher-cash"
                accounts={paying.accounts}
                value={field.value}
                onChange={field.onChange}
                disabled={paying.isPending}
                isInvalid={Boolean(errors.cashAccountId)}
              />
            </FormField>
          )}
        />
      </div>

      <PayingAccountNotice
        problem={paying.problem}
        method={values.method}
        direction={values.kind}
        onRetry={paying.retry}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="partyType"
          render={({ field }) => (
            <FormField
              id="voucher-party-type"
              label={values.kind === "receipt" ? t("vouchers.fields.from") : t("vouchers.fields.to")}
            >
              <Select
                aria-label={t("vouchers.fields.partyType")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value);
                  form.setValue("partyId", "");
                  form.setValue("counterAccountId", "");
                }}
                options={PARTY_TYPES.map((value) => ({ value, label: t(`vouchers.partyTypes.${value}`) }))}
              />
            </FormField>
          )}
        />

        {values.partyType === "account" ? (
          <Controller
            control={form.control}
            name="counterAccountId"
            render={({ field }) => (
              <FormField
                id="voucher-counter"
                label={t("vouchers.fields.counter")}
                description={t("vouchers.counterHint")}
                required
                error={fieldErrorText(errors.counterAccountId, t)}
              >
                <AccountPicker
                  id="voucher-counter"
                  accounts={accounts.data ?? []}
                  value={field.value}
                  onChange={field.onChange}
                  isInvalid={Boolean(errors.counterAccountId)}
                />
              </FormField>
            )}
          />
        ) : (
          <Controller
            control={form.control}
            name="partyId"
            render={({ field }) => (
              <FormField
                id="voucher-party"
                label={t(`vouchers.partyTypes.${values.partyType}`)}
                required
                error={fieldErrorText(errors.partyId, t)}
              >
                <Combobox
                  id="voucher-party"
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder={t("vouchers.pickParty")}
                  emptyLabel={t("vouchers.noParties")}
                  isInvalid={Boolean(errors.partyId)}
                  options={parties}
                />
              </FormField>
            )}
          />
        )}
      </div>

      {values.partyType === "employee" && (
        <Controller
          control={form.control}
          name="employeePurpose"
          render={({ field }) => (
            <FormField
              id="voucher-purpose"
              label={t("vouchers.fields.purpose")}
            >
              <SegmentedControl
                aria-label={t("vouchers.fields.purpose")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                options={[
                  { value: "advance", label: t("vouchers.purposes.advance") },
                  { value: "salary", label: t("vouchers.purposes.salary") },
                ]}
              />
            </FormField>
          )}
        />
      )}

      <FormField
        id="voucher-reference"
        label={t("vouchers.fields.reference")}
        description={t("vouchers.referenceHint")}
        error={fieldErrorText(errors.reference, t)}
      >
        <Input
          id="voucher-reference"
          autoComplete="off"
          maxLength={100}
          {...form.register("reference")}
        />
      </FormField>

      <FormField
        id="voucher-description"
        label={t("vouchers.fields.description")}
        error={fieldErrorText(errors.description, t)}
      >
        <Textarea
          id="voucher-description"
          rows={2}
          maxLength={500}
          {...form.register("description")}
        />
      </FormField>
    </FormSheet>
  );
}
