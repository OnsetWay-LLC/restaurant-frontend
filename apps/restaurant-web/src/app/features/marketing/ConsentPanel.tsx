import {
  useState,
} from "react";

import {
  BellOff,
  BellPlus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  FormField,
  InfoBanner,
  Input,
  Select,
  Skeleton,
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
  FormSheet,
} from "../../templates/FormSheet";

import {
  MKT,
  useConsentHistory,
  useConsents,
  useRecordConsent,
  useWithdrawConsent,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  CHANNELS,
  consentBody,
  consentProblems,
  CONSENT_SOURCES,
  dayOf,
  toggleOf,
  type Channel,
  type ConsentSource,
  type ConsentState,
  type ConsentValues,
} from "./marketing-logic";

import {
  EmptyLine,
  TableScroll,
} from "./marketing-ui";

function RecordSheet({
  customerId,
  current,
  onClose,
}: {
  customerId: string;
  current: ConsentState[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const record = useRecordConsent();
  const [values, setValues] = useState<ConsentValues>({ channels: current.filter((row) => !row.valid).map((row) => row.channel), source: "staff", consent_text: "", expires_at: "", reason: "" });
  const [tried, setTried] = useState(false);
  const problems = consentProblems(values, dayOf(new Date()));
  const shown = (key: keyof ConsentValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("consents.recordTitle")}
      description={t("consents.recordHint")}
      submitLabel={t("consents.record")}
      isSubmitting={record.isPending}
      isDirty={Boolean(values.consent_text || values.reason)}
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await record.mutateAsync(consentBody(customerId, values));
          toast.success(t("consents.recorded"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-consent-channels" label={t("consents.channels")} required error={shown("channels")}>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {CHANNELS.map((channel) => (
            <label key={channel} className="flex items-center gap-2 type-body-sm text-fg">
              <Checkbox checked={values.channels.includes(channel)} onCheckedChange={() => setValues({ ...values, channels: toggleOf(values.channels, channel) })} />
              {t(`channels.${channel}`)}
            </label>
          ))}
        </div>
      </FormField>
      <FormField id="mkt-consent-source" label={t("consents.source")} required>
        <Select
          aria-label={t("consents.source")}
          dir={i18n.dir()}
          value={values.source}
          onValueChange={(value) => setValues({ ...values, source: value as ConsentSource })}
          options={CONSENT_SOURCES.map((source) => ({ value: source, label: t(`sources.${source}`) }))}
        />
      </FormField>
      <FormField id="mkt-consent-text" label={t("consents.text")} description={t("consents.textHint")} error={shown("consent_text")}>
        <Textarea id="mkt-consent-text" rows={4} maxLength={2000} value={values.consent_text} onChange={(event) => setValues({ ...values, consent_text: event.target.value })} />
      </FormField>
      <FormField id="mkt-consent-expires" label={t("consents.expires")} description={t("consents.expiresHint")} error={shown("expires_at")}>
        <Input id="mkt-consent-expires" type="date" dir="ltr" value={values.expires_at} onChange={(event) => setValues({ ...values, expires_at: event.target.value })} />
      </FormField>
      <FormField id="mkt-consent-reason" label={t("consents.note")} error={shown("reason")}>
        <Input id="mkt-consent-reason" maxLength={200} value={values.reason} onChange={(event) => setValues({ ...values, reason: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function WithdrawSheet({
  customerId,
  channel,
  onClose,
}: {
  customerId: string;
  channel: Channel;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const withdraw = useWithdrawConsent();
  const [source, setSource] = useState<ConsentSource>("staff");
  const [reason, setReason] = useState("");

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("consents.withdrawTitle", { channel: t(`channels.${channel}`) })}
      description={t("consents.withdrawHint")}
      submitLabel={t("consents.withdraw")}
      submitVariant="destructive"
      isSubmitting={withdraw.isPending}
      isDirty={Boolean(reason)}
      onSubmit={async () => {
        try {
          await withdraw.mutateAsync({ customerId, channel, source, reason: reason.trim() || undefined });
          toast.success(t("consents.withdrawn"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-withdraw-source" label={t("consents.source")} required>
        <Select
          aria-label={t("consents.source")}
          dir={i18n.dir()}
          value={source}
          onValueChange={(value) => setSource(value as ConsentSource)}
          options={CONSENT_SOURCES.map((item) => ({ value: item, label: t(`sources.${item}`) }))}
        />
      </FormField>
      <FormField id="mkt-withdraw-reason" label={t("common.reason")}>
        <Input id="mkt-withdraw-reason" maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function stateBadge(row: ConsentState) {
  if (row.valid) return { tone: "success" as const, key: "consents.granted" };
  if (row.status === "granted") return { tone: "warning" as const, key: "consents.expired" };
  if (row.status === "withdrawn") return { tone: "danger" as const, key: "consents.withdrawnState" };

  return { tone: "neutral" as const, key: "consents.none" };
}

/*
 * ==========================================
 * MARKETING CONSENT OF ONE CUSTOMER (MKT §4)
 * ==========================================
 *
 * Separate from the CRM data-processing consent.
 * The log only grows: withdrawing adds a row.
 * Used on /marketing/consents and inside the
 * CRM customer profile.
 */
export function ConsentPanel({
  customerId,
  locked = false,
}: {
  customerId: string;
  locked?: boolean;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(MKT.consentManage) && !locked;
  const current = useConsents(customerId);
  const history = useConsentHistory(customerId);
  const [sheet, setSheet] = useState<"record" | Channel | null>(null);

  return (
    <div className="space-y-5">
      <InfoBanner tone="info" title={t("consents.separate")} />

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="type-label text-fg">{t("consents.current")}</h3>
          {canManage && (
            <Button size="sm" onClick={() => setSheet("record")} disabled={!current.data}>
              <BellPlus aria-hidden="true" className="size-4" />
              {t("consents.record")}
            </Button>
          )}
        </div>
        {current.isError ? (
          <QueryErrorState error={current.error} onRetry={() => void current.refetch()} />
        ) : !current.data ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {current.data.map((row) => {
              const badge = stateBadge(row);

              return (
                <li key={row.channel} className="flex items-start justify-between gap-3 rounded-card border border-border bg-surface p-3">
                  <div className="min-w-0 space-y-1">
                    <p className="type-label text-fg">{t(`channels.${row.channel}`)}</p>
                    <Badge variant={badge.tone}>{t(badge.key)}</Badge>
                    {row.recorded_at && <p className="type-caption text-fg-secondary">{t("consents.since", { date: formatDate(row.recorded_at, language) })}{row.source ? ` · ${t(`sources.${row.source}`, { defaultValue: t("sources.other") })}` : ""}</p>}
                    {row.expires_at && <p className="type-caption text-fg-secondary">{t("consents.until", { date: formatDate(row.expires_at, language) })}</p>}
                  </div>
                  {canManage && row.valid && (
                    <Button size="sm" variant="destructive-outline" onClick={() => setSheet(row.channel)}>
                      <BellOff aria-hidden="true" className="size-4" />
                      {t("consents.withdraw")}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="type-label text-fg">{t("consents.history")}</h3>
        {history.isError ? (
          <QueryErrorState error={history.error} onRetry={() => void history.refetch()} />
        ) : !history.data ? (
          <Skeleton className="h-32 w-full" />
        ) : history.data.length === 0 ? (
          <EmptyLine>{t("consents.noHistory")}</EmptyLine>
        ) : (
          <TableScroll>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("consents.when")}</TableHead>
                  <TableHead>{t("messages.channel")}</TableHead>
                  <TableHead>{t("consents.state")}</TableHead>
                  <TableHead>{t("consents.source")}</TableHead>
                  <TableHead>{t("consents.by")}</TableHead>
                  <TableHead>{t("common.reason")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.data.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{formatDateTime(row.created_at, language)}</TableCell>
                    <TableCell>{t(`channels.${row.channel}`)}</TableCell>
                    <TableCell><Badge variant={row.status === "granted" ? "success" : "danger"}>{t(row.status === "granted" ? "consents.granted" : "consents.withdrawnState")}</Badge></TableCell>
                    <TableCell>{t(`sources.${row.source}`, { defaultValue: t("sources.other") })}</TableCell>
                    <TableCell><bdi>{row.created_by_name || "—"}</bdi></TableCell>
                    <TableCell className="max-w-xs">
                      <bdi>{row.reason || "—"}</bdi>
                      {row.consent_text && <span className="block truncate type-caption text-fg-secondary" title={row.consent_text}>{row.consent_text}</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
        )}
      </section>

      {sheet === "record" && current.data && <RecordSheet customerId={customerId} current={current.data} onClose={() => setSheet(null)} />}
      {sheet && sheet !== "record" && <WithdrawSheet customerId={customerId} channel={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}
