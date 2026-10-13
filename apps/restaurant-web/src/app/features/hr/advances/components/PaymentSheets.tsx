import {
  BookOpenText,
  Info,
} from "lucide-react";

import {
  Controller,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  toast,
} from "@onsetway/ui";

import {
  disburseSchema,
  formatAdvanceAmount,
  repaymentSchema,
  toDisburseRequest,
  toRepaymentRequest,
  useDisburseAdvance,
  useRecordRepayment,
  type Advance,
  type DisburseFormValues,
  type RepaymentFormValues,
} from "@onsetway/self-service";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../../lib/idempotency";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  ACC,
} from "../../../accounting/accounting-permissions";

import {
  usePostableAccounts,
} from "../../../accounting/accounting.queries";

import {
  AccountPicker,
} from "../../../accounting/components/accounting-ui";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  useHeadOfficeCan,
} from "../../../../lib/use-head-office-can";

/*
 * The till or bank the money goes out of /
 * comes into: active asset accounts that take
 * entries (GET /accounting/accounts). The
 * advances account itself is refused by the
 * server (INVALID_PAYMENT_ACCOUNT).
 */
function useCashAccounts() {
  const canView =
    useHeadOfficeCan(ACC.chartView);

  const query =
    usePostableAccounts(canView);

  return {
    canView,
    accounts: (query.data ?? []).filter((account) => account.type === "asset"),
    loading: canView && query.isPending,
  };
}

function AccountField({
  id,
  label,
  hint,
  value,
  onChange,
  onBlur,
  error,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  error?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const cash =
    useCashAccounts();

  return (
    <FormField
      id={id}
      label={label}
      description={hint}
      required
      error={error}
    >
      {cash.canView && !cash.loading && cash.accounts.length === 0 ? (
        <InfoBanner
          tone="warning"
          icon={<Info />}
          title={t("pay.noCashAccounts")}
          description={t("pay.noCashAccountsHint")}
        />
      ) : cash.canView ? (
        <AccountPicker
          id={id}
          accounts={cash.accounts}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          isInvalid={Boolean(error)}
          placeholder={t(cash.loading ? "pay.loadingAccounts" : "pay.chooseAccount")}
        />
      ) : (
        <InfoBanner
          tone="warning"
          icon={<Info />}
          title={t("pay.noChartAccess")}
        />
      )}
    </FormField>
  );
}

/*
 * ==========================================
 * PAY OUT AN APPROVED ADVANCE
 * ==========================================
 *
 * POST …/:id/actions/disburse
 * (hr.advance.disburse): which till or bank
 * account the money left from, and a
 * reference. Makes the journal entry
 * (debit employee advances 1105, credit the
 * chosen account).
 */
export function DisburseSheet({
  advance,
  onOpenChange,
}: {
  advance: Advance;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const disburse =
    useDisburseAdvance();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<DisburseFormValues>({
      schema: disburseSchema,
      defaultValues: {
        accountId: "",
        reference: "",
      },
      fieldCodes: {
        INVALID_PAYMENT_ACCOUNT: "accountId",
        ACCOUNT_NOT_FOUND: "accountId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("pay.disburseTitle", { number: advance.number })}
      description={t("pay.disburseDescription", {
        name: advance.employeeName,
        amount: formatAdvanceAmount(advance.amount, locale),
      })}
      submitLabel={t("pay.disburseSubmit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        await disburse.mutateAsync({ id: advance.id, body: toDisburseRequest(v) });
        toast.success(t("pay.disbursed", { number: advance.number }));
        onOpenChange(false);
      })}
      size="sm"
    >
      <Controller
        control={form.control}
        name="accountId"
        render={({ field }) => (
          <AccountField
            id="advance-disburse-account"
            label={t("pay.fromAccount")}
            hint={t("pay.fromAccountHint")}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={fieldErrorText(errors.accountId, t)}
          />
        )}
      />
      <FormField
        id="advance-disburse-reference"
        label={t("pay.reference")}
        error={fieldErrorText(errors.reference, t)}
      >
        <Input
          id="advance-disburse-reference"
          maxLength={100}
          placeholder={t("pay.referencePlaceholder")}
          {...form.register("reference")}
        />
      </FormField>
      <InfoBanner
        tone="neutral"
        icon={<BookOpenText />}
        title={t("pay.entryNote")}
        description={t("pay.entryNoteHint")}
      />
    </FormSheet>
  );
}

/*
 * ==========================================
 * RECORD A CASH REPAYMENT
 * ==========================================
 *
 * POST …/:id/repayments
 * (hr.advance.repayment.record): the amount
 * (never above what's left), the till/bank it
 * came into, a reference. It pays the oldest
 * open installments first; at zero the advance
 * is settled.
 *
 * Idempotency-Key: one per repayment — a
 * double click or a retry after a lost reply
 * is recorded once.
 */
export function RepaymentSheet({
  advance,
  onOpenChange,
}: {
  advance: Advance;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const repay =
    useRecordRepayment();

  const {
    key,
    renew,
  } =
    useIdempotencyKey();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<RepaymentFormValues>({
      schema: repaymentSchema(advance.remaining),
      defaultValues: {
        amount: "",
        accountId: "",
        reference: "",
      },
      fieldCodes: {
        AMOUNT_EXCEEDS_BALANCE: "amount",
        INVALID_PAYMENT_ACCOUNT: "accountId",
        ACCOUNT_NOT_FOUND: "accountId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("pay.repayTitle", { number: advance.number })}
      description={t("pay.repayDescription", {
        name: advance.employeeName,
        left: formatAdvanceAmount(advance.remaining, locale),
      })}
      submitLabel={t("pay.repaySubmit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        try {
          const updated =
            await repay.mutateAsync({ id: advance.id, body: toRepaymentRequest(v), idempotencyKey: key });

          toast.success(
            updated.status === "settled"
              ? t("pay.settled", { number: advance.number })
              : t("pay.repaid", { left: formatAdvanceAmount(updated.remaining, locale) }),
          );
          onOpenChange(false);
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) renew();

          throw error;
        }
      })}
      size="sm"
    >
      <FormField
        id="advance-repay-amount"
        label={t("pay.amount")}
        description={t("pay.amountHint", { left: formatAdvanceAmount(advance.remaining, locale) })}
        required
        error={fieldErrorText(errors.amount, t)}
      >
        <div className="flex items-center gap-2">
          <Input
            id="advance-repay-amount"
            inputMode="decimal"
            dir="ltr"
            isInvalid={Boolean(errors.amount)}
            {...form.register("amount")}
          />
          <button
            type="button"
            onClick={() => form.setValue("amount", String(advance.remaining), { shouldDirty: true, shouldValidate: true })}
            className="shrink-0 rounded-full border border-border px-3 py-1.5 type-caption font-semibold text-brand-primary hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {t("pay.all")}
          </button>
        </div>
      </FormField>
      <Controller
        control={form.control}
        name="accountId"
        render={({ field }) => (
          <AccountField
            id="advance-repay-account"
            label={t("pay.intoAccount")}
            hint={t("pay.intoAccountHint")}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={fieldErrorText(errors.accountId, t)}
          />
        )}
      />
      <FormField
        id="advance-repay-reference"
        label={t("pay.reference")}
        error={fieldErrorText(errors.reference, t)}
      >
        <Input
          id="advance-repay-reference"
          maxLength={100}
          placeholder={t("pay.referencePlaceholder")}
          {...form.register("reference")}
        />
      </FormField>
      <p className="flex items-start gap-1.5 type-caption text-fg-muted">
        <Info
          aria-hidden="true"
          className="mt-0.5 size-3.5 shrink-0"
        />
        {t("pay.oldestFirst")}
      </p>
    </FormSheet>
  );
}
