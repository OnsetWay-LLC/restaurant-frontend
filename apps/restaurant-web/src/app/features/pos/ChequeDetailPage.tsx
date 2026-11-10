import {
  useState,
} from "react";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  Input,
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
  POS,
  useCheque,
  useChequeAction,
  useStaff,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  CHEQUE_TONE,
  chequeStatusKey,
  chequeActionBody,
  chequeActionProblem,
  chequeActions,
  chequeNeeds,
} from "./pos-logic";

import type {
  ChequeAction,
  ChequeDetail,
} from "./pos-types";

import {
  Fact,
} from "./pos-ui";

const actionKey = (action: ChequeAction) => action.replace("-", "_");

function ActionSheet({
  cheque,
  action,
  onClose,
}: {
  cheque: ChequeDetail;
  action: ChequeAction;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const run = useChequeAction();
  const [note, setNote] = useState("");
  const [replacement, setReplacement] = useState("");
  const [tried, setTried] = useState(false);
  const needs = chequeNeeds(action);
  const problem = chequeActionProblem(action, { note, replacement });
  const key = actionKey(action);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(`cheques.actions.${key}`)}
      description={t(`cheques.actions.${key}Hint`)}
      submitLabel={t(`cheques.actions.${key}`)}
      submitVariant={action === "bounce" || action === "write-off" ? "destructive" : "primary"}
      isSubmitting={run.isPending}
      isDirty={Boolean(note || replacement)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await run.mutateAsync({ id: cheque.id, action, body: chequeActionBody(action, { note, replacement }) });
          toast.success(t("cheques.actionDone"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {action === "bounce" && <InfoBanner tone="warning" title={t("cheques.bounceWarn")} description={t("cheques.bounceWarnHint")} />}
      {needs === "replacement" && (
        <FormField id="cheque-replacement" label={t("cheques.replacementNo")} required error={tried && problem?.startsWith("errors.replacement") ? t(problem) : undefined}>
          <Input id="cheque-replacement" dir="ltr" maxLength={40} value={replacement} onChange={(event) => setReplacement(event.target.value)} />
        </FormField>
      )}
      <FormField id="cheque-note" label={t("cheques.note")} required={needs === "note"} error={tried && problem?.startsWith("errors.note") ? t(problem) : undefined}>
        <Textarea id="cheque-note" rows={3} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * CHEQUE — /pos/cheques/:id (POS §6.3)
 * ==========================================
 *
 * received → (scheduled) → deposited → cleared,
 * or bounced → replaced / written off. Clearing
 * and bouncing post to the books.
 */
export function ChequeDetailPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const staff = useStaff();
  const canManage = useCan(POS.chequeManage);
  const query = useCheque(id);
  const [action, setAction] = useState<ChequeAction | null>(null);
  const cheque = query.data;
  const actions = cheque && canManage ? chequeActions(cheque.status) : [];

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : query.isError ? ((query.error as { response?: { status?: number } })?.response?.status === 404 ? "notFound" : "error") : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/pos/cheques", label: t("cheques.back") }}
        tabsLabel={t("cheques.title")}
        header={{
          title: cheque ? t("cheques.titleNo", { no: cheque.cheque_no }) : "",
          subtitle: cheque ? <bdi>{cheque.bank_name}</bdi> : undefined,
          status: cheque ? <Badge variant={CHEQUE_TONE[cheque.status] ?? "neutral"}>{t(`cheques.statuses.${chequeStatusKey(cheque.status)}`)}</Badge> : undefined,
          actions: actions.length ? (
            <div className="flex flex-wrap gap-2">
              {actions.map((value) => (
                <Button key={value} variant={value === "bounce" || value === "write-off" ? "destructive-outline" : "outline"} onClick={() => setAction(value)}>
                  {t(`cheques.actions.${actionKey(value)}`)}
                </Button>
              ))}
            </div>
          ) : undefined,
        }}
        tabs={[
          {
            value: "details",
            label: t("cheques.details"),
            content: cheque && (
              <div className="space-y-4">
                <Card title={t("cheques.details")}>
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Fact label={t("invoices.amount")} value={<span className="font-bold">{format(cheque.amount)}</span>} />
                    <Fact label={t("cheques.dueDate")} value={formatDay(cheque.due_date, language)} />
                    <Fact label={t("cheques.drawer")} value={<bdi>{cheque.customer_name || cheque.drawer_name || "—"}</bdi>} />
                    <Fact label={t("cheques.receivedAt")} value={formatDateTime(cheque.received_at, language)} />
                    <Fact label={t("cheques.receivedBy")} value={<bdi>{staff.nameOf(cheque.received_by)}</bdi>} />
                    {cheque.replaced_by_cheque_no && <Fact label={t("cheques.replacementNo")} value={<bdi dir="ltr">{cheque.replaced_by_cheque_no}</bdi>} />}
                  </dl>
                </Card>
                <Card title={t("cheques.history")}>
                  {(cheque.events ?? []).length === 0 ? (
                    <p className="type-body-sm text-fg-secondary">{t("cheques.noHistory")}</p>
                  ) : (
                    <ol className="space-y-3">
                      {(cheque.events ?? []).map((event, index) => (
                        <li key={`${event.created_at}-${index}`} className="rounded-control border border-border p-3">
                          <div className="flex flex-wrap items-center gap-2 type-body-sm text-fg">
                            {event.from_status && <Badge variant="neutral">{t(`cheques.statuses.${chequeStatusKey(event.from_status)}`)}</Badge>}
                            {event.from_status && <span aria-hidden="true" className="rtl:rotate-180">→</span>}
                            <Badge variant={CHEQUE_TONE[event.to_status] ?? "neutral"}>{t(`cheques.statuses.${chequeStatusKey(event.to_status)}`)}</Badge>
                          </div>
                          <p className="mt-1 type-caption text-fg-secondary">
                            {formatDateTime(event.created_at, language)} · <bdi>{staff.nameOf(event.actor_user_id)}</bdi>
                          </p>
                          {event.note && <p className="mt-1 type-body-sm text-fg"><bdi>{event.note}</bdi></p>}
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
      {action && cheque && <ActionSheet cheque={cheque} action={action} onClose={() => setAction(null)} />}
    </>
  );
}
