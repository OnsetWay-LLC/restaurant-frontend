import {
  useState,
  type ReactNode,
} from "react";

import {
  Archive,
  Copy,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  QrCode,
} from "@onsetway/menu-renderer";

import {
  Button,
  Collapsible,
  FormField,
  IconButton,
  InfoBanner,
  SectionCard,
  StatusBadge,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  currencyDecimals,
  formatMoney,
} from "../../../lib/money";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  useCountryName,
} from "../components/use-country-name";

import {
  CANCEL_REASON_MAX,
  EIN_DOC,
  cancelReasonProblem,
  deadlineState,
  documentActions,
  errorKey,
  payloadText,
  qrState,
  retryLabelKey,
  sourcePath,
  validationKey,
  validationRows,
  type EinAction,
  type EinAttempt,
  type EinDocumentDetail,
} from "./ein-documents";

import {
  useArchiveDocument,
  useDocumentAction,
  useEinAttempts,
  useEinDocument,
} from "./ein.api";

import {
  EIN,
  rejectionText,
} from "./einvoicing-logic";

import {
  EinStatusBadge,
} from "./EinDocumentsPage";

/*
 * ==========================================
 * E-INVOICE — /tax/einvoicing/documents/:documentId
 * ==========================================
 *
 * EIN §4.2–§4.5: what was sent, what the
 * authority answered, every try, the QR text
 * and the buttons the status allows. The raw
 * payloads are for support (settings viewers
 * only), never for the cashier.
 */
function Fact({ label, value, dir }: { label: string; value: ReactNode; dir?: "ltr" }) {
  return (
    <div className="min-w-0">
      <dt className="type-caption text-fg-secondary">{label}</dt>
      <dd className="break-words type-body-sm font-medium text-fg">{value === null || value === undefined || value === "" ? "—" : dir ? <bdi dir={dir}>{value}</bdi> : value}</dd>
    </div>
  );
}

function copy(text: string, done: string) {
  void navigator.clipboard?.writeText(text).then(() => toast.success(done));
}

function CancelSheet({ doc, onClose }: { doc: EinDocumentDetail; onClose: () => void }) {
  const { t } = useTranslation("restaurant/tax");
  const action = useDocumentAction();
  const showError = useErrorToast();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const problem = cancelReasonProblem(reason);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("einDocs.cancel.title")}
      description={t(doc.status === "submitted" ? "einDocs.cancel.hintSubmitted" : "einDocs.cancel.hint")}
      submitLabel={t("einDocs.actions.cancel")}
      submitVariant="destructive"
      isSubmitting={action.isPending}
      isDirty={reason.trim() !== ""}
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await action.mutateAsync({ id: doc.id, action: "cancel", reason });
          toast.success(t("einDocs.done.cancel"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="ein-cancel-reason" label={t("einDocs.cancel.reason")} required error={tried && problem ? t(problem) : undefined}>
        <Textarea id="ein-cancel-reason" rows={4} maxLength={CANCEL_REASON_MAX} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function AttemptsList({ rows, locale }: { rows: EinAttempt[]; locale: string }) {
  const { t } = useTranslation("restaurant/tax");

  if (rows.length === 0) return <p className="type-body-sm text-fg-secondary">{t("einDocs.noAttempts")}</p>;

  const tone = (outcome: string) => (outcome === "accepted" ? "success" : outcome === "rejected" ? "error" : outcome === "pending" ? "pending" : "warning");

  return (
    <ol className="space-y-3">
      {rows.map((row) => (
        <li key={row.id} className="space-y-1 rounded-control border border-border p-3">
          <div className="flex flex-wrap items-center gap-2 type-body-sm text-fg">
            <span className="font-semibold">{t("einDocs.attemptNo", { no: row.attempt_no })}</span>
            <StatusBadge status={tone(String(row.outcome))}>{t(`einDocs.outcome.${row.outcome}`, { defaultValue: t("einDocs.outcome.other") })}</StatusBadge>
          </div>
          <p className="type-caption text-fg-secondary">{row.started_at ? formatDateTime(row.started_at, locale) : "—"}</p>
          {row.error_code && errorKey(row.error_code) !== "einDocs.lastError.other" && <p className="type-body-sm text-fg">{t(errorKey(row.error_code) ?? "")}</p>}
          {row.error_message && <p className="type-body-sm text-fg"><bdi>{row.error_message}</bdi></p>}
          {row.response_excerpt && !row.error_message && <p className="break-words type-caption text-fg-secondary"><bdi dir="ltr">{row.response_excerpt}</bdi></p>}
        </li>
      ))}
    </ol>
  );
}

function Payload({ title, value }: { title: string; value: unknown }) {
  const { t } = useTranslation("restaurant/tax");
  const text = payloadText(value);

  if (!text) return null;

  return (
    <Collapsible title={title}>
      <div className="mb-2 flex justify-end">
        <Button size="sm" variant="ghost" onClick={() => copy(text, t("einDocs.copied"))}>
          <Copy aria-hidden="true" className="size-4" />
          {t("einDocs.copy")}
        </Button>
      </div>
      <pre dir="ltr" className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-control bg-surface-muted p-3 type-caption text-fg">{text}</pre>
    </Collapsible>
  );
}

export function EinDocumentDetailPage() {
  const { t } = useTranslation("restaurant/tax");
  const { documentId } = useParams();
  const { branches } = useBranchContext();
  const countryName = useCountryName();
  const query = useEinDocument(documentId);
  const doc = query.data;
  const canSupport = useCan(EIN_DOC.settingsView);
  const can = { retry: useCan(EIN_DOC.retry), cancel: useCan(EIN_DOC.cancel), submit: useCan(EIN_DOC.submit) };
  const attemptsQuery = useEinAttempts(documentId, Boolean(doc) && !doc?.attempts);
  const run = useDocumentAction();
  const canArchive = useCan(EIN.archiveManage);
  const archive = useArchiveDocument();
  const showError = useErrorToast();
  const [cancelling, setCancelling] = useState(false);
  const locale = i18n.resolvedLanguage ?? "en";
  const notFound = query.isError && toApiError(query.error).status === 404;
  const actions = doc ? documentActions(doc, can) : [];
  const attempts = doc?.attempts ?? attemptsQuery.data ?? [];
  const validation = doc ? validationRows(doc.response_payload) : [];
  const qr = doc ? qrState(doc) : "none";
  const deadline = doc ? deadlineState(doc) : null;
  const source = doc ? sourcePath(doc) : null;
  const money = (value: string | null | undefined) => (value ? `${formatMoney(value, locale, currencyDecimals(doc?.currency_code))} ${doc?.currency_code ?? ""}` : "—");
  const lastError = doc ? errorKey(doc.last_error_code) : null;
  const rejection = doc?.rejection ? rejectionText(doc.rejection, locale) : null;

  const perform = (action: EinAction) => {
    if (!doc) return;
    if (action === "cancel") {
      setCancelling(true);

      return;
    }

    void run
      .mutateAsync({ id: doc.id, action })
      .then(() => toast.success(t(`einDocs.done.${action}`)))
      .catch(showError);
  };

  const actionLabel = (action: EinAction) => (action === "retry" && doc ? t(retryLabelKey(String(doc.status))) : t(`einDocs.actions.${action === "report-original" ? "reportOriginal" : action}`));

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/tax/einvoicing/documents", label: t("einDocs.back") }}
        tabsLabel={t("einDocs.title")}
        header={{
          title: doc ? <bdi dir="ltr">{doc.local_number ?? t("einDocs.noNumber")}</bdi> : "",
          subtitle: doc ? `${t(`einDocs.source.${doc.source_type}`, { defaultValue: t("einDocs.source.other") })} · ${countryName(doc.country_code)}` : undefined,
          status: doc ? <EinStatusBadge status={String(doc.status)} /> : undefined,
          actions: actions.length || (doc?.status === "accepted" && canArchive) ? (
            <div className="flex flex-wrap gap-2">
              {doc?.status === "accepted" && canArchive && (
                <Button
                  variant="outline"
                  isLoading={archive.isPending}
                  onClick={() => {
                    void archive
                      .mutateAsync(doc.id)
                      .then(() => toast.success(t("einDocs.done.archive")))
                      .catch(showError);
                  }}
                >
                  <Archive aria-hidden="true" className="size-4" />
                  {t("einDocs.actions.archive")}
                </Button>
              )}
              {actions.map((action) => (
                <Button
                  key={action}
                  variant={action === "cancel" ? "destructive-outline" : action === "resubmit" || action === "report-original" ? "primary" : "outline"}
                  isLoading={run.isPending && run.variables?.action === action}
                  disabled={run.isPending}
                  onClick={() => perform(action)}
                >
                  {actionLabel(action)}
                </Button>
              ))}
            </div>
          ) : undefined,
        }}
        notices={
          doc ? (
            <div className="space-y-3">
              {(doc.status === "rejected" || doc.status === "failed") && <InfoBanner tone="danger" title={t("einDocs.notices.attention")} description={t("einDocs.notices.attentionHint")} />}
              {doc.status === "pending" && doc.last_error_code === "EIN_ORIGINAL_NOT_ACCEPTED" && <InfoBanner tone="info" title={t("einDocs.notices.waitingOriginal")} />}
              {deadline && <InfoBanner tone={deadline === "past" ? "danger" : "warning"} title={t(`einDocs.deadline.${deadline}Long`, { time: doc.deadline_at ? formatDateTime(doc.deadline_at, locale) : "" })} />}
            </div>
          ) : undefined
        }
        tabs={[
          {
            value: "details",
            label: t("einDocs.tabs.details"),
            content: doc && (
              <div className="space-y-4">
                <SectionCard title={t("einDocs.tabs.details")}>
                  <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Fact label={t("einDocs.fields.kind")} value={t(`einvoicing.archive.kinds.${doc.document_kind}`, { defaultValue: "—" })} />
                    <Fact label={t("einDocs.fields.branch")} value={<bdi>{branches.find((branch) => branch.id === doc.branch_id)?.name ?? "—"}</bdi>} />
                    <Fact label={t("einDocs.fields.net")} value={<bdi dir="ltr">{money(doc.net_amount)}</bdi>} />
                    <Fact label={t("einDocs.fields.tax")} value={<bdi dir="ltr">{money(doc.tax_amount)}</bdi>} />
                    <Fact label={t("einDocs.fields.total")} value={<bdi dir="ltr" className="font-bold">{money(doc.total_amount)}</bdi>} />
                    <Fact label={t("einDocs.fields.attempts")} value={String(doc.submission_attempts ?? 0)} />
                    <Fact label={t("einDocs.fields.created")} value={doc.created_at ? formatDateTime(doc.created_at, locale) : null} />
                    <Fact label={t("einDocs.fields.submitted")} value={doc.submitted_at ? formatDateTime(doc.submitted_at, locale) : null} />
                    <Fact label={t("einDocs.fields.accepted")} value={doc.accepted_at ? formatDateTime(doc.accepted_at, locale) : null} />
                    {doc.status === "pending" && doc.next_attempt_at && <Fact label={t("einDocs.fields.nextAttempt")} value={formatDateTime(doc.next_attempt_at, locale)} />}
                    {doc.deadline_at && <Fact label={t("einDocs.fields.deadline")} value={formatDateTime(doc.deadline_at, locale)} />}
                    {doc.authority_reference && (
                      <Fact
                        label={t("einDocs.fields.authorityRef")}
                        value={
                          <span className="inline-flex max-w-full items-center gap-1">
                            <bdi dir="ltr" className="truncate">{doc.authority_reference}</bdi>
                            <IconButton size="sm" variant="ghost" aria-label={t("einDocs.copy")} icon={<Copy aria-hidden="true" className="size-3.5" />} onClick={() => copy(doc.authority_reference ?? "", t("einDocs.copied"))} />
                          </span>
                        }
                      />
                    )}
                  </dl>
                  {(source || doc.ref_document_id) && (
                    <div className="mt-4 flex flex-wrap gap-3 type-body-sm">
                      {source && <Link to={source} className="font-medium text-brand-primary underline-offset-4 hover:underline">{t("einDocs.openSale")}</Link>}
                      {doc.ref_document_id && <Link to={`/tax/einvoicing/documents/${doc.ref_document_id}`} className="font-medium text-brand-primary underline-offset-4 hover:underline">{t("einDocs.openOriginal")}</Link>}
                    </div>
                  )}
                </SectionCard>
                {doc.rejection && rejection && (
                  <SectionCard title={t("einDocs.rejection.title")}>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {doc.rejection.known ? (
                          <StatusBadge status="info">{t(`einvoicing.categories.${doc.rejection.category}`, { defaultValue: t("einvoicing.categories.unknown") })}</StatusBadge>
                        ) : (
                          <StatusBadge status="warning">{t("einvoicing.reasons.unclassified")}</StatusBadge>
                        )}
                        {doc.rejection.is_retryable && <StatusBadge status="success">{t("einvoicing.reasons.retryBadge")}</StatusBadge>}
                      </div>
                      {rejection.raw && <p className="break-words type-body-sm font-medium text-fg"><bdi dir="ltr">{rejection.raw}</bdi></p>}
                      {rejection.message && <p className="type-body-sm text-fg"><bdi>{rejection.message}</bdi></p>}
                      {rejection.action && (
                        <div className="rounded-control bg-surface-muted p-3">
                          <p className="type-caption font-semibold text-fg-secondary">{t("einvoicing.reasons.whatToDo")}</p>
                          <p className="type-body-sm text-fg"><bdi>{rejection.action}</bdi></p>
                        </div>
                      )}
                    </div>
                  </SectionCard>
                )}
                {(lastError || doc.last_error_message || validation.length > 0) && (
                  <SectionCard title={t("einDocs.problem")}>
                    <div className="space-y-2">
                      {lastError && <p className="type-body-sm font-medium text-fg">{t(lastError)}</p>}
                      {doc.last_error_message && <p className="type-body-sm text-fg-secondary"><bdi>{doc.last_error_message}</bdi></p>}
                      {validation.length > 0 && (
                        <ul className="list-disc space-y-1 ps-5 type-body-sm text-fg">
                          {validation.map((row, index) => (
                            <li key={index}>
                              {row.message ? <bdi>{row.message}</bdi> : t(validationKey(row.code))}
                            </li>
                          ))}
                        </ul>
                      )}
                      {validation.length > 0 && <p className="type-caption text-fg-secondary">{t("einDocs.fixThenResubmit")}</p>}
                    </div>
                  </SectionCard>
                )}
                <SectionCard title={t("einDocs.qr.title")}>
                  {qr === "none" ? (
                    <p className="type-body-sm text-fg-secondary">{t(doc.status === "accepted" ? "einDocs.qr.noneAccepted" : "einDocs.qr.none")}</p>
                  ) : (
                    <div className="flex flex-col items-start gap-4 sm:flex-row">
                      <QrCode value={doc.qr_payload ?? ""} label={t("einDocs.qr.title")} className="size-40 shrink-0 rounded-control border border-border" />
                      <div className="min-w-0 space-y-2">
                        <StatusBadge status={qr === "final" ? "success" : "warning"}>{t(qr === "final" ? "einDocs.qr.final" : "einDocs.qr.placeholder")}</StatusBadge>
                        {qr === "placeholder" && <p className="type-body-sm text-fg-secondary">{t("einDocs.qr.placeholderHint")}</p>}
                        <Button size="sm" variant="ghost" onClick={() => copy(doc.qr_payload ?? "", t("einDocs.copied"))}>
                          <Copy aria-hidden="true" className="size-4" />
                          {t("einDocs.qr.copy")}
                        </Button>
                      </div>
                    </div>
                  )}
                </SectionCard>
              </div>
            ),
          },
          {
            value: "attempts",
            label: t("einDocs.tabs.attempts"),
            count: attempts.length || undefined,
            content: <SectionCard title={t("einDocs.tabs.attempts")}><AttemptsList rows={attempts} locale={locale} /></SectionCard>,
          },
          {
            value: "payloads",
            label: t("einDocs.tabs.payloads"),
            hidden: !canSupport,
            content: doc && (
              <div className="space-y-3">
                <InfoBanner tone="neutral" title={t("einDocs.payloadsHint")} />
                <Payload title={t("einDocs.request")} value={doc.request_payload} />
                <Payload title={t("einDocs.response")} value={doc.response_payload} />
                {!payloadText(doc.request_payload) && !payloadText(doc.response_payload) && <p className="type-body-sm text-fg-secondary">{t("einDocs.noPayloads")}</p>}
              </div>
            ),
          },
        ]}
      />
      {doc && cancelling && <CancelSheet doc={doc} onClose={() => setCancelling(false)} />}
    </>
  );
}
