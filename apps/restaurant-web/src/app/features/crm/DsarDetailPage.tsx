import {
  useState,
} from "react";

import {
  Download,
  FileJson,
  FileText,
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
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  Section,
} from "../menu/menu-ui";

import {
  Fact,
} from "../pos/pos-ui";

import {
  CRM,
  useDsar,
  useDsarAction,
  type Dsar,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import {
  DSAR_TONE,
  dsarActions,
  dsarCompleteBody,
  dsarDue,
  dsarFileName,
  lengthProblem,
  rectifyProblems,
  todayIso,
  type RectifyValues,
} from "./crm-logic";

function RectifySheet({
  dsar,
  onClose,
}: {
  dsar: Dsar;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const action = useDsarAction();
  const [values, setValues] = useState<RectifyValues>({ name: "", email: "", dob: "" });
  const [tried, setTried] = useState(false);
  const problems = rectifyProblems(values, todayIso());
  const body = dsarCompleteBody("rectify", values);
  const shown = (key: keyof RectifyValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("dsar.rectifyTitle")}
      description={t("dsar.rectifyHint")}
      submitLabel={t("dsar.complete")}
      isSubmitting={action.isPending}
      isDirty={Boolean(values.name || values.email || values.dob)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length || !body) return;

        try {
          await action.mutateAsync({ id: dsar.id, action: "complete", body });
          toast.success(t("dsar.done.complete"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {tried && !body && <InfoBanner tone="danger" title={t("errors.rectifyEmpty")} />}
      <FormField id="crm-rectify-name" label={t("customer.name")} error={shown("name")}>
        <Input id="crm-rectify-name" maxLength={150} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />
      </FormField>
      <FormField id="crm-rectify-email" label={t("customer.email")} error={shown("email")}>
        <Input id="crm-rectify-email" type="email" dir="ltr" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />
      </FormField>
      <FormField id="crm-rectify-dob" label={t("customer.dob")} error={shown("dob")}>
        <Input id="crm-rectify-dob" type="date" dir="ltr" max={todayIso()} value={values.dob} onChange={(event) => setValues({ ...values, dob: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function RejectSheet({
  dsar,
  onClose,
}: {
  dsar: Dsar;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const action = useDsarAction();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const problem = lengthProblem(reason, 5, 500);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("dsar.rejectTitle")}
      submitLabel={t("dsar.reject")}
      submitVariant="destructive"
      isSubmitting={action.isPending}
      isDirty={Boolean(reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await action.mutateAsync({ id: dsar.id, action: "reject", body: { reason: reason.trim() } });
          toast.success(t("dsar.done.reject"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-dsar-reason" label={t("dsar.rejectReason")} required error={tried && problem ? t(problem) : undefined}>
        <Textarea id="crm-dsar-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * The data package (access / portability) as a
 * JSON file for the customer.
 */
function downloadPackage(dsar: Dsar) {
  const blob = new Blob([JSON.stringify(dsar.result ?? {}, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = dsarFileName(dsar.customer_name, dsar.request_type, todayIso());
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function PackageTab({
  dsar,
}: {
  dsar: Dsar;
}) {
  const { t } = useTranslation("restaurant/crm");
  const result = dsar.result && typeof dsar.result === "object" ? (dsar.result as Record<string, unknown>) : {};
  const parts = Object.entries(result).map(([key, value]) => ({ key, count: Array.isArray(value) ? value.length : value && typeof value === "object" ? 1 : null }));

  return (
    <Section
      title={t("dsar.package")}
      description={t("dsar.packageHint")}
      aside={
        <Button variant="outline" onClick={() => downloadPackage(dsar)}>
          <Download aria-hidden="true" className="size-4" />
          {t("dsar.download")}
        </Button>
      }
    >
      {parts.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("dsar.packageEmpty")}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {parts.map((part) => (
            <li key={part.key} className="flex items-center justify-between gap-2 rounded-control border border-border px-3 py-2 type-body-sm">
              <span className="text-fg">{t(`dsar.parts.${part.key}`, { defaultValue: t("dsar.parts.other") })}</span>
              {part.count !== null && <span className="tabular-nums text-fg-secondary">{part.count}</span>}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/*
 * ==========================================
 * PRIVACY REQUEST — /crm/dsar/:id (C2 §13)
 * ==========================================
 *
 * open → in progress → completed | rejected.
 * Erasing anonymizes the profile (not a delete)
 * and is refused while there's a wallet balance
 * or an open order.
 */
export function DsarDetailPage() {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useCrmErrorToast();
  const { id = "" } = useParams();
  const query = useDsar(id);
  const dsar = query.data && !query.isPlaceholderData ? query.data : undefined;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const canManage = useCan(CRM.dsarManage);
  const action = useDsarAction();
  const [sheet, setSheet] = useState<"start" | "complete" | "rectify" | "reject" | null>(null);
  const actions = dsar ? dsarActions(dsar.status, canManage) : [];
  const due = dsar ? dsarDue(dsar.due_at, dsar.status, new Date()) : null;
  const requested = dsar?.requested_at ?? dsar?.created_at;
  const hasPackage = dsar?.status === "completed" && (dsar.request_type === "access" || dsar.request_type === "portability") && dsar.result !== undefined && dsar.result !== null;
  const date = (value: string | null | undefined) => (value ? formatDateTime(value, language) : "—");

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !dsar ? "loading" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/crm/dsar", label: t("dsar.back") }}
        header={{
          title: dsar ? t(`dsar.types.${dsar.request_type}`) : "",
          subtitle: dsar ? (
            <Link to={`/crm/customers/${dsar.customer_id}`} className="text-brand-primary underline-offset-4 hover:underline">
              <bdi>{dsar.customer_name || t("dsar.openCustomer")}</bdi>
            </Link>
          ) : undefined,
          status: dsar ? <Badge variant={DSAR_TONE[dsar.status]}>{t(`dsar.statuses.${dsar.status}`)}</Badge> : undefined,
          actions: dsar && actions.length ? (
            <div className="flex flex-wrap gap-2">
              {actions.includes("start") && (
                <Button variant="outline" onClick={() => setSheet("start")}>
                  {t("dsar.start")}
                </Button>
              )}
              {actions.includes("reject") && (
                <Button variant="destructive-outline" onClick={() => setSheet("reject")}>
                  {t("dsar.reject")}
                </Button>
              )}
              {actions.includes("complete") && (
                <Button variant={dsar.request_type === "erase" ? "destructive" : "primary"} onClick={() => setSheet(dsar.request_type === "rectify" ? "rectify" : "complete")}>
                  {t(dsar.request_type === "erase" ? "dsar.erase" : "dsar.complete")}
                </Button>
              )}
            </div>
          ) : undefined,
        }}
        notices={
          dsar ? (
            <div className="space-y-3">
              {due === "overdue" && <InfoBanner tone="danger" title={t("dsar.overdueNotice", { date: formatDate(dsar.due_at ?? "", language) })} />}
              {due === "soon" && <InfoBanner tone="warning" title={t("dsar.dueSoonNotice", { date: formatDate(dsar.due_at ?? "", language) })} />}
              {dsar.status === "rejected" && dsar.rejection_reason && <InfoBanner tone="neutral" title={t("dsar.rejectedNotice")} description={dsar.rejection_reason} />}
              {dsar.request_type === "erase" && !["completed", "rejected"].includes(dsar.status) && <InfoBanner tone="warning" title={t("dsar.eraseNotice")} description={t("dsar.eraseNoticeHint")} />}
            </div>
          ) : undefined
        }
        tabsLabel={t("dsar.tabsLabel")}
        tabs={[
          {
            value: "request",
            label: t("dsar.request"),
            icon: <FileText />,
            content: dsar ? (
              <Section title={t("dsar.request")} description={t(`dsar.typeHints.${dsar.request_type}`)}>
                <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Fact label={t("dsar.requested")} value={date(requested)} />
                  <Fact label={t("dsar.due")} value={dsar.due_at ? formatDate(dsar.due_at, language) : "—"} />
                  <Fact label={t("dsar.started")} value={date(dsar.started_at)} />
                  <Fact label={t("dsar.closed")} value={date(dsar.completed_at ?? dsar.rejected_at)} />
                </dl>
                <div>
                  <p className="type-caption text-fg-secondary">{t("dsar.details")}</p>
                  <p className="whitespace-pre-line type-body-sm text-fg">{dsar.details || "—"}</p>
                </div>
              </Section>
            ) : null,
          },
          { value: "package", label: t("dsar.package"), icon: <FileJson />, hidden: !hasPackage, content: dsar ? <PackageTab dsar={dsar} /> : null },
        ]}
      />

      {dsar && sheet === "rectify" && <RectifySheet dsar={dsar} onClose={() => setSheet(null)} />}
      {dsar && sheet === "reject" && <RejectSheet dsar={dsar} onClose={() => setSheet(null)} />}
      {dsar && (sheet === "start" || sheet === "complete") && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t(sheet === "start" ? "dsar.confirmStart" : dsar.request_type === "erase" ? "dsar.confirmErase" : "dsar.confirmComplete")}
          description={t(sheet === "start" ? "dsar.confirmStartHint" : dsar.request_type === "erase" ? "dsar.confirmEraseHint" : "dsar.confirmCompleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(sheet === "start" ? "dsar.start" : dsar.request_type === "erase" ? "dsar.erase" : "dsar.complete")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant={sheet === "complete" && dsar.request_type === "erase" ? "destructive" : "primary"}
          onConfirm={async () => {
            await action.mutateAsync({ id: dsar.id, action: sheet, body: {} });
            toast.success(t(sheet === "start" ? "dsar.done.start" : "dsar.done.complete"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
