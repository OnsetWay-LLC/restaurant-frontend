import {
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  usePostableAccounts,
} from "../accounting/accounting.queries";

import {
  AccountPicker,
} from "../accounting/components/accounting-ui";

import {
  useSaveBankAccount,
} from "./banking-api";

import {
  bankingErrorCode,
  useBankingErrorToast,
} from "./banking-errors";

import {
  bankAccountBody,
  bankAccountProblems,
  bankAccountValues,
  type BankAccountField,
  type BankAccountValues,
} from "./banking.logic";

import type {
  BankAccount,
} from "./banking-types";

/*
 * ==========================================
 * BANK ACCOUNT — ADD / EDIT (W1 §2)
 * ==========================================
 *
 * The ledger account (a postable asset) and
 * the currency are fixed once saved. Fees,
 * interest and post-dated cheques may point to
 * their own accounts.
 */
export function BankAccountSheet({
  account,
  onClose,
}: {
  account: BankAccount | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const navigate = useNavigate();
  const { currency } = useMoney();
  const showError = useBankingErrorToast();
  const save = useSaveBankAccount();
  const accounts = usePostableAccounts();
  const [values, setValues] = useState<BankAccountValues>(() => bankAccountValues(account, currency ?? ""));
  const [tried, setTried] = useState(false);
  const [serverIban, setServerIban] = useState(false);
  const isNew = !account;
  const problems = bankAccountProblems(values, isNew);
  const set = (patch: Partial<BankAccountValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: BankAccountField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const all = accounts.data ?? [];
  const ofType = (type: string) => all.filter((row) => row.type === type);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(isNew ? "accounts.add" : "accounts.edit")}
      description={t(isNew ? "accounts.addHint" : "accounts.editHint")}
      submitLabel={t(isNew ? "accounts.create" : "common.save")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(bankAccountValues(account, currency ?? ""))}
      size="md"
      onSubmit={async () => {
        setTried(true);
        setServerIban(false);

        if (Object.keys(problems).length) return;

        const body = bankAccountBody(values, account);

        if (!isNew && !Object.keys(body).length) {
          onClose();

          return;
        }

        try {
          const saved = await save.mutateAsync({ id: account?.id, body });

          toast.success(t(isNew ? "accounts.created" : "accounts.saved"));
          onClose();
          if (isNew && saved?.id) navigate(`/banking/accounts/${saved.id}`);
        } catch (failure) {
          if (bankingErrorCode(failure) === "BNK_IBAN_INVALID") setServerIban(true);
          showError(failure);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="bank-name" label={t("accounts.bankName")} required error={error("bank_name")}>
          <Input id="bank-name" maxLength={150} value={values.bank_name} onChange={(event) => set({ bank_name: event.target.value })} />
        </FormField>
        <FormField id="bank-account-name" label={t("accounts.accountName")} description={t("accounts.accountNameHint")} error={error("account_name")}>
          <Input id="bank-account-name" maxLength={150} value={values.account_name} onChange={(event) => set({ account_name: event.target.value })} />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="bank-number" label={t("accounts.accountNumber")} required error={error("account_number")}>
          <Input id="bank-number" dir="ltr" maxLength={50} autoComplete="off" value={values.account_number} onChange={(event) => set({ account_number: event.target.value })} />
        </FormField>
        <FormField id="bank-currency" label={t("accounts.currency")} description={isNew ? t("accounts.currencyHint") : t("accounts.fixedHint")} required={isNew} error={error("currency_code")}>
          <Input id="bank-currency" dir="ltr" maxLength={3} disabled={!isNew} value={values.currency_code} onChange={(event) => set({ currency_code: event.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} />
        </FormField>
      </div>
      <FormField id="bank-gl" label={t("accounts.glAccount")} description={isNew ? t("accounts.glAccountHint") : t("accounts.fixedHint")} required={isNew} error={error("gl_account_id")}>
        <AccountPicker id="bank-gl" accounts={ofType("asset")} value={values.gl_account_id} onChange={(id) => set({ gl_account_id: id })} isInvalid={Boolean(error("gl_account_id"))} disabled={!isNew} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="bank-iban" label={t("accounts.iban")} error={error("iban") ?? (serverIban ? t("errors.iban") : undefined)}>
          <Input id="bank-iban" dir="ltr" maxLength={42} autoComplete="off" value={values.iban} onChange={(event) => set({ iban: event.target.value.toUpperCase() })} />
        </FormField>
        <FormField id="bank-swift" label={t("accounts.swift")} error={error("swift_bic")}>
          <Input id="bank-swift" dir="ltr" maxLength={11} autoComplete="off" value={values.swift_bic} onChange={(event) => set({ swift_bic: event.target.value.toUpperCase().replace(/\s/g, "") })} />
        </FormField>
      </div>
      <InfoBanner tone="neutral" title={t("accounts.defaultsTitle")} description={t("accounts.defaultsHint")} />
      <FormField id="bank-fee" label={t("accounts.feeAccount")} description={t("accounts.feeAccountHint")}>
        <AccountPicker id="bank-fee" accounts={ofType("expense")} value={values.fee_account_id} onChange={(id) => set({ fee_account_id: id })} allowEmptyLabel={t("accounts.noAccount")} />
      </FormField>
      <FormField id="bank-interest" label={t("accounts.interestAccount")} description={t("accounts.interestAccountHint")}>
        <AccountPicker id="bank-interest" accounts={ofType("revenue")} value={values.interest_account_id} onChange={(id) => set({ interest_account_id: id })} allowEmptyLabel={t("accounts.noAccount")} />
      </FormField>
      <FormField id="bank-payable" label={t("accounts.payableAccount")} description={t("accounts.payableAccountHint")}>
        <AccountPicker id="bank-payable" accounts={ofType("liability")} value={values.cheques_payable_account_id} onChange={(id) => set({ cheques_payable_account_id: id })} allowEmptyLabel={t("accounts.noAccount")} />
      </FormField>
    </FormSheet>
  );
}
