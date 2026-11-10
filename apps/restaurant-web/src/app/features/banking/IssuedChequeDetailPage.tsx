import {
  useState,
} from "react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDay,
  todayDay,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Checkbox,
  FormField,
  InfoBanner,
  Input,
  Select,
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
  Section as Card,
} from "../menu/menu-ui";

import {
  useStaff,
} from "../pos/pos-common";

import {
  useVoidPayment,
} from "../purchasing/docs/invoices";

import {
  PUR,
} from "../purchasing/purchasing-permissions";

import {
  CHQ,
  useBankAccountNames,
  useChangeDueDate,
  useIssuedCheque,
  useIssuedChequeAction,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  BOUNCE_REASONS,
  bounceBody,
  bounceProblem,
  issuedStatusKey,
  issuedTone,
  type BounceValues,
  dueChangeProblem,
  historyOf,
  isDay,
  isPostDated,
  issuedActions,
  needsPaymentVoid,
  type IssuedAction,
} from "./banking.logic";

import type {
  IssuedCheque,
  ReopenedInvoice,
} from "./banking-types";

import {
  EntryLink,
  Fact,
  ReasonSheet,
  ToneBadge,
} from "./banking-ui";

const actionKey = (action: IssuedAction) => action.replace("-", "_");

function DueDateSheet({
  cheque,
  onClose,
}: {
  cheque: IssuedCheque;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const showError = useBankingErrorToast();
  const change = useChangeDueDate();
  const [due, setDue] = useState(cheque.due_date);
  const [tried, setTried] = useState(false);
  const problem = dueChangeProblem(cheque, due);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("cheques.actions.due_date")}
      description={t("cheques.dueChangeHint")}
      submitLabel={t("common.save")}
      isSubmitting={change.isPending}
      isDirty={due !== cheque.due_date}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await change.mutateAsync({ id: cheque.id, due });
          toast.success(t("cheques.dueChanged"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="chq-new-due" label={t("cheques.dueDate")} required error={tried && problem ? t(problem) : undefined}>
        <Input id="chq-new-due" type="date" dir="ltr" min={cheque.issue_date} value={due} onChange={(event) => setDue(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function ClearSheet({
  cheque,
  onClose,
}: {
  cheque: IssuedCheque;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const showError = useBankingErrorToast();
  const run = useIssuedChequeAction();
  const [day, setDay] = useState(todayDay);
  const [tried, setTried] = useState(false);
  const postDated = cheque.is_post_dated ?? isPostDated(cheque.issue_date, cheque.due_date);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("cheques.actions.clear")}
      description={t(postDated ? "cheques.clearPostDatedHint" : "cheques.clearHint")}
      submitLabel={t("cheques.actions.clear")}
      isSubmitting={run.isPending}
      isDirty={false}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (!isDay(day)) return;

        try {
          await run.mutateAsync({ id: cheque.id, action: "clear", body: { cleared_on: day } });
          toast.success(t("cheques.done.clear"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="chq-cleared-on" label={t("cheques.clearedOn")} required error={tried && !isDay(day) ? t("errors.date") : undefined}>
        <Input id="chq-cleared-on" type="date" dir="ltr" value={day} onChange={(event) => setDay(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * Z2 §2: the bank returned the cheque. By
 * default the settled invoices open again
 * (reopen_invoices) and the payment entry is
 * reversed; off = keep the debt parked.
 */
function BounceSheet({
  cheque,
  onDone,
  onClose,
}: {
  cheque: IssuedCheque;
  onDone: (invoices: ReopenedInvoice[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const showError = useBankingErrorToast();
  const run = useIssuedChequeAction();
  const [values, setValues] = useState<BounceValues>({ reason_code: "", note: "", reopen_invoices: true });
  const [tried, setTried] = useState(false);
  const problem = bounceProblem(values);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("cheques.actions.bounce")}
      description={t("cheques.bounce.hint")}
      submitLabel={t("cheques.actions.bounce")}
      submitVariant="destructive"
      isSubmitting={run.isPending}
      isDirty={Boolean(values.reason_code || values.note)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          const result = await run.mutateAsync({ id: cheque.id, action: "bounce", body: bounceBody(values) });

          toast.success(t("cheques.bounce.done"));
          onDone(result?.reopened_invoices ?? []);
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="chq-bounce-reason" label={t("cheques.bounce.reason")} required error={tried && problem === "reason" ? t("cheques.bounce.reasonRequired") : undefined}>
        <Select
          aria-label={t("cheques.bounce.reason")}
          dir={i18n.dir()}
          value={values.reason_code}
          placeholder={t("cheques.bounce.chooseReason")}
          onValueChange={(next) => setValues({ ...values, reason_code: next as BounceValues["reason_code"] })}
          options={BOUNCE_REASONS.map((value) => ({ value, label: t(`cheques.bounce.reasons.${value}`) }))}
        />
      </FormField>
      <FormField id="chq-bounce-note" label={t("cheques.bounce.note")} required={values.reason_code === "other"} error={tried && problem === "note" ? t("cheques.bounce.noteRequired") : undefined}>
        <Textarea id="chq-bounce-note" rows={3} maxLength={500} value={values.note} onChange={(event) => setValues({ ...values, note: event.target.value })} />
      </FormField>
      <label className="flex items-start gap-2 type-body-sm text-fg">
        <Checkbox checked={values.reopen_invoices} onCheckedChange={(checked) => setValues({ ...values, reopen_invoices: checked === true })} />
        <span>
          <span className="font-medium">{t("cheques.bounce.reopen")}</span>
          <span className="block type-caption text-fg-secondary">{t(values.reopen_invoices ? "cheques.bounce.reopenHint" : "cheques.bounce.parkHint")}</span>
        </span>
      </label>
    </FormSheet>
  );
}

/*
 * ==========================================
 * ISSUED CHEQUE — /banking/cheques/:id (W1 §9)
 * ==========================================
 *
 * Its two days (issue and due) side by side,
 * the history, and the next step: clear,
 * cancel or stop at the bank. After a cancel
 * the supplier payment must be voided in
 * Purchasing so the invoice is unpaid again.
 */
export function IssuedChequeDetailPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const staff = useStaff();
  const banks = useBankAccountNames();
  const canCreate = useCan(CHQ.create);
  const canClear = useCan(CHQ.clear);
  const canCancel = useCan(CHQ.cancel);
  const canStop = useCan(CHQ.stop);
  const canBounce = useCan(CHQ.bounce);
  const [reopened, setReopened] = useState<ReopenedInvoice[] | null>(null);
  const canVoidPayment = useCan(PUR.paymentVoid);
  const run = useIssuedChequeAction();
  const voidPayment = useVoidPayment();
  const query = useIssuedCheque(id);
  const [action, setAction] = useState<IssuedAction | "void-payment" | null>(null);
  const [bankRef, setBankRef] = useState("");
  const [paymentVoided, setPaymentVoided] = useState(false);
  const cheque = query.data;
  const actions = cheque ? issuedActions(cheque, { create: canCreate, clear: canClear, cancel: canCancel, stop: canStop, bounce: canBounce }) : [];
  const postDated = cheque ? (cheque.is_post_dated ?? isPostDated(cheque.issue_date, cheque.due_date)) : false;
  const history = historyOf(cheque?.history);
  const notFound = query.isError && toApiError(query.error).status === 404;
  const statusLabel = (value: string) => t(`cheques.statuses.${issuedStatusKey(value)}`);
  const invoices = reopened ?? cheque?.reopened_invoices ?? [];

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/banking/cheques", label: t("cheques.back") }}
        tabsLabel={t("cheques.title")}
        header={{
          title: cheque ? t("cheques.titleNo", { no: String(cheque.cheque_no) }) : "",
          subtitle: cheque ? <bdi>{cheque.supplier_name || "—"}</bdi> : undefined,
          status: cheque ? <ToneBadge tone={issuedTone(cheque.status)}>{statusLabel(cheque.status)}</ToneBadge> : undefined,
          actions: actions.length ? (
            <div className="flex flex-wrap gap-2">
              {actions.map((value) => (
                <Button key={value} variant={value === "cancel" || value === "stop-payment" || value === "bounce" ? "destructive-outline" : value === "clear" ? "primary" : "outline"} onClick={() => setAction(value)}>
                  {t(`cheques.actions.${actionKey(value)}`)}
                </Button>
              ))}
            </div>
          ) : undefined,
        }}
        notices={
          cheque?.status === "bounced" ? (
            <InfoBanner
              tone="danger"
              title={t("cheques.bounce.bannerTitle")}
              description={
                <span className="mt-1 block space-y-1">
                  {invoices.length > 0 ? (
                    <>
                      <span className="block">{t("cheques.bounce.reopenedList")}</span>
                      <span className="block">
                        {invoices.map((row) => (
                          <Link key={row.invoice_id} to={`/purchasing/invoices/${row.invoice_id}`} className="me-3 font-medium text-primary underline-offset-4 hover:underline">
                            <bdi dir="ltr">{row.invoice_number ?? t("cheques.invoice")}</bdi> · <span className="tabular-nums">{format(row.amount)}</span>
                          </Link>
                        ))}
                      </span>
                    </>
                  ) : cheque.reopen_mode === "park" ? (
                    <span className="block">{t("cheques.bounce.parked")}</span>
                  ) : null}
                  {cheque.lifecycle_next_step === "replace_cheque" ? <span className="block">{t("cheques.bounce.replaceNext")}</span> : null}
                </span>
              }
            />
          ) : needsPaymentVoid(cheque) && !paymentVoided ? (
            <InfoBanner
              tone="warning"
              title={t("cheques.voidPaymentTitle")}
              description={
                <span className="mt-1 flex flex-wrap items-center gap-3">
                  <span>{t("cheques.voidPaymentHint")}</span>
                  {canVoidPayment ? (
                    <Button size="sm" variant="destructive-outline" onClick={() => setAction("void-payment")}>{t("cheques.voidPayment")}</Button>
                  ) : (
                    <Link to="/purchasing/payments" className="font-medium text-primary underline-offset-4 hover:underline">{t("cheques.openPayments")}</Link>
                  )}
                </span>
              }
            />
          ) : undefined
        }
        tabs={[
          {
            value: "details",
            label: t("cheques.details"),
            content: cheque && (
              <div className="space-y-4">
                <Card title={t("cheques.details")}>
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Fact label={t("common.amount")} value={<span className="font-bold tabular-nums">{format(cheque.amount)}</span>} />
                    <Fact label={t("cheques.issueDate")} value={formatDay(cheque.issue_date, language)} />
                    <Fact label={t("cheques.dueDate")} value={<>{formatDay(cheque.due_date, language)} <span className="type-caption text-fg-secondary">· {t(postDated ? "cheques.postDated" : "cheques.immediate")}</span></>} />
                    <Fact label={t("cheques.supplier")} value={<bdi>{cheque.supplier_name || "—"}</bdi>} />
                    {cheque.bank_account_id && <Fact label={t("common.bankAccount")} value={<bdi>{banks.nameOf(cheque.bank_account_id)}</bdi>} />}
                    {cheque.cleared_on && <Fact label={t("cheques.clearedOn")} value={formatDay(cheque.cleared_on, language)} />}
                    {cheque.stop_payment_reason && <Fact label={t("cheques.stopReason")} value={<bdi>{cheque.stop_payment_reason}</bdi>} />}
                    {cheque.cancel_reason && <Fact label={t("cheques.cancelReason")} value={<bdi>{cheque.cancel_reason}</bdi>} />}
                    {cheque.bank_reference_no && <Fact label={t("cheques.bankRef")} value={<bdi dir="ltr">{cheque.bank_reference_no}</bdi>} />}
                    {cheque.issue_entry_id && <Fact label={t("cheques.issueEntry")} value={<EntryLink id={cheque.issue_entry_id} />} />}
                    {cheque.clear_entry_id && <Fact label={t("cheques.clearEntry")} value={<EntryLink id={cheque.clear_entry_id} />} />}
                  </dl>
                </Card>
                <Card title={t("cheques.history")}>
                  {history.length === 0 ? (
                    <p className="type-body-sm text-fg-secondary">{t("cheques.noHistory")}</p>
                  ) : (
                    <ol className="space-y-3">
                      {history.map((row) => (
                        <li key={row.key} className="rounded-control border border-border p-3">
                          <div className="flex flex-wrap items-center gap-2 type-body-sm text-fg">
                            {row.label && <span className="font-medium">{t(`cheques.events.${row.label}`, { defaultValue: t("cheques.events.other") })}</span>}
                            {row.from && <ToneBadge tone="neutral">{statusLabel(row.from)}</ToneBadge>}
                            {row.from && row.to && <span aria-hidden="true" className="rtl:rotate-180">→</span>}
                            {row.to && <ToneBadge tone={issuedTone(row.to)}>{statusLabel(row.to)}</ToneBadge>}
                          </div>
                          <p className="mt-1 type-caption text-fg-secondary">
                            {row.at ? formatDateTime(row.at, language) : "—"}{row.actor ? <> · <bdi>{staff.nameOf(row.actor)}</bdi></> : null}
                          </p>
                          {row.note && <p className="mt-1 type-body-sm text-fg"><bdi>{row.note}</bdi></p>}
                        </li>
                      ))}
                    </ol>
                  )}
                </Card>
              </div>
            ),
          },
        ]}
      />
      {cheque && action === "due-date" && <DueDateSheet cheque={cheque} onClose={() => setAction(null)} />}
      {cheque && action === "bounce" && <BounceSheet cheque={cheque} onDone={setReopened} onClose={() => setAction(null)} />}
      {cheque && action === "clear" && <ClearSheet cheque={cheque} onClose={() => setAction(null)} />}
      {cheque && action === "cancel" && (
        <ReasonSheet
          title={t("cheques.actions.cancel")}
          description={t(postDated ? "cheques.cancelPostDatedHint" : "cheques.cancelHint")}
          label={t("common.reason")}
          submitLabel={t("cheques.actions.cancel")}
          destructive
          onSubmit={async (reason) => {
            await run.mutateAsync({ id: cheque.id, action: "cancel", body: { reason } });
            toast.success(t("cheques.done.cancel"));
          }}
          onClose={() => setAction(null)}
        />
      )}
      {cheque && action === "stop-payment" && (
        <ReasonSheet
          title={t("cheques.actions.stop_payment")}
          description={t("cheques.stopHint")}
          label={t("common.reason")}
          submitLabel={t("cheques.actions.stop_payment")}
          destructive
          extra={
            <FormField id="chq-bank-ref" label={t("cheques.bankRef")} description={t("cheques.bankRefHint")}>
              <Input id="chq-bank-ref" dir="ltr" maxLength={100} value={bankRef} onChange={(event) => setBankRef(event.target.value)} />
            </FormField>
          }
          onSubmit={async (reason) => {
            await run.mutateAsync({ id: cheque.id, action: "stop-payment", body: { reason, ...(bankRef.trim() ? { bank_reference_no: bankRef.trim() } : {}) } });
            toast.success(t("cheques.done.stop_payment"));
            setBankRef("");
          }}
          onClose={() => setAction(null)}
        />
      )}
      {cheque && action === "void-payment" && (
        <ReasonSheet
          title={t("cheques.voidPayment")}
          description={t("cheques.voidPaymentSheetHint")}
          label={t("common.reason")}
          submitLabel={t("cheques.voidPayment")}
          destructive
          onSubmit={async (reason) => {
            await voidPayment.mutateAsync({ voucherId: cheque.payment_voucher_id, reason });
            setPaymentVoided(true);
            toast.success(t("cheques.paymentVoided"));
          }}
          onClose={() => setAction(null)}
        />
      )}
    </>
  );
}
