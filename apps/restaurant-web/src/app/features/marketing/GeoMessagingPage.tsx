import {
  useState,
} from "react";

import {
  Copy,
  KeyRound,
  MessageSquareText,
  Pencil,
  PowerOff,
  Send,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  PasswordInput,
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
  Section,
} from "../menu/menu-ui";

import {
  useDeactivateMessaging,
  useMessaging,
  useSaveMessaging,
  useTestMessaging,
  useTestSends,
  type SendOutcome,
} from "./geo-common";

import {
  useGeoErrorToast,
} from "./geo-errors";

import {
  cleanPhone,
  isSecretKey,
  messagingBody,
  messagingFieldKeys,
  MESSAGING_TONE,
  phoneProblem,
  readMessaging,
  type MessagingRow,
} from "./geo-logic";

import {
  EmptyLine,
  TableScroll,
} from "./marketing-ui";

function useFieldLabel() {
  const { t } = useTranslation("restaurant/marketing");

  // the server may name a field "credentials.account_sid" / "config.phone_number_id"
  return (key: string) => {
    const name = key.split(".").pop() ?? key;

    return t(`geo.fields.${name}`, { defaultValue: name.replace(/_/g, " ") });
  };
}

/*
 * ------------------------------------------
 * Credentials (PUT /messaging/:provider). The
 * secrets stay masked; empty = keep.
 * ------------------------------------------
 */
function MessagingSheet({
  row,
  onClose,
}: {
  row: MessagingRow;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useGeoErrorToast();
  const label = useFieldLabel();
  const save = useSaveMessaging();
  const keys = messagingFieldKeys(row);
  const [values, setValues] = useState<Record<string, string>>(Object.fromEntries(keys.map((key) => [key, isSecretKey(key) ? "" : (row.fields[key] ?? "")])));
  const [activate, setActivate] = useState(row.status !== "active");
  const body = messagingBody(values, row, activate);
  const dirty = Object.keys(body).some((key) => key !== "activate");

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("geo.messaging.editTitle", { provider: t(`geo.messaging.providers.${row.provider}`) })}
      description={t("geo.messaging.editHint")}
      submitLabel={t("common.save")}
      submitDisabled={!dirty && !(activate && row.status === "ready")}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="lg"
      onSubmit={async () => {
        try {
          await save.mutateAsync({ provider: row.provider, body });
          toast.success(t("geo.messaging.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {keys.map((key) => {
        const secret = isSecretKey(key);
        const state = row.secrets[key];

        return (
          <FormField
            key={key}
            id={`geo-msg-${key}`}
            label={label(key)}
            description={secret ? (state?.set ? (state.hint ? t("geo.wallet.savedHint", { hint: state.hint }) : t("geo.wallet.savedKeep")) : t("geo.wallet.notSet")) : undefined}
            required={row.missing.includes(key)}
          >
            {secret ? (
              <PasswordInput id={`geo-msg-${key}`} showLabel={t("providers.show")} hideLabel={t("providers.hide")} dir="ltr" autoComplete="new-password" value={values[key] ?? ""} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
            ) : (
              <Input id={`geo-msg-${key}`} dir="ltr" autoComplete="off" spellCheck={false} value={values[key] ?? ""} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
            )}
          </FormField>
        );
      })}
      {row.status !== "active" && (
        <label className="flex items-start gap-3 type-body-sm text-fg">
          <Checkbox checked={activate} onCheckedChange={(value) => setActivate(value === true)} />
          <span>
            {t("geo.messaging.activateToo")}
            <span className="block type-caption text-fg-secondary">{t("geo.messaging.activateHint")}</span>
          </span>
        </label>
      )}
    </FormSheet>
  );
}

function TestSheet({
  row,
  onClose,
}: {
  row: MessagingRow;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useGeoErrorToast();
  const test = useTestMessaging();
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [tried, setTried] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome | null>(null);
  const problem = phoneProblem(to);

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("geo.messaging.testTitle", { provider: t(`geo.messaging.providers.${row.provider}`) })}
      description={t("geo.messaging.testHint")}
      submitLabel={t("geo.messaging.send")}
      isSubmitting={test.isPending}
      isDirty={Boolean(to || message)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          setOutcome(await test.mutateAsync({ provider: row.provider, to: cleanPhone(to), text: message.trim() || undefined }));
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="geo-test-to" label={t("geo.messaging.to")} description={t("geo.messaging.toHint")} required error={tried && problem ? t(problem) : undefined}>
        <Input id="geo-test-to" type="tel" dir="ltr" value={to} onChange={(event) => setTo(event.target.value)} />
      </FormField>
      <FormField id="geo-test-text" label={t("geo.messaging.text")}>
        <Textarea id="geo-test-text" rows={3} maxLength={300} value={message} onChange={(event) => setMessage(event.target.value)} />
      </FormField>
      {outcome && (
        <InfoBanner
          tone={outcome.ok ? "success" : "danger"}
          title={t(outcome.ok ? "geo.messaging.sentOk" : outcome.auth_error ? "geo.messaging.sentAuth" : "geo.messaging.sentFailed")}
          description={outcome.ok ? undefined : outcome.retryable ? t("geo.messaging.retryable") : undefined}
        />
      )}
    </FormSheet>
  );
}

function TestSendsSection() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const query = useTestSends();
  const rows = query.data ?? [];

  return (
    <Section title={t("geo.messaging.logTitle")} description={t("geo.messaging.logHint")}>
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-24 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("geo.messaging.logEmpty")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("geo.messaging.when")}</TableHead>
                <TableHead>{t("geo.messaging.provider")}</TableHead>
                <TableHead>{t("geo.messaging.to")}</TableHead>
                <TableHead>{t("geo.messaging.result")}</TableHead>
                <TableHead>{t("geo.messaging.by")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={row.id ?? `send-${index}`}>
                  <TableCell>{row.created_at ? formatDateTime(row.created_at, language) : "—"}</TableCell>
                  <TableCell>{row.provider_code ? t(`geo.messaging.providers.${row.provider_code}`, { defaultValue: row.channel ?? "—" }) : row.channel ? t(`channels.${row.channel}`, { defaultValue: row.channel }) : "—"}</TableCell>
                  <TableCell>{row.to_masked ? <bdi dir="ltr">{row.to_masked}</bdi> : "—"}</TableCell>
                  <TableCell><Badge variant={row.ok === true || row.status === "delivered" || row.status === "sent" ? "success" : row.ok === false ? "danger" : "neutral"}>{t(row.ok === true || row.status === "delivered" || row.status === "sent" ? "geo.messaging.ok" : row.ok === false ? "geo.messaging.failed" : "geo.messaging.unknown")}</Badge></TableCell>
                  <TableCell><bdi>{row.requested_by_name ?? "—"}</bdi></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
    </Section>
  );
}

/*
 * ==========================================
 * SMS & WHATSAPP — /marketing/geo/messaging (G1 §5)
 * ==========================================
 *
 * Twilio (SMS, WhatsApp) and Meta WhatsApp: the
 * keys, the webhooks to register at the
 * provider, and a test send (5 per minute).
 */
export function GeoMessagingPage() {
  const { t } = useTranslation("restaurant/marketing");
  const label = useFieldLabel();
  const showError = useGeoErrorToast();
  const query = useMessaging();
  const deactivate = useDeactivateMessaging();
  const [sheet, setSheet] = useState<{ kind: "edit" | "test" | "off"; row: MessagingRow } | null>(null);
  const rows = readMessaging(query.data);

  return (
    <section className="space-y-5">
      <PageHeader title={t("geo.messaging.title")} description={t("geo.messaging.description")} />
      <InfoBanner tone="info" title={t("geo.messaging.templateNote")} />

      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("geo.messaging.empty")}</EmptyLine>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-3">
          {rows.map((row) => (
            <li key={row.provider} className="space-y-3 rounded-card border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="flex items-center gap-2 type-label text-fg">
                  <MessageSquareText aria-hidden="true" className="size-4 text-fg-secondary" />
                  {t(`geo.messaging.providers.${row.provider}`)}
                </p>
                <Badge variant={MESSAGING_TONE[row.status]}>{t(`geo.messaging.statuses.${row.status}`)}</Badge>
              </div>
              {row.missing.length > 0 && (
                <p className="flex items-start gap-1.5 type-caption text-warning">
                  <KeyRound aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  {t("geo.messaging.missing", { fields: row.missing.map(label).join("، ") })}
                </p>
              )}
              {row.webhooks.length > 0 && (
                <div className="space-y-1.5">
                  <p className="type-caption font-medium text-fg-secondary">{t("geo.messaging.webhooks")}</p>
                  <ul className="space-y-1">
                    {row.webhooks.map((hook) => (
                      <li key={hook.url} className="flex items-center gap-2 rounded-control bg-surface-muted px-2 py-1">
                        <span className="min-w-0 flex-1 truncate type-caption text-fg" dir="ltr" title={hook.url}>{hook.url}</span>
                        <button
                          type="button"
                          aria-label={t("geo.messaging.copy")}
                          className="shrink-0 rounded p-1 text-fg-secondary hover:text-fg"
                          onClick={() => {
                            void navigator.clipboard?.writeText(hook.url).then(() => toast.success(t("geo.messaging.copied")));
                          }}
                        >
                          <Copy aria-hidden="true" className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setSheet({ kind: "edit", row })}>
                  <Pencil aria-hidden="true" className="size-4" />
                  {t("geo.messaging.setUp")}
                </Button>
                {(row.status === "active" || row.status === "ready") && (
                  <Button size="sm" variant="outline" onClick={() => setSheet({ kind: "test", row })}>
                    <Send aria-hidden="true" className="size-4" />
                    {t("geo.messaging.test")}
                  </Button>
                )}
                {row.status === "active" && (
                  <Button size="sm" variant="ghost" onClick={() => setSheet({ kind: "off", row })}>
                    <PowerOff aria-hidden="true" className="size-4" />
                    {t("geo.messaging.deactivate")}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <TestSendsSection />

      {sheet?.kind === "edit" && <MessagingSheet row={sheet.row} onClose={() => setSheet(null)} />}
      {sheet?.kind === "test" && <TestSheet row={sheet.row} onClose={() => setSheet(null)} />}
      {sheet?.kind === "off" && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t("geo.messaging.deactivateTitle", { provider: t(`geo.messaging.providers.${sheet.row.provider}`) })}
          description={t("geo.messaging.deactivateHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("geo.messaging.deactivate")}
          confirmLoadingLabel={t("common.working")}
          onConfirm={async () => {
            await deactivate.mutateAsync(sheet.row.provider);
            toast.success(t("geo.messaging.deactivated"));
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}
