import {
  useMemo,
  useState,
} from "react";

import {
  CheckCircle2,
  CreditCard,
  FlaskConical,
  KeyRound,
  Pencil,
  Plus,
  Power,
  Trash2,
} from "lucide-react";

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
  Button,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  PasswordInput,
  SegmentedControl,
  Select,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  PAY,
  useBranchName,
  useConfigs,
  useDeleteConfig,
  useProviders,
  useSaveConfig,
  useTestConfig,
  useToggleConfig,
} from "./payments-api";

import {
  CAPTURE_METHODS,
  CONFIG_MODES,
  SECRET_FIELDS,
  configBlocker,
  configBody,
  configEnabled,
  configProblems,
  configResetsTest,
  configValues,
  credentialFieldNames,
  isMockProvider,
  type ConfigField,
  type ConfigValues,
} from "./payments.logic";

import type {
  PaymentProvider,
  ProviderConfig,
} from "./payments-types";

import {
  BranchSelect,
  CopyField,
  Fact,
  ToneBadge,
} from "./payments-ui";

function ConfigSheet({
  config,
  providers,
  onClose,
}: {
  config: ProviderConfig | null;
  providers: PaymentProvider[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const save = useSaveConfig();
  const [values, setValues] = useState<ConfigValues>(() => configValues(config));
  const [tried, setTried] = useState(false);
  const provider = providers.find((row) => row.code === values.provider_code);
  const fields = credentialFieldNames(provider?.credential_fields);
  const secretFields = SECRET_FIELDS.filter((field) => fields.includes(field));
  const problems = configProblems(values, fields);
  const body = configBody(values, config);
  const set = (patch: Partial<ConfigValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: ConfigField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const stored = (field: (typeof SECRET_FIELDS)[number]) => {
    if (!config) return null;
    if (field === "secret_key") return config.has_secret_key ? t("providers.storedHint", { hint: config.secret_key_hint ?? "••••" }) : null;
    if (field === "webhook_secret") return config.has_webhook_secret ? t("providers.storedNoHint") : null;

    return config.publishable_key ? t("providers.storedNoHint") : null;
  };

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(config ? "providers.edit" : "providers.add")}
      description={t("providers.addHint")}
      submitLabel={t(config ? "common.save" : "providers.create")}
      isSubmitting={save.isPending}
      isDirty={Object.keys(body).length > 0 && (!config || JSON.stringify(values) !== JSON.stringify(configValues(config)))}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        if (config && !Object.keys(body).length) {
          onClose();

          return;
        }

        try {
          await save.mutateAsync({ id: config?.id, body });
          toast.success(t("providers.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="cfg-provider" label={t("common.provider")} required error={error("provider_code")} description={config ? t("providers.providerLocked") : undefined}>
        <Select
          aria-label={t("common.provider")}
          dir={i18n.dir()}
          value={values.provider_code}
          disabled={Boolean(config)}
          isInvalid={Boolean(error("provider_code"))}
          placeholder={t("common.chooseProvider")}
          onValueChange={(code) => set({ provider_code: code, secret_key: "", webhook_secret: "", publishable_key: "" })}
          options={providers.map((row) => ({ value: row.code, label: isMockProvider(row.code) ? t("providers.mockLabel") : row.label }))}
        />
      </FormField>
      {isMockProvider(values.provider_code) && <InfoBanner tone="info" title={t("providers.mockTitle")} description={t("providers.mockHint")} />}
      <FormField id="cfg-name" label={t("providers.displayName")} description={t("providers.displayNameHint")} required error={error("display_name")}>
        <Input id="cfg-name" maxLength={100} value={values.display_name} onChange={(event) => set({ display_name: event.target.value })} />
      </FormField>
      <FormField id="cfg-branch" label={t("common.branch")} description={t("providers.branchHint")}>
        <BranchSelect value={values.branch_id} onChange={(id) => set({ branch_id: id })} withAll />
      </FormField>
      <FormField id="cfg-mode" label={t("providers.mode")} description={t("providers.modeHint")}>
        <SegmentedControl aria-label={t("providers.mode")} dir={i18n.dir()} value={values.mode} onValueChange={(mode) => set({ mode: mode as ConfigValues["mode"] })} options={CONFIG_MODES.map((mode) => ({ value: mode, label: t(`providers.modes.${mode}`) }))} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="cfg-currency" label={t("providers.defaultCurrency")} description={t("providers.defaultCurrencyHint")} error={error("default_currency")}>
          <Input id="cfg-currency" dir="ltr" maxLength={3} placeholder="JOD" value={values.default_currency} onChange={(event) => set({ default_currency: event.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} />
        </FormField>
        <FormField id="cfg-capture" label={t("providers.captureMethod")} description={t("providers.captureMethodHint")}>
          <Select aria-label={t("providers.captureMethod")} dir={i18n.dir()} value={values.capture_method} onValueChange={(value) => set({ capture_method: value as ConfigValues["capture_method"] })} options={CAPTURE_METHODS.map((value) => ({ value, label: t(`providers.capture.${value}`) }))} />
        </FormField>
      </div>
      {secretFields.length > 0 && (
        <div className="space-y-4 rounded-card border border-border p-4">
          <div className="flex items-center gap-2 type-body-sm font-semibold text-fg">
            <KeyRound aria-hidden="true" className="size-4" />
            {t("providers.keysTitle")}
          </div>
          <p className="type-caption text-fg-secondary">{t("providers.keysHint")}</p>
          {secretFields.map((field) => (
            <FormField key={field} id={`cfg-${field}`} label={t(`providers.fields.${field}`)} description={stored(field) ?? t(`providers.fieldHints.${field}`)} error={error(field)}>
              <PasswordInput
                id={`cfg-${field}`}
                autoComplete="new-password"
                spellCheck={false}
                showLabel={t("common.show")}
                hideLabel={t("common.hide")}
                placeholder={stored(field) ? t("providers.keepPlaceholder") : ""}
                value={values[field]}
                onChange={(event) => set({ [field]: event.target.value.trim() } as Partial<ConfigValues>)}
              />
            </FormField>
          ))}
        </div>
      )}
      {config && configResetsTest(body) && <InfoBanner tone="warning" title={t("providers.resetTitle")} description={t("providers.resetHint")} />}
      {config?.webhook_path && !isMockProvider(config.provider_code) && (
        <FormField id="cfg-webhook" label={t("providers.webhookPath")} description={t("providers.webhookPathHint")}>
          <CopyField value={config.webhook_path} />
        </FormField>
      )}
    </FormSheet>
  );
}

function ConfigCard({
  config,
  providerLabel,
  canManage,
  onEdit,
  onDelete,
}: {
  config: ProviderConfig;
  providerLabel: string;
  canManage: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const branchName = useBranchName();
  const test = useTestConfig();
  const toggle = useToggleConfig();
  const enabled = configEnabled(config);
  const blocker = configBlocker(config);
  const mock = isMockProvider(config.provider_code);

  const runTest = async () => {
    try {
      const result = await test.mutateAsync(config.id);

      if (result?.ok) toast.success(t("providers.testOk"));
      else toast.error(result?.message ? t("providers.testFailedWith", { message: result.message }) : t("providers.testFailed"));
    } catch (failure) {
      showError(failure);
    }
  };

  const runToggle = async () => {
    try {
      await toggle.mutateAsync({ id: config.id, enable: !enabled });
      toast.success(t(enabled ? "providers.disabledToast" : "providers.enabledToast"));
    } catch (failure) {
      showError(failure);
    }
  };

  return (
    <article className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="type-body font-semibold text-fg"><bdi>{config.display_name}</bdi></h2>
          <p className="type-caption text-fg-secondary"><bdi>{providerLabel}</bdi></p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <ToneBadge tone={config.mode === "live" ? "primary" : "neutral"}>{t(`providers.modes.${config.mode}`, { defaultValue: "—" })}</ToneBadge>
          <ToneBadge tone={enabled ? "success" : blocker ? "warning" : "neutral"}>{t(enabled ? "common.enabled" : blocker ? "providers.locked" : "common.disabled")}</ToneBadge>
        </div>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        <Fact label={t("common.branch")} value={<bdi>{branchName(config.branch_id, t("common.allBranches"))}</bdi>} />
        <Fact label={t("providers.defaultCurrency")} value={config.default_currency ? <bdi dir="ltr">{config.default_currency}</bdi> : "—"} />
        {!mock && (
          <Fact
            label={t("providers.fields.secret_key")}
            value={config.has_secret_key ? <span>{t("providers.keySet")} <bdi dir="ltr" className="font-mono">••••{config.secret_key_hint ?? ""}</bdi></span> : <span className="text-warning">{t("providers.keyMissing")}</span>}
          />
        )}
        {!mock && <Fact label={t("providers.fields.webhook_secret")} value={t(config.has_webhook_secret ? "providers.keySet" : "providers.keyNotSet")} />}
        <Fact
          label={t("providers.lastTest")}
          value={
            config.last_test_at ? (
              <span className={config.last_test_ok ? "text-success" : "text-danger"}>
                {t(config.last_test_ok ? "providers.testPassed" : "providers.testNotPassed")} · {formatDateTime(config.last_test_at, language)}
              </span>
            ) : (
              t("providers.neverTested")
            )
          }
        />
        <Fact label={t("providers.captureMethod")} value={config.capture_method ? t(`providers.capture.${config.capture_method}`, { defaultValue: "—" }) : "—"} />
      </dl>
      {config.last_test_ok === false && config.last_test_message && <p className="type-caption text-danger"><bdi>{config.last_test_message}</bdi></p>}
      {!enabled && blocker && <InfoBanner tone="warning" title={t(`providers.blocker.${blocker}`)} />}
      {canManage && (
        <div className="mt-auto flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Pencil aria-hidden="true" className="size-4" />
            {t("common.edit")}
          </Button>
          <Button variant="outline" size="sm" disabled={test.isPending || (!mock && !config.has_secret_key)} onClick={() => void runTest()}>
            <FlaskConical aria-hidden="true" className="size-4" />
            {t(test.isPending ? "providers.testing" : "providers.test")}
          </Button>
          <Button variant={enabled ? "outline" : "primary"} size="sm" disabled={toggle.isPending || (!enabled && Boolean(blocker))} onClick={() => void runToggle()}>
            {enabled ? <Power aria-hidden="true" className="size-4" /> : <CheckCircle2 aria-hidden="true" className="size-4" />}
            {t(enabled ? "providers.disable" : "providers.enable")}
          </Button>
          <Button variant="ghost" size="sm" onClick={onDelete}>
            <Trash2 aria-hidden="true" className="size-4" />
            {t("common.delete")}
          </Button>
        </div>
      )}
    </article>
  );
}

/*
 * ==========================================
 * CARD PAYMENT PROVIDERS — /payments/providers (N1_PAY §4)
 * ==========================================
 *
 * Stripe (or the simulator) per restaurant or
 * branch. Keys are write-only: only "set" and
 * the last 4 characters come back.
 */
export function ProvidersPage() {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const canManage = useCan(PAY.providerManage);
  const providers = useProviders();
  const query = useConfigs();
  const remove = useDeleteConfig();
  const [editing, setEditing] = useState<ProviderConfig | "new" | null>(null);
  const [deleting, setDeleting] = useState<ProviderConfig | null>(null);
  const rows = query.data ?? [];
  const labels = useMemo(() => new Map((providers.data ?? []).map((row) => [row.code, isMockProvider(row.code) ? t("providers.mockLabel") : row.label])), [providers.data, t]);

  return (
    <>
      <ListPageTemplate
        title={t("providers.title")}
        description={t("providers.description")}
        total={rows.length}
        primaryAction={
          canManage ? (
            <Button disabled={!providers.data?.length} onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("providers.add")}
            </Button>
          ) : undefined
        }
        summary={<InfoBanner tone="neutral" icon={<KeyRound />} title={t("providers.lockedBannerTitle")} description={t("providers.lockedBannerHint")} />}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={rows.length === 0}
        empty={{ icon: <CreditCard aria-hidden="true" className="size-6" />, title: t("providers.empty"), description: t("providers.emptyHint") }}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map((row) => (
            <ConfigCard key={row.id} config={row} providerLabel={labels.get(row.provider_code) ?? t("providers.unknownProvider")} canManage={canManage} onEdit={() => setEditing(row)} onDelete={() => setDeleting(row)} />
          ))}
        </div>
      </ListPageTemplate>

      {editing && <ConfigSheet config={editing === "new" ? null : editing} providers={providers.data ?? []} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          title={t("providers.deleteTitle")}
          description={t("providers.deleteHint", { name: deleting.display_name })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.deleting")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("providers.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
