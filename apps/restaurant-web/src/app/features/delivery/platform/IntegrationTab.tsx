import {
  useState,
} from "react";

import {
  AlertTriangle,
  Copy,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Percent,
  PlugZap,
  Power,
  ScanSearch,
  Settings2,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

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
  Collapsible,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  SectionCard,
  Select,
  Skeleton,
  StatusBadge,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  DLV_PLAT,
} from "../delivery-permissions";

import {
  COMMISSION_BASES,
  type Provider,
} from "../providers/providers.types";

import {
  adapterBody,
  adapterFormProblems,
  adapterFormValues,
  adapterLabel,
  endpointProblems,
  isAdapterCode,
  isEnabled,
  keysMissing,
  missingLabel,
  parseJson,
  parseJsonObject,
  pathMapProblems,
  type AdapterFormValues,
} from "./platform-logic";

import {
  JsonBlock,
} from "./platform-ui";

import {
  useAdapter,
  useAdapterDefaults,
  useInstallCommissionRule,
  useInstallStatementTemplate,
  usePreviewNormalize,
  useSaveAdapter,
  useSetAdapterEnabled,
  useTestConnection,
} from "./platform.queries";

import {
  ADAPTERS,
  AUTH_MODES,
  ENVIRONMENTS,
  VERIFY_MODES,
  type AdapterConfig,
} from "./platform.types";

/*
 * ==========================================
 * PLATFORM INTEGRATION (N5_DLV_PLAT §2)
 * ==========================================
 *
 * How the platform's webhooks are read and
 * how we call the platform back. Disabled
 * until fully set up; nothing is sent to the
 * platform while disabled. The keys live on
 * the Keys tab (write-only — never shown
 * here); without them the platform stays
 * locked.
 */
function useT() {
  return useTranslation("restaurant/delivery").t;
}

function Label({ value }: { value: { key: string } | { text: string } }) {
  const t = useT();

  return <>{"key" in value ? t(value.key) : value.text}</>;
}

function missingOf(error: unknown): string[] {
  const data = toApiError(error).data as { missing?: unknown; details?: { missing?: unknown } };
  const raw = data.missing ?? data.details?.missing;

  return Array.isArray(raw) ? raw.map(String) : [];
}

// ---------- status ----------
function StatusCard({
  provider,
  config,
  canConfigure,
  canManage,
}: {
  provider: Provider;
  config: AdapterConfig;
  canConfigure: boolean;
  canManage: boolean;
}) {
  const t = useT();
  const locale = i18n.resolvedLanguage ?? "en";
  const errorToast = useErrorToast();
  const [, setParams] = useSearchParams();
  const toggle = useSetAdapterEnabled(provider.id);
  const test = useTestConnection(provider.id);
  const [testPath, setTestPath] = useState("");
  const [blocked, setBlocked] = useState<string[] | null>(null);
  const [lastTest, setLastTest] = useState<{ ok: boolean; status: number | null; message: string | null } | null>(null);

  const enabled = isEnabled(config);
  const keys = keysMissing(config);
  const locked = keys.length > 0;
  const readiness = config.readiness;
  const shownTest = lastTest ?? (config.last_test_at ? { ok: Boolean(config.last_test_ok), status: config.last_test_http_status ?? null, message: config.last_test_message ?? null } : null);

  const openKeys = () =>
    setParams((current) => {
      const next = new URLSearchParams(current);

      next.set("tab", "credentials");

      return next;
    });

  return (
    <SectionCard
      icon={<PlugZap />}
      title={t("platform.integration.status")}
      actions={<StatusBadge status={enabled ? "active" : "inactive"}>{t(enabled ? "platform.integration.enabled" : "platform.integration.disabled")}</StatusBadge>}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info">
            <Label value={adapterLabel(config.adapter, config.display_name)} />
          </Badge>
          <Badge variant={config.environment === "production" ? "warning" : "neutral"}>{t(`platform.environments.${config.environment}`)}</Badge>
          {readiness && <Badge variant={readiness.ready ? "success" : "warning"}>{t(readiness.ready ? "platform.integration.ready" : "platform.integration.notReady")}</Badge>}
        </div>

        {readiness && !readiness.ready && readiness.missing.length > 0 && (
          <div className="space-y-1">
            <p className="type-caption font-semibold text-fg-secondary">{t("platform.integration.missingTitle")}</p>
            <ul className="flex flex-wrap gap-1.5">
              {readiness.missing.map((field) => (
                <li key={field}>
                  <Badge variant="neutral">
                    <Label value={missingLabel(field)} />
                  </Badge>
                </li>
              ))}
            </ul>
          </div>
        )}

        <ul className="grid gap-2 sm:grid-cols-2">
          {(["api_key", "webhook_secret"] as const).map((name) => {
            const set = !keys.includes(name);

            return (
              <li key={name} className="flex items-center gap-2 rounded-control border border-border px-3 py-2">
                <KeyRound aria-hidden="true" className="size-4 text-fg-muted" />
                <span className="min-w-0 flex-1 type-body-sm text-fg">{t(`credentials.${name}`)}</span>
                <Badge variant={set ? "success" : "danger"}>{t(set ? "platform.integration.keySet" : "platform.integration.keyNotSet")}</Badge>
              </li>
            );
          })}
        </ul>

        {locked && (
          <InfoBanner
            tone="warning"
            icon={<Lock />}
            title={t("platform.integration.lockedTitle")}
            description={t("platform.integration.lockedHint")}
            action={
              <Button size="sm" variant="outline" onClick={openKeys}>
                {t("platform.integration.openKeys")}
              </Button>
            }
          />
        )}

        {config.webhook_path && (
          <div className="space-y-1">
            <p className="type-caption font-semibold text-fg-secondary">{t("platform.integration.webhookPath")}</p>
            <div className="flex items-center gap-2">
              <bdi dir="ltr" className="min-w-0 flex-1 truncate rounded-control bg-surface-muted px-3 py-2 font-mono type-caption text-fg-secondary">
                {config.webhook_path}
              </bdi>
              <Button
                size="sm"
                variant="ghost"
                aria-label={t("platform.integration.copy")}
                onClick={() => {
                  void navigator.clipboard?.writeText(config.webhook_path ?? "").then(() => toast.success(t("platform.integration.copied")));
                }}
              >
                <Copy className="size-4" />
              </Button>
            </div>
            <p className="type-caption text-fg-muted">{t("platform.integration.webhookHint")}</p>
          </div>
        )}

        {blocked && (
          <InfoBanner
            tone="danger"
            icon={<AlertTriangle />}
            title={t("platform.integration.cantEnable")}
            description={
              blocked.length
                ? blocked
                    .map((field) => {
                      const label = missingLabel(field);

                      return "key" in label ? t(label.key) : label.text;
                    })
                    .join(i18n.dir() === "rtl" ? "، " : ", ")
                : undefined
            }
          />
        )}

        <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-end">
          {canConfigure && (
            <Button
              variant={enabled ? "outline" : "primary"}
              disabled={toggle.isPending || (!enabled && locked)}
              onClick={() => {
                setBlocked(null);
                toggle
                  .mutateAsync(!enabled)
                  .then(() => toast.success(t(enabled ? "platform.integration.disabledDone" : "platform.integration.enabledDone")))
                  .catch((error: unknown) => {
                    if (toApiError(error).code === "DLV_PLAT_NOT_CONFIGURED") setBlocked(missingOf(error));
                    else errorToast(error);
                  });
              }}
            >
              <Power className="size-4" />
              {t(enabled ? "platform.integration.disable" : "platform.integration.enable")}
            </Button>
          )}
          {canManage && (
            <>
              <FormField id="plat-test-path" label={t("platform.integration.testPath")} description={t("platform.integration.testPathHint")} className="sm:w-64">
                <Input id="plat-test-path" dir="ltr" autoComplete="off" placeholder="/" value={testPath} onChange={(event) => setTestPath(event.target.value)} />
              </FormField>
              <Button
                variant="outline"
                disabled={test.isPending || locked}
                onClick={() => {
                  test
                    .mutateAsync(testPath.trim() || undefined)
                    .then((result) => setLastTest({ ok: result.ok, status: result.http_status, message: result.message }))
                    .catch(errorToast);
                }}
              >
                <PlugZap className="size-4" />
                {test.isPending ? t("platform.integration.testing") : t("platform.integration.test")}
              </Button>
            </>
          )}
        </div>

        {shownTest && (
          <p className={`type-body-sm ${shownTest.ok ? "text-success" : "text-danger"}`} role="status">
            {t(shownTest.ok ? "platform.integration.testOk" : "platform.integration.testFailed")}
            {shownTest.status !== null && (
              <>
                {" · "}
                <bdi dir="ltr">HTTP {shownTest.status}</bdi>
              </>
            )}
            {shownTest.message && <span className="block type-caption text-fg-secondary">«{shownTest.message}»</span>}
            {!lastTest && config.last_test_at && <span className="block type-caption text-fg-muted">{formatDateTime(config.last_test_at, locale)}</span>}
          </p>
        )}
      </div>
    </SectionCard>
  );
}

// ---------- settings form ----------
function SettingsForm({
  provider,
  config,
  canConfigure,
}: {
  provider: Provider;
  config: AdapterConfig | null;
  canConfigure: boolean;
}) {
  const t = useT();
  const errorToast = useErrorToast();
  const save = useSaveAdapter(provider.id);
  const before = config ? adapterFormValues(config) : null;
  const [values, setValues] = useState<AdapterFormValues>(() => adapterFormValues(config));
  const [tried, setTried] = useState(false);
  const defaults = useAdapterDefaults(values.adapter);

  const problems = adapterFormProblems(values);
  const body = adapterBody(values, before);
  const dirty = Object.keys(body).length > 0;
  const shown = (key: keyof AdapterFormValues) => (tried && problems[key] ? t(`platform.form.errors.${problems[key]}`) : undefined);
  const set = <K extends keyof AdapterFormValues>(key: K, value: AdapterFormValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const disabled = !canConfigure;

  const pathMap = parseJsonObject(values.path_map);
  const endpoints = parseJsonObject(values.endpoints);
  const mapIssues = pathMap.ok ? pathMapProblems(pathMap.value) : [];
  const endpointIssues = endpoints.ok ? endpointProblems(endpoints.value) : [];
  const unverified = values.adapter && values.adapter !== "generic";
  const effectiveMap = config?.effective_path_map ?? defaults.data?.path_map;
  const effectiveEndpoints = config?.effective_endpoints ?? defaults.data?.endpoints;

  const text = (key: Exclude<keyof AdapterFormValues, "adapter" | "environment" | "auth_mode" | "verify_mode" | "menu_sync_enabled" | "path_map" | "endpoints">, extra?: { ltr?: boolean; numeric?: boolean; hint?: string }) => (
    <FormField id={`plat-${key}`} label={t(`platform.form.fields.${key}`)} description={extra?.hint} error={shown(key)}>
      <Input
        id={`plat-${key}`}
        dir={extra?.ltr ? "ltr" : undefined}
        inputMode={extra?.numeric ? "numeric" : undefined}
        autoComplete="off"
        disabled={disabled}
        value={values[key]}
        onChange={(event) => set(key, event.target.value)}
      />
    </FormField>
  );

  return (
    <SectionCard icon={<Settings2 />} title={t(config ? "platform.form.title" : "platform.form.setupTitle")}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          setTried(true);

          if (Object.keys(problems).length || !dirty) return;

          save
            .mutateAsync(body)
            .then(() => {
              setTried(false);
              toast.success(t(config ? "platform.form.saved" : "platform.form.created"));
            })
            .catch(errorToast);
        }}
      >
        {!config && <p className="type-body-sm text-fg-secondary">{t("platform.form.setupHint")}</p>}

        <div className="grid gap-4 md:grid-cols-2">
          <FormField id="plat-adapter" label={t("platform.form.fields.adapter")} description={config && isEnabled(config) ? t("platform.form.adapterChangeHint") : undefined} error={shown("adapter")}>
            <Select
              aria-label={t("platform.form.fields.adapter")}
              dir={i18n.dir()}
              disabled={disabled}
              value={values.adapter}
              placeholder={t("platform.form.pickAdapter")}
              onValueChange={(value) => {
                if (!isAdapterCode(value)) return;

                setValues((current) => ({ ...current, adapter: value }));
              }}
              options={ADAPTERS.map((code) => ({ value: code, label: t(`platform.adapters.${code}`) }))}
            />
          </FormField>
          {text("display_name", { hint: values.adapter === "custom_aggregator_1" ? t("platform.form.displayNameHint") : undefined })}
          <FormField id="plat-environment" label={t("platform.form.fields.environment")}>
            <Select
              aria-label={t("platform.form.fields.environment")}
              dir={i18n.dir()}
              disabled={disabled}
              value={values.environment}
              onValueChange={(value) => set("environment", value as AdapterFormValues["environment"])}
              options={ENVIRONMENTS.map((code) => ({ value: code, label: t(`platform.environments.${code}`) }))}
            />
          </FormField>
          {text("base_url", { ltr: true, hint: t("platform.form.baseUrlHint") })}
        </div>

        {unverified && (
          <InfoBanner tone="warning" icon={<AlertTriangle />} title={t("platform.form.unverifiedTitle")} description={t("platform.form.unverifiedHint")} />
        )}
        {defaults.data?.note && <p className="type-caption text-fg-muted">«{defaults.data.note}»</p>}

        <fieldset className="space-y-4">
          <legend className="type-body-sm font-semibold text-fg">{t("platform.form.outbound")}</legend>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField id="plat-auth" label={t("platform.form.fields.auth_mode")}>
              <Select
                aria-label={t("platform.form.fields.auth_mode")}
                dir={i18n.dir()}
                disabled={disabled}
                value={values.auth_mode}
                onValueChange={(value) => set("auth_mode", value as AdapterFormValues["auth_mode"])}
                options={AUTH_MODES.map((code) => ({ value: code, label: t(`platform.authModes.${code}`) }))}
              />
            </FormField>
            {values.auth_mode === "api_key_header" && text("api_key_header_name", { ltr: true })}
            {values.auth_mode === "oauth_client_credentials" && text("token_url", { ltr: true })}
            {values.auth_mode === "oauth_client_credentials" && text("client_id", { ltr: true })}
            {text("timeout_ms", { numeric: true, hint: t("platform.form.timeoutHint") })}
            {text("max_retries", { numeric: true, hint: t("platform.form.retriesHint") })}
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="type-body-sm font-semibold text-fg">{t("platform.form.inbound")}</legend>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField id="plat-verify" label={t("platform.form.fields.verify_mode")}>
              <Select
                aria-label={t("platform.form.fields.verify_mode")}
                dir={i18n.dir()}
                disabled={disabled}
                value={values.verify_mode}
                onValueChange={(value) => set("verify_mode", value as AdapterFormValues["verify_mode"])}
                options={VERIFY_MODES.map((code) => ({ value: code, label: t(`platform.verifyModes.${code}`) }))}
              />
            </FormField>
            {text("signature_header", { ltr: true, hint: defaults.data?.signature_header ? t("platform.form.defaultValue", { value: defaults.data.signature_header }) : undefined })}
            {text("event_id_path", { ltr: true, hint: t("platform.form.dotPathHint") })}
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="type-body-sm font-semibold text-fg">{t("platform.form.menuSync")}</legend>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex items-center gap-3 type-body-sm text-fg">
              <Switch checked={values.menu_sync_enabled} disabled={disabled} onCheckedChange={(on) => set("menu_sync_enabled", on)} />
              <span>
                {t("platform.form.fields.menu_sync_enabled")}
                <span className="block type-caption text-fg-secondary">{t("platform.form.menuSyncHint")}</span>
              </span>
            </label>
            {text("menu_sync_interval_minutes", { numeric: true, hint: t("platform.form.intervalHint") })}
          </div>
        </fieldset>

        <Collapsible title={t("platform.form.advanced")} meta={t("platform.form.advancedHint")}>
          <div className="space-y-5 pt-3">
            <FormField id="plat-path-map" label={t("platform.form.fields.path_map")} description={t("platform.form.pathMapHint")} error={shown("path_map")}>
              <Textarea id="plat-path-map" dir="ltr" rows={8} className="font-mono" disabled={disabled} value={values.path_map} placeholder="{}" onChange={(event) => set("path_map", event.target.value)} />
            </FormField>
            {mapIssues.length > 0 && (
              <ul className="space-y-0.5 type-caption text-danger">
                {mapIssues.map((issue) => (
                  <li key={issue.key}>
                    <bdi dir="ltr" className="font-mono">{issue.key}</bdi> — {t(`platform.form.mapIssue.${issue.kind}`)}
                  </li>
                ))}
              </ul>
            )}
            {effectiveMap && (
              <div className="space-y-1">
                <p className="type-caption font-semibold text-fg-secondary">{t(config ? "platform.form.effective" : "platform.form.defaults")}</p>
                <JsonBlock value={effectiveMap} />
              </div>
            )}
            <FormField id="plat-endpoints" label={t("platform.form.fields.endpoints")} description={t("platform.form.endpointsHint")} error={shown("endpoints")}>
              <Textarea id="plat-endpoints" dir="ltr" rows={8} className="font-mono" disabled={disabled} value={values.endpoints} placeholder="{}" onChange={(event) => set("endpoints", event.target.value)} />
            </FormField>
            {endpointIssues.length > 0 && (
              <ul className="space-y-0.5 type-caption text-danger">
                {endpointIssues.map((issue) => (
                  <li key={`${issue.key}-${issue.kind}`}>
                    <bdi dir="ltr" className="font-mono">{issue.key}</bdi> — {t(`platform.form.endpointIssue.${issue.kind}`)}
                  </li>
                ))}
              </ul>
            )}
            {effectiveEndpoints && (
              <div className="space-y-1">
                <p className="type-caption font-semibold text-fg-secondary">{t(config ? "platform.form.effective" : "platform.form.defaults")}</p>
                <JsonBlock value={effectiveEndpoints} />
              </div>
            )}
          </div>
        </Collapsible>

        {canConfigure ? (
          <div className="flex justify-end">
            <Button type="submit" disabled={save.isPending || !dirty} isLoading={save.isPending} loadingText={t("common.saving")}>
              {t(config ? "common.save" : "platform.form.create")}
            </Button>
          </div>
        ) : (
          <p className="type-caption text-fg-muted">{t("platform.noConfigurePermission")}</p>
        )}
      </form>
    </SectionCard>
  );
}

// ---------- preview & tools ----------
function PreviewCard({ providerId }: { providerId: string }) {
  const t = useT();
  const preview = usePreviewNormalize(providerId);
  const errorToast = useErrorToast();
  const [payload, setPayload] = useState("");
  const [result, setResult] = useState<{ ok: true; value: unknown } | { ok: false; message: string } | null>(null);
  const parsed = payload.trim() ? parseJson(payload) : null;

  return (
    <SectionCard icon={<ScanSearch />} title={t("platform.preview.title")}>
      <div className="space-y-3">
        <p className="type-body-sm text-fg-secondary">{t("platform.preview.hint")}</p>
        <FormField id="plat-preview" label={t("platform.preview.payload")} error={parsed && !parsed.ok ? t("platform.preview.badJson") : undefined}>
          <Textarea id="plat-preview" dir="ltr" rows={8} className="font-mono" value={payload} placeholder="{ }" onChange={(event) => setPayload(event.target.value)} />
        </FormField>
        <div className="flex justify-end">
          <Button
            variant="outline"
            disabled={!parsed?.ok || preview.isPending}
            onClick={() => {
              if (!parsed?.ok) return;

              setResult(null);
              preview
                .mutateAsync(parsed.value)
                .then((value) => setResult({ ok: true, value }))
                .catch((error: unknown) => {
                  if (toApiError(error).code === "DLV_WEBHOOK_PAYLOAD_INVALID") setResult({ ok: false, message: toApiError(error).message ?? "" });
                  else errorToast(error);
                });
            }}
          >
            {preview.isPending ? t("platform.preview.running") : t("platform.preview.run")}
          </Button>
        </div>
        {result?.ok && (
          <div className="space-y-1">
            <p className="type-caption font-semibold text-success">{t("platform.preview.result")}</p>
            <JsonBlock value={result.value} />
          </div>
        )}
        {result && !result.ok && (
          <InfoBanner tone="danger" icon={<AlertTriangle />} title={t("platform.preview.invalid")} description={result.message || undefined} />
        )}
      </div>
    </SectionCard>
  );
}

function ToolsCard({ provider }: { provider: Provider }) {
  const t = useT();
  const errorToast = useErrorToast();
  const template = useInstallStatementTemplate(provider.id);
  const rule = useInstallCommissionRule(provider.id);
  const [confirmTemplate, setConfirmTemplate] = useState(false);
  const [rate, setRate] = useState("");
  const [base, setBase] = useState("");
  const [from, setFrom] = useState("");
  const [tried, setTried] = useState(false);
  const rateNumber = Number(rate);
  const rateOk = rate.trim() !== "" && Number.isFinite(rateNumber) && rateNumber >= 0 && rateNumber <= 100;

  return (
    <SectionCard icon={<FileSpreadsheet />} title={t("platform.tools.title")}>
      <div className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="type-body-sm font-semibold text-fg">{t("platform.tools.template")}</p>
            <p className="type-caption text-fg-secondary">{t("platform.tools.templateHint")}</p>
          </div>
          <Button variant="outline" onClick={() => setConfirmTemplate(true)}>
            {t("platform.tools.install")}
          </Button>
        </div>

        <form
          noValidate
          className="space-y-3 border-t border-border pt-4"
          onSubmit={(event) => {
            event.preventDefault();
            setTried(true);

            if (!rateOk || !from) return;

            rule
              .mutateAsync({ rate_percent: rateNumber, commission_base: base || undefined, effective_from: from })
              .then(() => {
                setTried(false);
                setRate("");
                toast.success(t("platform.tools.ruleDone"));
              })
              .catch(errorToast);
          }}
        >
          <div>
            <p className="flex items-center gap-2 type-body-sm font-semibold text-fg">
              <Percent aria-hidden="true" className="size-4 text-brand-primary" />
              {t("platform.tools.rule")}
            </p>
            <p className="type-caption text-fg-secondary">{t("platform.tools.ruleHint")}</p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <FormField id="plat-rule-rate" label={t("platform.tools.rate")} required error={tried && !rateOk ? t("platform.tools.rateError") : undefined}>
              <Input id="plat-rule-rate" dir="ltr" inputMode="decimal" autoComplete="off" value={rate} onChange={(event) => setRate(event.target.value)} />
            </FormField>
            <FormField id="plat-rule-base" label={t("platform.tools.base")}>
              <Select
                aria-label={t("platform.tools.base")}
                dir={i18n.dir()}
                value={base}
                placeholder={t("platform.tools.baseDefault")}
                onValueChange={setBase}
                options={COMMISSION_BASES.map((code) => ({ value: code, label: t(`rules.base.${code}`) }))}
              />
            </FormField>
            <FormField id="plat-rule-from" label={t("platform.tools.from")} required error={tried && !from ? t("platform.tools.fromError") : undefined}>
              <Input id="plat-rule-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </FormField>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="outline" disabled={rule.isPending} isLoading={rule.isPending} loadingText={t("common.saving")}>
              {t("platform.tools.addRule")}
            </Button>
          </div>
        </form>
      </div>

      {confirmTemplate && (
        <ConfirmDialog
          open
          onOpenChange={setConfirmTemplate}
          title={t("platform.tools.templateTitle")}
          description={t("platform.tools.templateConfirm")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("platform.tools.install")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="primary"
          onConfirm={async () => {
            await template.mutateAsync();
            toast.success(t("platform.tools.templateDone"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </SectionCard>
  );
}

export function IntegrationTab({
  provider,
  live,
}: {
  provider: Provider;
  live: boolean;
}) {
  const t = useT();
  const canConfigure = useCan(DLV_PLAT.configure) && live;
  const canManage = useCan(DLV_PLAT.manage) && live;
  const query = useAdapter(provider.id);

  if (query.isPending) return <Skeleton className="h-72 w-full" />;

  if (query.isError) {
    return (
      <ErrorState
        title={t("platform.integration.error")}
        onRetry={() => {
          void query.refetch();
        }}
        retryLabel={t("common.retry")}
      />
    );
  }

  const config = query.data;

  return (
    <div className="space-y-5">
      {!config && !canConfigure && <EmptyState title={t("platform.integration.notSetUp")} description={t("platform.integration.notSetUpHint")} />}
      {config && <StatusCard provider={provider} config={config} canConfigure={canConfigure} canManage={canManage} />}
      {(config || canConfigure) && (
        <SettingsForm
          key={config ? `${config.adapter}-${JSON.stringify(config.path_map ?? {})}-${config.base_url ?? ""}-${config.timeout_ms}` : "new"}
          provider={provider}
          config={config}
          canConfigure={canConfigure}
        />
      )}
      {config && canConfigure && (
        <div className="grid gap-5 lg:grid-cols-2">
          <PreviewCard providerId={provider.id} />
          <ToolsCard provider={provider} />
        </div>
      )}
    </div>
  );
}
