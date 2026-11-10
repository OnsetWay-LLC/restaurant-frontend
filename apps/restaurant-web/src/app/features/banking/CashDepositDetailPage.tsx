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
  formatDay,
} from "@onsetway/app-kit";

import {
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  InfoBanner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  ACC,
} from "../accounting/accounting-permissions";

import {
  usePostableAccounts,
} from "../accounting/accounting.queries";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  useCashSessions,
  useStaff,
  useTerminalNames,
} from "../pos/pos-common";

import {
  BNK,
  useBankAccountNames,
  useDeposit,
  useDepositAction,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  DEPOSIT_TONE,
  depositActions,
  depositAmount,
  depositState,
  type DepositAction,
} from "./banking.logic";

import {
  EntryLink,
  Fact,
  ReasonSheet,
  ToneBadge,
} from "./banking-ui";

const actionKey = (action: DepositAction) => action.replace("-", "_");

/*
 * ==========================================
 * CASH DEPOSIT — /banking/deposits/:id (W1 §3)
 * ==========================================
 *
 * draft → approve → posted (an entry: bank /
 * cash). Void: a draft at once; a posted one is
 * a request another person approves (a reverse
 * entry) or withdraws.
 */
export function CashDepositDetailPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const { profile } = useAccessProfile();
  const showError = useBankingErrorToast();
  const staff = useStaff();
  const terminalOf = useTerminalNames();
  const banks = useBankAccountNames();
  const ledger = usePostableAccounts();
  const sessions = useCashSessions({});
  const canApprove = useCan(BNK.depositApprove);
  const canVoid = useCan(BNK.depositVoid);
  const canVoidApprove = useCan(BNK.depositVoidApprove);
  const canVoidEntry = useCan(ACC.entryVoid);
  const run = useDepositAction();
  const query = useDeposit(id);
  const [action, setAction] = useState<DepositAction | null>(null);
  const deposit = query.data;
  const me = profile?.user.id ?? null;
  const state = deposit ? depositState(deposit) : null;
  const actions = deposit ? depositActions(deposit, me, { approve: canApprove, void: canVoid, voidApprove: canVoidApprove }) : [];
  const accountName = useMemo(() => new Map((ledger.data ?? []).map((row) => [row.id, `${row.code} · ${row.name}`])), [ledger.data]);
  const sessionOf = useMemo(() => new Map((sessions.data ?? []).map((row) => [row.id, row])), [sessions.data]);
  const notFound = query.isError && toApiError(query.error).status === 404;
  const mineRequest = Boolean(deposit?.void_requested_by && deposit.void_requested_by === me);

  const sourceLabel = (row: { cash_session_id?: string | null; source_account_id?: string | null }) => {
    if (row.cash_session_id) {
      const session = sessionOf.get(row.cash_session_id);

      return session ? t("deposits.sessionLabel", { cashier: staff.nameOf(session.cashier_user_id), terminal: terminalOf(session.terminal_id) }) : t("deposits.sources.cash_session");
    }

    return row.source_account_id ? (accountName.get(row.source_account_id) ?? t("deposits.sources.treasury")) : "—";
  };

  const runAction = async (value: DepositAction, reason?: string) => {
    await run.mutateAsync({ id: deposit?.id ?? "", action: value, reason });
    toast.success(t(`deposits.done.${actionKey(value)}`));
  };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/banking/deposits", label: t("deposits.back") }}
        tabsLabel={t("deposits.title")}
        header={{
          title: deposit ? t("deposits.titleNo", { no: deposit.receipt_no }) : "",
          subtitle: deposit ? <bdi>{deposit.bank_account_name || banks.nameOf(deposit.bank_account_id)}</bdi> : undefined,
          status: state ? <ToneBadge tone={DEPOSIT_TONE[state]}>{t(`deposits.states.${state}`)}</ToneBadge> : undefined,
          actions: actions.length ? (
            <div className="flex flex-wrap gap-2">
              {actions.map((value) => (
                <Button key={value} variant={value === "void" || value === "void-approve" ? "destructive-outline" : value === "approve" ? "primary" : "outline"} onClick={() => setAction(value)}>
                  {t(`deposits.actions.${actionKey(value)}`)}
                </Button>
              ))}
            </div>
          ) : undefined,
        }}
        notices={
          state === "void_requested" ? (
            <InfoBanner
              tone="warning"
              title={t("deposits.voidRequestedTitle")}
              description={[
                t("deposits.voidRequestedBy", { name: staff.nameOf(deposit?.void_requested_by) }),
                deposit?.void_reason ? t("deposits.voidReason", { reason: deposit.void_reason }) : null,
                mineRequest ? t("deposits.voidSelfHint") : null,
                canVoidApprove && !mineRequest && !canVoidEntry ? t("deposits.voidEntryHint") : null,
              ].filter(Boolean).join(" ")}
            />
          ) : undefined
        }
        tabs={[
          {
            value: "details",
            label: t("deposits.details"),
            content: deposit && (
              <div className="space-y-4">
                <Card title={t("deposits.details")}>
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Fact label={t("common.amount")} value={<span className="font-bold tabular-nums">{format(depositAmount(deposit))}</span>} />
                    <Fact label={t("deposits.date")} value={formatDay(deposit.deposit_date, language)} />
                    <Fact label={t("deposits.source")} value={t(`deposits.sources.${deposit.source_type}`, { defaultValue: "—" })} />
                    <Fact label={t("deposits.receipt")} value={<bdi dir="ltr">{deposit.receipt_no}</bdi>} />
                    {deposit.created_by && <Fact label={t("common.createdBy")} value={<bdi>{staff.nameOf(deposit.created_by)}</bdi>} />}
                    {deposit.approved_by && <Fact label={t("common.approvedBy")} value={<bdi>{staff.nameOf(deposit.approved_by)}</bdi>} />}
                    <Fact label={t("deposits.entry")} value={<EntryLink id={deposit.journal_entry_id} />} />
                    {deposit.void_entry_id && <Fact label={t("deposits.voidEntry")} value={<EntryLink id={deposit.void_entry_id} />} />}
                  </dl>
                </Card>
                <Card title={t("deposits.sourcesTitle")}>
                  {(deposit.sources ?? []).length === 0 ? (
                    <p className="type-body-sm text-fg-secondary">{t("deposits.noSources")}</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("deposits.source")}</TableHead>
                            <TableHead>{t("common.amount")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(deposit.sources ?? []).map((row, index) => (
                            <TableRow key={row.id ?? `${row.cash_session_id ?? row.source_account_id}-${index}`}>
                              <TableCell><bdi>{sourceLabel(row)}</bdi></TableCell>
                              <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </Card>
              </div>
            ),
          },
        ]}
      />
      {deposit && action === "approve" && (
        <ConfirmDialog
          open
          onOpenChange={() => setAction(null)}
          title={t("deposits.actions.approve")}
          description={t("deposits.approveHint", { amount: format(depositAmount(deposit)) })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("deposits.actions.approve")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={() => runAction("approve")}
          onConfirmError={showError}
        />
      )}
      {deposit && action === "void-approve" && (
        <ConfirmDialog
          open
          onOpenChange={() => setAction(null)}
          title={t("deposits.actions.void_approve")}
          description={t("deposits.voidApproveHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("deposits.actions.void_approve")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={() => runAction("void-approve")}
          onConfirmError={showError}
        />
      )}
      {deposit && action === "void-reject" && (
        <ConfirmDialog
          open
          onOpenChange={() => setAction(null)}
          title={t("deposits.actions.void_reject")}
          description={t("deposits.voidRejectHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("deposits.actions.void_reject")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={() => runAction("void-reject")}
          onConfirmError={showError}
        />
      )}
      {deposit && action === "void" && (
        <ReasonSheet
          title={t("deposits.actions.void")}
          description={t(deposit.status === "draft" ? "deposits.voidDraftHint" : "deposits.voidPostedHint")}
          label={t("common.reason")}
          submitLabel={t(deposit.status === "draft" ? "deposits.actions.void" : "deposits.requestVoid")}
          destructive
          onSubmit={(reason) => runAction("void", reason)}
          onClose={() => setAction(null)}
        />
      )}
    </>
  );
}
