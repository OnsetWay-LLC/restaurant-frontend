import {
  useState,
} from "react";

import {
  CheckCircle2,
  Coins,
  KeyRound,
  Pencil,
  Plus,
  RadioTower,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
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
  PageHeader,
  PasswordInput,
  Select,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useActivateProvider,
  useCreditProvider,
  useProviders,
  useSaveProvider,
  type Provider,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  CHANNELS,
  EMPTY_PROVIDER,
  isMoney,
  providerBody,
  providerProblems,
  type ProviderValues,
} from "./marketing-logic";

import {
  EmptyLine,
} from "./marketing-ui";

function valuesOf(row: Provider): ProviderValues {
  return {
    channel: row.channel,
    provider_code: row.provider_code ?? "",
    display_name: row.display_name ?? "",
    sender_id: row.sender_id ?? "",
    credentials: "",
    webhook_secret: "",
    config: row.config && Object.keys(row.config).length ? JSON.stringify(row.config, null, 2) : "",
    credit_balance: row.credit_balance ?? "",
  };
}

/*
 * Secrets are write-only: the boxes start empty
 * and the server never sends them back. Empty
 * on an edit = keep what's saved.
 */
function ProviderSheet({
  provider,
  onClose,
}: {
  provider: Provider | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const save = useSaveProvider();
  const before = provider ? valuesOf(provider) : EMPTY_PROVIDER;
  const [values, setValues] = useState<ProviderValues>(before);
  const [tried, setTried] = useState(false);
  const problems = providerProblems(values, !provider);
  const body = providerBody(values, provider ? before : undefined);
  const dirty = provider ? Object.keys(body).length > 0 : Boolean(values.provider_code || values.display_name || values.credentials);
  const shown = (key: keyof ProviderValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof ProviderValues>(key: K, value: ProviderValues[K]) => setValues((current) => ({ ...current, [key]: value }));

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t(provider ? "providers.editTitle" : "providers.newTitle")}
      description={t("providers.sheetHint")}
      submitLabel={t(provider ? "common.save" : "providers.add")}
      submitDisabled={Boolean(provider) && !dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: provider?.id, body });
          toast.success(t(provider ? "providers.saved" : "providers.created"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="mkt-provider-channel" label={t("campaigns.fields.channel")} required>
          <Select
            aria-label={t("campaigns.fields.channel")}
            dir={i18n.dir()}
            disabled={Boolean(provider)}
            value={values.channel}
            onValueChange={(value) => set("channel", value as ProviderValues["channel"])}
            options={CHANNELS.map((channel) => ({ value: channel, label: t(`channels.${channel}`) }))}
          />
        </FormField>
        {!provider && (
          <FormField id="mkt-provider-code" label={t("providers.service")} description={t("providers.serviceHint")} required error={shown("provider_code")}>
            <Input id="mkt-provider-code" dir="ltr" maxLength={40} autoComplete="off" value={values.provider_code} onChange={(event) => set("provider_code", event.target.value.toLowerCase())} />
          </FormField>
        )}
      </div>
      <FormField id="mkt-provider-name" label={t("providers.name")} required error={shown("display_name")}>
        <Input id="mkt-provider-name" maxLength={100} value={values.display_name} onChange={(event) => set("display_name", event.target.value)} />
      </FormField>
      <FormField id="mkt-provider-sender" label={t("providers.sender")} description={t("providers.senderHint")} error={shown("sender_id")}>
        <Input id="mkt-provider-sender" dir="ltr" maxLength={40} value={values.sender_id} onChange={(event) => set("sender_id", event.target.value)} />
      </FormField>

      <section className="space-y-4 rounded-card border border-border p-3 sm:p-4">
        <div className="flex items-start gap-2">
          <KeyRound aria-hidden="true" className="mt-0.5 size-4 text-fg-secondary" />
          <div>
            <h3 className="type-label text-fg">{t("providers.secrets")}</h3>
            <p className="type-caption text-fg-secondary">{t("providers.secretsHint")}</p>
          </div>
        </div>
        <FormField
          id="mkt-provider-credentials"
          label={t("providers.credentials")}
          description={provider?.has_credentials ? t("providers.savedKeep") : t("providers.credentialsHint")}
          error={shown("credentials")}
        >
          <Textarea id="mkt-provider-credentials" dir="ltr" rows={3} maxLength={4000} autoComplete="off" spellCheck={false} className="font-mono [-webkit-text-security:disc]" value={values.credentials} onChange={(event) => set("credentials", event.target.value)} />
        </FormField>
        <FormField
          id="mkt-provider-webhook"
          label={t("providers.webhookSecret")}
          description={provider?.has_webhook_secret ? t("providers.savedKeep") : t("providers.webhookHint")}
          error={shown("webhook_secret")}
        >
          <PasswordInput id="mkt-provider-webhook" showLabel={t("providers.show")} hideLabel={t("providers.hide")} dir="ltr" maxLength={200} autoComplete="new-password" value={values.webhook_secret} onChange={(event) => set("webhook_secret", event.target.value)} />
        </FormField>
      </section>

      <FormField id="mkt-provider-config" label={t("providers.config")} description={t("providers.configHint")} error={shown("config")}>
        <Textarea id="mkt-provider-config" dir="ltr" rows={4} className="font-mono" value={values.config} onChange={(event) => set("config", event.target.value)} />
      </FormField>
      {!provider && (
        <FormField id="mkt-provider-credit" label={t("providers.credit")} description={t("providers.creditHint")} error={shown("credit_balance")}>
          <Input id="mkt-provider-credit" inputMode="decimal" dir="ltr" value={values.credit_balance} onChange={(event) => set("credit_balance", event.target.value)} />
        </FormField>
      )}
    </FormSheet>
  );
}

function CreditSheet({
  provider,
  onClose,
}: {
  provider: Provider;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const credit = useCreditProvider();
  const [amount, setAmount] = useState("");
  const [tried, setTried] = useState(false);
  const problem = !isMoney(amount) || Number(amount) <= 0 ? "validation.money" : null;

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("providers.creditTitle", { name: provider.display_name })}
      description={t("providers.creditTopupHint")}
      submitLabel={t("providers.topUp")}
      isSubmitting={credit.isPending}
      isDirty={Boolean(amount)}
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await credit.mutateAsync({ id: provider.id, amount: amount.trim() });
          toast.success(t("providers.toppedUp"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-credit-amount" label={t("providers.amount")} required error={tried && problem ? t(problem) : undefined}>
        <Input id="mkt-credit-amount" inputMode="decimal" dir="ltr" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * PROVIDERS — /marketing/providers (MKT §2)
 * ==========================================
 *
 * Owner only. One active provider per channel;
 * the built-in log provider stays active (and
 * sends nothing for real) until replaced.
 */
export function ProvidersPage() {
  const { t } = useTranslation("restaurant/marketing");
  const { format } = useMoney();
  const showError = useMktErrorToast();
  const query = useProviders();
  const activate = useActivateProvider();
  const [sheet, setSheet] = useState<{ kind: "edit"; row: Provider | null } | { kind: "credit"; row: Provider } | { kind: "activate"; row: Provider } | null>(null);
  const rows = query.data ?? [];

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("providers.title")}
        description={t("providers.description")}
        actions={
          <Button onClick={() => setSheet({ kind: "edit", row: null })}>
            <Plus aria-hidden="true" className="size-4" />
            {t("providers.add")}
          </Button>
        }
      />
      <InfoBanner tone="info" title={t("providers.logNote")} />

      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("providers.empty")}</EmptyLine>
      ) : (
        <div className="space-y-5">
          {CHANNELS.filter((channel) => rows.some((row) => row.channel === channel)).map((channel) => (
            <section key={channel} className="space-y-2">
              <h2 className="flex items-center gap-2 type-body font-semibold text-fg">
                <RadioTower aria-hidden="true" className="size-4 text-fg-secondary" />
                {t(`channels.${channel}`)}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {rows
                  .filter((row) => row.channel === channel)
                  .map((row) => (
                    <li key={row.id} className="space-y-3 rounded-card border border-border bg-surface p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="type-label text-fg"><bdi>{row.display_name}</bdi></p>
                          {row.sender_id && <p className="type-caption text-fg-secondary">{t("providers.senderLine")} <bdi dir="ltr">{row.sender_id}</bdi></p>}
                        </div>
                        <Badge variant={row.is_active ? "success" : "neutral"}>{t(row.is_active ? "providers.active" : "providers.inactive")}</Badge>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant={row.has_credentials ? "info" : "neutral"}>{t(row.has_credentials ? "providers.hasCredentials" : "providers.noCredentials")}</Badge>
                        <Badge variant="neutral">{row.credit_balance === null || row.credit_balance === undefined ? t("providers.unlimited") : t("providers.balance", { amount: format(row.credit_balance) })}</Badge>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => setSheet({ kind: "edit", row })}>
                          <Pencil aria-hidden="true" className="size-4" />
                          {t("common.edit")}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setSheet({ kind: "credit", row })}>
                          <Coins aria-hidden="true" className="size-4" />
                          {t("providers.topUp")}
                        </Button>
                        {!row.is_active && (
                          <Button size="sm" onClick={() => setSheet({ kind: "activate", row })}>
                            <CheckCircle2 aria-hidden="true" className="size-4" />
                            {t("providers.activate")}
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {sheet?.kind === "edit" && <ProviderSheet provider={sheet.row} onClose={() => setSheet(null)} />}
      {sheet?.kind === "credit" && <CreditSheet provider={sheet.row} onClose={() => setSheet(null)} />}
      {sheet?.kind === "activate" && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t("providers.activateTitle", { name: sheet.row.display_name })}
          description={t("providers.activateHint", { channel: t(`channels.${sheet.row.channel}`) })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("providers.activate")}
          confirmLoadingLabel={t("common.working")}
          confirmVariant="primary"
          onConfirm={async () => {
            await activate.mutateAsync(sheet.row.id);
            toast.success(t("providers.activated"));
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}
