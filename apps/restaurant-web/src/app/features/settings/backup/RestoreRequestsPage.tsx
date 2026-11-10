import {
  useState,
} from "react";

import {
  ShieldQuestion,
} from "lucide-react";

import {
  useAccessProfile,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  FormField,
  InfoBanner,
  PageHeader,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  REQUEST_STATUSES,
  requestTone,
  type RestoreRequest,
} from "./backup-logic";

import {
  useDecideRestore,
  useRestoreRequests,
} from "./backup.queries";

/*
 * ==========================================
 * RESTORE APPROVALS — /settings/restore-requests
 * ==========================================
 *
 * W5 §5: a restore asked for by one person is
 * approved or rejected by another (owner or
 * general manager, system.restore.approve).
 * An approval is good for two hours and is
 * used once.
 */
function DecideSheet({ request, decision, onClose }: { request: RestoreRequest; decision: "approve" | "reject"; onClose: () => void }) {
  const { t } = useTranslation("restaurant/security");
  const decide = useDecideRestore();
  const showError = useErrorToast();
  const [note, setNote] = useState("");

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(`restoreRequests.${decision}Title`)}
      description={request.reason ?? undefined}
      submitLabel={t(`restoreRequests.${decision}`)}
      submitVariant={decision === "reject" ? "destructive" : "primary"}
      isSubmitting={decide.isPending}
      isDirty={Boolean(note)}
      size="sm"
      onSubmit={async () => {
        try {
          await decide.mutateAsync({ id: request.id, decision, note: note.trim() || undefined });
          toast.success(t(`restoreRequests.${decision}Done`));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <div className="space-y-4">
        {decision === "approve" && <InfoBanner tone="warning" title={t("restoreRequests.approveWarning")} />}
        <FormField id="restore-note" label={t("restoreRequests.note")}>
          <Textarea id="restore-note" rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
        </FormField>
      </div>
    </FormSheet>
  );
}

export function RestoreRequestsPage() {
  const { t } = useTranslation("restaurant/security");
  const { profile } = useAccessProfile();
  const [status, setStatus] = useState<string>("pending");
  const query = useRestoreRequests(status === "all" ? undefined : status, true);
  const cancel = useDecideRestore();
  const showError = useErrorToast();
  const [deciding, setDeciding] = useState<{ request: RestoreRequest; decision: "approve" | "reject" } | null>(null);
  const rows = query.data ?? [];
  const locale = i18n.resolvedLanguage ?? "en";
  const myId = profile?.user.id;

  return (
    <section className="space-y-5">
      <PageHeader title={t("restoreRequests.title")} description={t("restoreRequests.description")} />
      <div className="overflow-x-auto">
        <SegmentedControl
          aria-label={t("restoreRequests.status")}
          value={status}
          onValueChange={setStatus}
          options={[...REQUEST_STATUSES.map((value) => ({ value, label: t(`restoreRequests.statuses.${value}`) })), { value: "all", label: t("restoreRequests.all") }]}
        />
      </div>
      {query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<ShieldQuestion aria-hidden="true" className="size-6" />} title={t("restoreRequests.empty")} />
      ) : (
        <ul className="divide-y divide-table-divider rounded-card border border-border bg-surface">
          {rows.map((request) => {
            const mine = Boolean(myId && request.requested_by === myId);

            return (
              <li key={request.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg"><bdi>{request.requested_by_name ?? (mine ? t("restoreRequests.you") : "—")}</bdi></span>
                    <StatusBadge status={requestTone(request.status)}>{t(`restoreRequests.statuses.${request.status}`, { defaultValue: request.status })}</StatusBadge>
                  </div>
                  {request.reason && <p className="type-body-sm text-fg">{request.reason}</p>}
                  <p className="type-caption text-fg-muted">
                    {request.created_at && <bdi>{formatDateTime(request.created_at, locale)}</bdi>}
                    {request.expires_at && (request.status === "pending" || request.status === "approved") && (
                      <>
                        {" · "}
                        {t("restoreRequests.expires", { time: formatDateTime(request.expires_at, locale) })}
                      </>
                    )}
                    {request.decided_by_name && (
                      <>
                        {" · "}
                        {t("restoreRequests.decidedBy", { name: request.decided_by_name })}
                      </>
                    )}
                  </p>
                  {(request.decision_note || request.note) && <p className="type-caption text-fg-secondary">{request.decision_note ?? request.note}</p>}
                </div>
                {(request.status === "pending" || (mine && request.status === "approved")) && (
                  <div className="flex flex-wrap gap-2">
                    {mine ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={cancel.isPending}
                        onClick={() => {
                          void cancel
                            .mutateAsync({ id: request.id, decision: "cancel" })
                            .then(() => toast.success(t("backup.requestCancelled")))
                            .catch(showError);
                        }}
                      >
                        {t("backup.cancelRequest")}
                      </Button>
                    ) : (
                      <>
                        <Button size="sm" onClick={() => setDeciding({ request, decision: "approve" })}>{t("restoreRequests.approve")}</Button>
                        <Button size="sm" variant="outline" onClick={() => setDeciding({ request, decision: "reject" })}>{t("restoreRequests.reject")}</Button>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {deciding && <DecideSheet request={deciding.request} decision={deciding.decision} onClose={() => setDeciding(null)} />}
    </section>
  );
}
