import {
  useState,
} from "react";

import {
  ExternalLink,
  RefreshCw,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDay,
  useErrorToast,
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
  FormField,
  InfoBanner,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  createIdempotencyKey,
  shouldKeepIdempotencyKey,
} from "../../lib/idempotency";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useStaff,
} from "../pos/pos-common";

import {
  PAY,
  useBranchName,
  useCancelIntent,
  useCaptureIntent,
  useConfigNames,
  useIntent,
  useRefreshIntent,
  useRefundIntent,
} from "./payments-api";

import {
  INTENT_TONE,
  REFUND_REASONS,
  amountProblem,
  capturable,
  cardLabel,
  cleanAmount,
  disputeTone,
  formatAmount,
  intentActions,
  isPaid,
  refundBody,
  refundable,
} from "./payments.logic";

import type {
  PaymentIntent,
} from "./payments-types";

import {
  Card,
  Fact,
  TextSheet,
  ToneBadge,
} from "./payments-ui";

function AmountSheet({
  intent,
  mode,
  onClose,
}: {
  intent: PaymentIntent;
  mode: "capture" | "refund";
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const capture = useCaptureIntent();
  const refund = useRefundIntent();
  const max = mode === "capture" ? capturable(intent) : refundable(intent);
  const [amount, setAmount] = useState(String(Number(max)));
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  /*
   * One refund = one key; kept while retrying
   * the same refund after a network failure.
   */
  const [pending, setPending] = useState<{ key: string; body: string } | null>(null);
  const problem = amountProblem(amount, { max, currency: intent.currency });
  const busy = capture.isPending || refund.isPending;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(mode === "capture" ? "intents.capture" : "intents.refund")}
      description={t(mode === "capture" ? "intents.captureHint" : "intents.refundHint", { max: formatAmount(max, intent.currency, language) })}
      submitLabel={t(mode === "capture" ? "intents.capture" : "intents.refund")}
      submitVariant={mode === "refund" ? "destructive" : "primary"}
      isSubmitting={busy}
      isDirty={Boolean(reason || note) || cleanAmount(amount) !== String(Number(max))}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          if (mode === "capture") {
            const value = cleanAmount(amount);

            await capture.mutateAsync({ id: intent.id, amount: Number(value) === Number(max) ? undefined : value });
            toast.success(t("intents.capturedToast"));
          } else {
            const shape = JSON.stringify({ amount: cleanAmount(amount), reason, note: note.trim() });
            const key = pending && pending.body === shape ? pending.key : createIdempotencyKey();

            setPending({ key, body: shape });

            const result = await refund.mutateAsync({ id: intent.id, body: refundBody({ amount, reason, note }, key, max) });

            setPending(null);
            toast.success(t(result?.idempotent_replay ? "intents.refundReplay" : "intents.refundedToast"));
          }

          onClose();
        } catch (failure) {
          if (!shouldKeepIdempotencyKey(failure)) setPending(null);
          showError(failure);
        }
      }}
    >
      <FormField id="pay-amount" label={t("common.amount")} description={t("intents.maxHint", { max: formatAmount(max, intent.currency, language) })} required error={tried && problem ? t(problem, { max: formatAmount(max, intent.currency, language) }) : undefined}>
        <Input id="pay-amount" inputMode="decimal" dir="ltr" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </FormField>
      {mode === "refund" && (
        <>
          <FormField id="pay-reason" label={t("common.reason")}>
            <Select
              aria-label={t("common.reason")}
              dir={i18n.dir()}
              value={reason || "none"}
              onValueChange={(value) => setReason(value === "none" ? "" : value)}
              options={[{ value: "none", label: t("intents.noReason") }, ...REFUND_REASONS.map((value) => ({ value, label: t(`intents.refundReasons.${value}`) }))]}
            />
          </FormField>
          <FormField id="pay-note" label={t("common.note")}>
            <Textarea id="pay-note" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          </FormField>
          {pending && <InfoBanner tone="info" title={t("intents.retrySafe")} />}
        </>
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * CARD PAYMENT — /payments/intents/:id (N1_PAY §2–3)
 * ==========================================
 *
 * Amounts, card, timeline, refunds and
 * disputes. Capture (pre-authorised), cancel,
 * refund.
 */
export function PaymentDetailPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const showError = useErrorToast();
  const staff = useStaff();
  const branchName = useBranchName();
  const configs = useConfigNames();
  const canManage = useCan(PAY.intentManage);
  const canRefund = useCan(PAY.refundCreate);
  const canRefresh = useCan(PAY.intentCreate);
  const query = useIntent(id);
  const cancel = useCancelIntent();
  const refresh = useRefreshIntent();
  const [sheet, setSheet] = useState<"capture" | "refund" | "cancel" | null>(null);
  const intent = query.data;
  const actions = intent ? intentActions(intent, { manage: canManage, refund: canRefund }) : [];
  const notFound = query.isError && toApiError(query.error).status === 404;
  const money = (value: string | null | undefined) => (intent ? <bdi className="tabular-nums">{formatAmount(value, intent.currency, language)}</bdi> : "—");
  const when = (value: string | null | undefined) => (value ? formatDateTime(value, language) : "—");
  const refunds = intent?.refunds ?? [];
  const disputes = intent?.disputes ?? [];

  const runRefresh = async () => {
    if (!intent) return;

    try {
      await refresh.mutateAsync(intent.id);
      toast.success(t("intents.refreshed"));
    } catch (failure) {
      showError(failure);
    }
  };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/payments/intents", label: t("intents.back") }}
        tabsLabel={t("intents.title")}
        header={{
          title: intent ? <bdi>{formatAmount(intent.amount, intent.currency, language)}</bdi> : "",
          subtitle: intent ? (
            <span>
              <bdi dir="ltr">{cardLabel(intent.card_brand, intent.card_last4) ?? t("intents.noCard")}</bdi> · {formatDateTime(intent.created_at, language)}
            </span>
          ) : undefined,
          status: intent ? <ToneBadge tone={INTENT_TONE[intent.status]}>{t(`intents.statuses.${intent.status}`, { defaultValue: "—" })}</ToneBadge> : undefined,
          actions: intent ? (
            <div className="flex flex-wrap gap-2">
              {canRefresh && !isPaid(intent.status) && intent.status !== "canceled" && (
                <Button variant="outline" disabled={refresh.isPending} onClick={() => void runRefresh()}>
                  <RefreshCw aria-hidden="true" className="size-4" />
                  {t("intents.refresh")}
                </Button>
              )}
              {actions.includes("capture") && <Button onClick={() => setSheet("capture")}>{t("intents.capture")}</Button>}
              {actions.includes("refund") && <Button variant="destructive-outline" onClick={() => setSheet("refund")}>{t("intents.refund")}</Button>}
              {actions.includes("cancel") && <Button variant="destructive-outline" onClick={() => setSheet("cancel")}>{t("intents.cancel")}</Button>}
            </div>
          ) : undefined,
        }}
        notices={
          intent ? (
            <>
              {isPaid(intent.status) ? null : intent.status === "authorized" ? (
                <InfoBanner tone="info" title={t("intents.authorizedTitle")} description={t("intents.authorizedHint")} />
              ) : intent.status !== "canceled" && intent.status !== "failed" ? (
                <InfoBanner tone="warning" title={t("intents.notPaidTitle")} description={t("intents.notPaidHint")} />
              ) : null}
              {intent.last_error_message && <InfoBanner tone="danger" title={t("intents.lastError")} description={<bdi>{intent.last_error_message}</bdi>} />}
            </>
          ) : undefined
        }
        tabs={[
          {
            value: "summary",
            label: t("intents.summary"),
            content: intent && (
              <div className="space-y-4">
                <Card title={t("intents.amounts")}>
                  <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Fact label={t("common.amount")} value={money(intent.amount)} />
                    <Fact label={t("intents.captured")} value={money(intent.amount_captured)} />
                    <Fact label={t("intents.refunded")} value={money(intent.amount_refunded)} />
                    <Fact label={t("intents.fee")} value={intent.fee_amount ? <span>{money(intent.fee_amount)} {intent.fee_estimated ? <span className="type-caption text-fg-secondary">({t("intents.estimated")})</span> : null}</span> : "—"} />
                    <Fact label={t("intents.captureMethod")} value={t(`providers.capture.${intent.capture_method}`, { defaultValue: "—" })} />
                    <Fact label={t("intents.authCode")} value={intent.auth_code ? <bdi dir="ltr" className="font-mono">{intent.auth_code}</bdi> : "—"} />
                  </dl>
                </Card>
                <Card title={t("intents.details")}>
                  <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Fact label={t("intents.source")} value={t(`intents.sources.${intent.source_type}`, { defaultValue: "—" })} />
                    <Fact label={t("common.branch")} value={<bdi>{branchName(intent.branch_id, t("common.allBranches"))}</bdi>} />
                    <Fact label={t("common.provider")} value={<bdi>{configs.nameOf(intent.config_id)}</bdi>} />
                    <Fact label={t("intents.card")} value={<bdi dir="ltr">{cardLabel(intent.card_brand, intent.card_last4) ?? "—"}</bdi>} />
                    <Fact label={t("intents.createdBy")} value={intent.created_by ? <bdi>{staff.nameOf(intent.created_by)}</bdi> : "—"} />
                    <Fact label={t("intents.descriptionLabel")} value={intent.description ? <bdi>{intent.description}</bdi> : "—"} />
                    <Fact label={t("intents.createdAt")} value={when(intent.created_at)} />
                    <Fact label={t("intents.authorizedAt")} value={when(intent.authorized_at)} />
                    <Fact label={t("intents.capturedAt")} value={when(intent.captured_at)} />
                    {intent.canceled_at && <Fact label={t("intents.canceledAt")} value={when(intent.canceled_at)} />}
                  </dl>
                  {intent.receipt_url && /^https:\/\//.test(intent.receipt_url) && (
                    <a href={intent.receipt_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 type-body-sm font-medium text-primary underline-offset-4 hover:underline">
                      <ExternalLink aria-hidden="true" className="size-4" />
                      {t("intents.receipt")}
                    </a>
                  )}
                </Card>
              </div>
            ),
          },
          {
            value: "refunds",
            label: t("intents.refunds"),
            count: refunds.length,
            content: (
              <Card title={t("intents.refunds")}>
                {refunds.length === 0 ? (
                  <p className="type-body-sm text-fg-secondary">{t("intents.noRefunds")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("common.date")}</TableHead>
                          <TableHead>{t("common.amount")}</TableHead>
                          <TableHead>{t("common.reason")}</TableHead>
                          <TableHead>{t("common.note")}</TableHead>
                          <TableHead>{t("common.status")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {refunds.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell>{when(row.created_at)}</TableCell>
                            <TableCell className="tabular-nums"><bdi>{formatAmount(row.amount, row.currency ?? intent?.currency, language)}</bdi></TableCell>
                            <TableCell>{row.reason ? t(`intents.refundReasons.${row.reason}`, { defaultValue: t("intents.otherReason") }) : "—"}</TableCell>
                            <TableCell>{row.note ? <bdi>{row.note}</bdi> : "—"}</TableCell>
                            <TableCell>{row.status ? <ToneBadge tone={row.status === "succeeded" ? "success" : row.status === "failed" ? "danger" : "warning"}>{t(`intents.refundStatuses.${row.status}`, { defaultValue: t("intents.refundStatuses.other") })}</ToneBadge> : "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </Card>
            ),
          },
          {
            value: "disputes",
            label: t("intents.disputes"),
            count: disputes.length,
            hidden: disputes.length === 0,
            content: (
              <Card title={t("intents.disputes")}>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("common.amount")}</TableHead>
                        <TableHead>{t("common.reason")}</TableHead>
                        <TableHead>{t("disputes.dueBy")}</TableHead>
                        <TableHead>{t("common.note")}</TableHead>
                        <TableHead>{t("common.status")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {disputes.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="tabular-nums"><bdi>{formatAmount(row.amount, row.currency ?? intent?.currency, language)}</bdi></TableCell>
                          <TableCell>{row.reason ? t(`disputes.reasons.${row.reason}`, { defaultValue: t("disputes.reasons.other") }) : "—"}</TableCell>
                          <TableCell>{row.evidence_due_by ? formatDay(row.evidence_due_by.slice(0, 10), language) : "—"}</TableCell>
                          <TableCell>{row.note ? <bdi>{row.note}</bdi> : "—"}</TableCell>
                          <TableCell><ToneBadge tone={disputeTone(row.status)}>{t(`disputes.statuses.${row.status ?? "other"}`, { defaultValue: t("disputes.statuses.other") })}</ToneBadge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            ),
          },
        ]}
      />
      {intent && (sheet === "capture" || sheet === "refund") && <AmountSheet intent={intent} mode={sheet} onClose={() => setSheet(null)} />}
      {intent && sheet === "cancel" && (
        <TextSheet
          title={t("intents.cancel")}
          description={t("intents.cancelHint")}
          label={t("common.reason")}
          submitLabel={t("intents.cancel")}
          required={false}
          min={3}
          max={250}
          destructive
          onSubmit={async (reason) => {
            await cancel.mutateAsync({ id: intent.id, reason: reason || undefined });
            toast.success(t("intents.canceledToast"));
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  );
}
