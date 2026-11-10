import {
  useMemo,
  useState,
} from "react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  QueryErrorState,
  formatDay,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  usePostableAccounts,
} from "../accounting/accounting.queries";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  BNK,
  CHQ,
  useBankAccount,
  useDeactivateBankAccount,
  useReconciliationStatus,
} from "./banking-api";

import {
  bankingErrorCode,
  errorData,
  useBankingErrorToast,
} from "./banking-errors";

import {
  bankAccountLabel,
  pendingItemsOf,
  statusFacts,
} from "./banking.logic";

import type {
  BankAccount,
} from "./banking-types";

import {
  Fact,
  TableLink,
  ToneBadge,
} from "./banking-ui";

import {
  BankAccountSheet,
} from "./BankAccountSheet";

/*
 * Turn off: if items still wait (deposits,
 * unmatched lines …) the server says how many
 * (409 BNK_PENDING_ITEMS); the user confirms
 * that number and we try again.
 */
function DeactivateSheet({
  account,
  onClose,
}: {
  account: BankAccount;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const showError = useBankingErrorToast();
  const deactivate = useDeactivateBankAccount();
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<number | null>(null);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("accounts.deactivate")}
      description={t("accounts.deactivateHint")}
      submitLabel={pending === null ? t("accounts.deactivate") : t("accounts.deactivateAnyway")}
      submitVariant="destructive"
      isSubmitting={deactivate.isPending}
      isDirty={Boolean(reason)}
      size="sm"
      onSubmit={async () => {
        try {
          await deactivate.mutateAsync({ id: account.id, body: { ...(reason.trim() ? { reason: reason.trim() } : {}), ...(pending !== null ? { confirm_pending_items: pending } : {}) } });
          toast.success(t("accounts.deactivated"));
          onClose();
        } catch (failure) {
          if (bankingErrorCode(failure) === "BNK_PENDING_ITEMS") setPending(pendingItemsOf(errorData(failure)) ?? 0);
          else showError(failure);
        }
      }}
    >
      {pending !== null && <InfoBanner tone="warning" title={t("accounts.pendingTitle", { count: pending })} description={t("accounts.pendingHint")} />}
      <FormField id="bank-deactivate-reason" label={t("common.reasonOptional")}>
        <Textarea id="bank-deactivate-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function StatusCard({ id }: { id: string }) {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const query = useReconciliationStatus(id);
  const facts = statusFacts(query.data);

  return (
    <Card title={t("accounts.statusTitle")} description={t("accounts.statusHint")}>
      {query.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : facts.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("accounts.statusEmpty")}</p>
      ) : (
        <dl className="grid gap-4 sm:grid-cols-3">
          {facts.map((fact) => (
            <Fact
              key={fact.key}
              label={t(`accounts.statusFields.${fact.key}`)}
              value={fact.kind === "day" ? formatDay(fact.value.slice(0, 10), language) : fact.kind === "money" ? <span className="tabular-nums">{format(fact.value)}</span> : <span className="tabular-nums">{Number(fact.value).toLocaleString(language)}</span>}
            />
          ))}
        </dl>
      )}
    </Card>
  );
}

/*
 * ==========================================
 * BANK ACCOUNT — /banking/accounts/:id (W1 §2)
 * ==========================================
 */
export function BankAccountDetailPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const canConfigure = useCan(BNK.accountConfigure);
  const canDeposits = useCan(BNK.depositView);
  const canImports = useCan(BNK.importView);
  const canReports = useCan(BNK.reportView);
  const canBooks = useCan(CHQ.bookView);
  const query = useBankAccount(id);
  const ledger = usePostableAccounts();
  const [editing, setEditing] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const account = query.data;
  const names = useMemo(() => new Map((ledger.data ?? []).map((row) => [row.id, `${row.code} · ${row.name}`])), [ledger.data]);
  const ledgerName = (value: string | null | undefined) => (value ? (names.get(value) ?? "—") : t("accounts.noAccount"));
  const notFound = query.isError && toApiError(query.error).status === 404;

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/banking/accounts", label: t("accounts.back") }}
        tabsLabel={t("accounts.title")}
        header={{
          title: account ? bankAccountLabel(account) : "",
          subtitle: account ? <bdi>{account.bank_name}</bdi> : undefined,
          status: account ? <ToneBadge tone={account.is_active === false ? "neutral" : "success"}>{t(account.is_active === false ? "common.inactive" : "common.active")}</ToneBadge> : undefined,
          actions:
            account && canConfigure ? (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setEditing(true)}>{t("accounts.edit")}</Button>
                {account.is_active !== false && <Button variant="destructive-outline" onClick={() => setDeactivating(true)}>{t("accounts.deactivate")}</Button>}
              </div>
            ) : undefined,
        }}
        notices={account?.is_active === false ? <InfoBanner tone="warning" title={t("accounts.inactiveTitle")} description={t("accounts.inactiveHint")} /> : undefined}
        tabs={[
          {
            value: "details",
            label: t("accounts.details"),
            content: account && (
              <div className="space-y-4">
                <Card title={t("accounts.details")}>
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Fact label={t("accounts.bankName")} value={<bdi>{account.bank_name}</bdi>} />
                    <Fact label={t("accounts.accountNumber")} value={<bdi dir="ltr">{account.account_number}</bdi>} />
                    <Fact label={t("accounts.currency")} value={<bdi dir="ltr">{account.currency_code}</bdi>} />
                    <Fact label={t("accounts.iban")} value={account.iban ? <bdi dir="ltr">{account.iban}</bdi> : "—"} />
                    <Fact label={t("accounts.swift")} value={account.swift_bic ? <bdi dir="ltr">{account.swift_bic}</bdi> : "—"} />
                    <Fact label={t("accounts.reconciledThrough")} value={account.reconciled_through ? formatDay(account.reconciled_through, language) : t("accounts.never")} />
                    <Fact label={t("accounts.pendingItems")} value={(account.pending_items ?? 0).toLocaleString(language)} />
                  </dl>
                </Card>
                <Card title={t("accounts.ledgerTitle")} description={t("accounts.ledgerHint")}>
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Fact label={t("accounts.glAccount")} value={<bdi>{[account.gl_account_code, account.gl_account_name].filter(Boolean).join(" · ") || ledgerName(account.gl_account_id)}</bdi>} />
                    <Fact label={t("accounts.feeAccount")} value={<bdi>{ledgerName(account.fee_account_id)}</bdi>} />
                    <Fact label={t("accounts.interestAccount")} value={<bdi>{ledgerName(account.interest_account_id)}</bdi>} />
                    <Fact label={t("accounts.payableAccount")} value={<bdi>{ledgerName(account.cheques_payable_account_id)}</bdi>} />
                  </dl>
                  {!account.cheques_payable_account_id && <InfoBanner tone="neutral" title={t("accounts.noPayableTitle")} description={t("accounts.noPayableHint")} />}
                </Card>
                <Card title={t("accounts.linksTitle")}>
                  <div className="flex flex-wrap gap-3 type-body-sm">
                    {canDeposits && <TableLink to={`/banking/deposits?account=${account.id}`}>{t("accounts.linkDeposits")}</TableLink>}
                    {canImports && <TableLink to={`/banking/statements?account=${account.id}`}>{t("accounts.linkStatements")}</TableLink>}
                    {canReports && <TableLink to={`/banking/reconciliation?account=${account.id}`}>{t("accounts.linkReports")}</TableLink>}
                    {canBooks && <TableLink to={`/banking/cheque-books?account=${account.id}`}>{t("accounts.linkBooks")}</TableLink>}
                  </div>
                </Card>
              </div>
            ),
          },
          {
            value: "status",
            label: t("accounts.statusTitle"),
            content: account && <StatusCard id={account.id} />,
          },
        ]}
      />
      {editing && account && <BankAccountSheet account={account} onClose={() => setEditing(false)} />}
      {deactivating && account && <DeactivateSheet account={account} onClose={() => setDeactivating(false)} />}
    </>
  );
}
