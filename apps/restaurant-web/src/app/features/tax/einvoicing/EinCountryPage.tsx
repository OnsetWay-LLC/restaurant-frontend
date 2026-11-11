import {
  useState,
} from "react";

import {
  ExternalLink,
  FlaskConical,
  KeyRound,
  PlugZap,
} from "lucide-react";

import {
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
  Button,
  FormField,
  InfoBanner,
  Input,
  PasswordInput,
  SectionCard,
  SegmentedControl,
  Select,
  StatusBadge,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  useCountryName,
} from "../components/use-country-name";

import {
  EIN_DOC,
} from "./ein-documents";

import {
  TAG_TONE,
  endpointPlaceholder,
  fieldErrors,
  fieldId,
  formValues,
  isEmptyBody,
  isEndpointField,
  isMock,
  legalDate,
  missingRequired,
  localList,
  localText,
  serverList,
  serverOption,
  serverText,
  optionLabel,
  optionValue,
  pickEndpoints,
  settingsBody,
  type EinEndpoints,
  type EinSettings,
  type FieldSpec,
  type FormValues,
  type TestResult,
} from "./ein-settings";

import {
  useEinCountry,
  useEinSettings,
  useSaveEinSettings,
  useTestConnection,
} from "./ein.api";

import {
  EinCountryStatusBadge,
} from "./EinCountriesPage";

import {
  SaOnboarding,
} from "./SaOnboarding";

/*
 * ==========================================
 * E-INVOICING — ONE COUNTRY — /tax/einvoicing/countries/:countryCode
 * ==========================================
 *
 * EIN §2–§3: what the owner prepares outside
 * the system, the legal dates (with how sure
 * each is), and the settings form drawn from
 * the fields the server lists. Saved secrets
 * are never shown — only that they're set.
 */
const NONE = "__none__";

/*
 * The server's English texts for this country
 * in the reader's language (ein-settings.ts).
 */
function useServerText(country: string) {
  const { t } = useTranslation("restaurant/tax");
  const { t: english } = useTranslation("restaurant/tax", { lng: "en" });
  const pick = (translate: typeof t) => (key: string) => translate(`einServer.${country}.${key}`, { defaultValue: "" }) || undefined;
  const en = pick(english);
  const local = pick(t);

  return {
    text: (key: string, sent: string) => serverText(en, local, key, sent),
    list: (key: string, sent: readonly string[]) => serverList(en, local, key, sent),
    option: (field: string, value: string) => serverOption(local, `options.${field}.${value}`, value),
  };
}

function SettingField({
  spec,
  values,
  settings,
  endpoints,
  disabled,
  error,
  onChange,
}: {
  spec: FieldSpec;
  values: FormValues;
  settings: EinSettings;
  endpoints: EinEndpoints | null;
  disabled: boolean;
  error?: string;
  onChange: (next: FormValues) => void;
}) {
  const { t } = useTranslation("restaurant/tax");
  const id = `ein-${fieldId(spec).replace(/\./g, "-")}`;
  const language = i18n.resolvedLanguage ?? "en";
  const server = useServerText(settings.country_code);
  const label = localText(spec.label_i18n, language, server.text(`fields.${spec.key}.label`, spec.label));
  const help = spec.help ? localText(spec.help_i18n, language, server.text(`fields.${spec.key}.help`, spec.help)) : null;

  if (spec.location === "credentials") {
    const saved = settings.credentials?.find((row) => row.key === spec.key);
    const clearing = Boolean(values.clear[spec.key]);
    const typed = values.credentials[spec.key] ?? "";
    const status = saved?.set
      ? clearing
        ? t("einSettings.secret.willRemove")
        : t("einSettings.secret.saved", { mask: saved.masked ?? "••••" })
      : t("einSettings.secret.notSet");

    return (
      <FormField id={id} label={label} required={Boolean(spec.required)} error={error} description={[help, status].filter(Boolean).join(" · ")}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <PasswordInput
            id={id}
            dir="ltr"
            autoComplete="new-password"
            className="flex-1"
            disabled={disabled}
            placeholder={saved?.set ? t("einSettings.secret.keepPlaceholder") : undefined}
            showLabel={t("einSettings.secret.show")}
            hideLabel={t("einSettings.secret.hide")}
            value={typed}
            onChange={(event) => onChange({ ...values, credentials: { ...values.credentials, [spec.key]: event.target.value }, clear: { ...values.clear, [spec.key]: false } })}
          />
          {saved?.set && !disabled && (
            <Button
              type="button"
              size="sm"
              variant={clearing ? "outline" : "ghost"}
              onClick={() => onChange({ ...values, credentials: { ...values.credentials, [spec.key]: "" }, clear: { ...values.clear, [spec.key]: !clearing } })}
            >
              {clearing ? t("einSettings.secret.undoRemove") : t("einSettings.secret.remove")}
            </Button>
          )}
        </div>
      </FormField>
    );
  }

  const value = values.config[spec.key];
  const set = (next: string | boolean) => onChange({ ...values, config: { ...values.config, [spec.key]: next } });

  if (spec.type === "boolean") {
    return (
      <div className="space-y-1">
        <label htmlFor={id} className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {label}
            {help && <span className="block type-caption text-fg-secondary">{help}</span>}
          </span>
          <Switch id={id} disabled={disabled} checked={value === true} onCheckedChange={(checked) => set(checked)} />
        </label>
        {error && <p className="whitespace-pre-line type-caption text-danger">{error}</p>}
      </div>
    );
  }

  if (spec.type === "select") {
    const options = spec.options ?? [];

    return (
      <FormField id={id} label={label} required={Boolean(spec.required)} error={error} description={help ?? undefined}>
        <Select
          aria-label={label}
          dir={i18n.dir()}
          disabled={disabled}
          value={String(value ?? "") || NONE}
          onValueChange={(next) => set(next === NONE ? "" : next)}
          options={[...(spec.required ? [] : [{ value: NONE, label: t("einSettings.notChosen") }]), ...options.map((option) => ({ value: optionValue(option), label: typeof option === "object" && option !== null && (option.label_i18n || option.label) ? optionLabel(option, language) : server.option(spec.key, optionValue(option)) }))]}
        />
      </FormField>
    );
  }

  const endpoint = isEndpointField(spec) ? endpoints : null;
  const effective = endpoint?.effective?.trim();

  return (
    <FormField id={id} label={label} required={Boolean(spec.required)} error={error} description={help ?? undefined}>
      <div className="space-y-1">
        <Input id={id} dir="ltr" disabled={disabled} inputMode={spec.type === "number" ? "decimal" : undefined} placeholder={endpoint ? endpointPlaceholder(endpoint, values.environment, spec.default) : typeof spec.default === "string" || typeof spec.default === "number" ? String(spec.default) : undefined} value={String(value ?? "")} onChange={(event) => set(event.target.value)} />
        {effective && (
          <p className="flex flex-wrap items-center gap-2 type-caption text-fg-secondary">
            <span>{t("einSettings.endpoint.inUse")}</span>
            <bdi dir="ltr" className="min-w-0 break-all text-fg">{effective}</bdi>
            <StatusBadge status={endpoint?.overridden ? "warning" : "info"}>{t(endpoint?.overridden ? "einSettings.endpoint.custom" : "einSettings.endpoint.official")}</StatusBadge>
          </p>
        )}
      </div>
    </FormField>
  );
}

function SettingsForm({ settings, endpoints, canConfigure }: { settings: EinSettings; endpoints: EinEndpoints | null; canConfigure: boolean }) {
  const { t } = useTranslation("restaurant/tax");
  const save = useSaveEinSettings(settings.country_code);
  const showError = useErrorToast();
  const [values, setValues] = useState<FormValues>(() => formValues(settings));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const specs = [...(settings.config_fields ?? []), ...(settings.credential_fields ?? [])];
  const body = settingsBody(settings, values);
  const ready = settings.status === "implemented";
  const missing = values.enabled && tried ? missingRequired(settings, values) : [];
  const disabled = !canConfigure || save.isPending;

  const submit = async () => {
    setTried(true);
    setNotice(null);

    if (isEmptyBody(body)) return;
    if (values.enabled && missingRequired(settings, values).length) return;

    try {
      const saved = await save.mutateAsync(body);

      setErrors({});
      setTried(false);
      setValues(formValues(saved ?? settings));
      toast.success(t("einSettings.saved"));
    } catch (error) {
      const apiError = toApiError(error);

      if (apiError.code === "EIN_SETTINGS_INVALID" && Array.isArray(apiError.data.errors)) {
        setErrors(fieldErrors(apiError.data.errors, specs));

        return;
      }

      if (apiError.code === "EIN_COUNTRY_NOT_IMPLEMENTED" && typeof apiError.data.message === "string") {
        setNotice(apiError.data.message);

        return;
      }

      showError(error);
    }
  };

  const errorOf = (spec: FieldSpec) => errors[fieldId(spec)] ?? (missing.includes(fieldId(spec)) ? t("einSettings.required") : undefined);

  return (
    <SectionCard title={t("einSettings.form.title")} icon={<KeyRound aria-hidden="true" className="size-4" />}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {!canConfigure && <InfoBanner tone="neutral" title={t("einSettings.readOnly")} />}
        {!ready && <InfoBanner tone="warning" title={t("einSettings.notImplemented")} description={t("einSettings.notImplementedHint")} />}
        {notice && <InfoBanner tone="danger" title={t("einSettings.cannotEnable")} description={<bdi>{notice}</bdi>} />}
        {errors[""] && <InfoBanner tone="danger" title={t("einSettings.fixErrors")} description={<span className="whitespace-pre-line"><bdi>{errors[""]}</bdi></span>} />}
        <label htmlFor="ein-enabled" className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            <span className="font-semibold">{t("einSettings.form.enabled")}</span>
            <span className="block type-caption text-fg-secondary">{t(settings.enabled_at ? "einSettings.form.enabledSince" : "einSettings.form.enabledHint", { time: settings.enabled_at ? formatDateTime(settings.enabled_at, i18n.resolvedLanguage ?? "en") : "" })}</span>
          </span>
          <Switch id="ein-enabled" disabled={disabled || (!ready && !values.enabled)} checked={values.enabled} onCheckedChange={(checked) => setValues({ ...values, enabled: checked })} />
        </label>
        <FormField id="ein-environment" label={t("einSettings.form.environment")} description={t(`einSettings.environmentHint.${values.environment}`)}>
          <SegmentedControl
            aria-label={t("einSettings.form.environment")}
            disabled={disabled}
            value={values.environment}
            onValueChange={(next) => setValues({ ...values, environment: next as FormValues["environment"] })}
            options={[{ value: "sandbox", label: t("einSettings.environment.sandbox") }, { value: "production", label: t("einSettings.environment.production") }]}
          />
        </FormField>
        {(settings.config_fields ?? []).length > 0 && (
          <div className="space-y-4">
            <p className="type-label text-fg">{t("einSettings.form.config")}</p>
            <div className="grid gap-4 md:grid-cols-2">
              {(settings.config_fields ?? []).map((spec) => (
                <SettingField key={fieldId(spec)} spec={spec} values={values} settings={settings} endpoints={endpoints} disabled={disabled} error={errorOf(spec)} onChange={setValues} />
              ))}
            </div>
          </div>
        )}
        {(settings.credential_fields ?? []).length > 0 && (
          <div className="space-y-4">
            <p className="type-label text-fg">{t("einSettings.form.credentials")}</p>
            <p className="type-caption text-fg-secondary">{t("einSettings.form.credentialsHint")}</p>
            <div className="grid gap-4 md:grid-cols-2">
              {(settings.credential_fields ?? []).map((spec) => (
                <SettingField key={fieldId(spec)} spec={spec} values={values} settings={settings} endpoints={endpoints} disabled={disabled} error={errorOf(spec)} onChange={setValues} />
              ))}
            </div>
          </div>
        )}
        {canConfigure && (
          <div className="flex flex-wrap items-center justify-end gap-3">
            {tried && isEmptyBody(body) && <span className="type-caption text-fg-secondary">{t("einSettings.nothingChanged")}</span>}
            <Button type="submit" isLoading={save.isPending}>{t("einSettings.save")}</Button>
          </div>
        )}
      </form>
    </SectionCard>
  );
}

function TestCard({ code }: { code: string }) {
  const { t } = useTranslation("restaurant/tax");
  const test = useTestConnection(code);
  const showError = useErrorToast();
  const [result, setResult] = useState<TestResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const detailErrors = Array.isArray(result?.details?.errors) ? (result?.details?.errors as unknown[]) : [];

  return (
    <SectionCard title={t("einSettings.test.title")} icon={<PlugZap aria-hidden="true" className="size-4" />}>
      <div className="space-y-3">
        <p className="type-body-sm text-fg-secondary">{t("einSettings.test.hint")}</p>
        <Button
          variant="outline"
          isLoading={test.isPending}
          onClick={() => {
            setNotice(null);
            void test
              .mutateAsync()
              .then(setResult)
              .catch((error: unknown) => {
                const apiError = toApiError(error);

                if (apiError.code === "EIN_COUNTRY_NOT_IMPLEMENTED" && typeof apiError.data.message === "string") setNotice(apiError.data.message);
                else showError(error);
              });
          }}
        >
          {t("einSettings.test.run")}
        </Button>
        {notice && <InfoBanner tone="warning" title={t("einSettings.cannotTest")} description={<bdi>{notice}</bdi>} />}
        {result && (
          <InfoBanner
            tone={result.ok ? "success" : "danger"}
            title={t(result.ok ? "einSettings.test.ok" : "einSettings.test.failed")}
            description={
              <span className="space-y-1">
                {result.message && <span className="block"><bdi>{result.message}</bdi></span>}
                {detailErrors.map((row, index) => {
                  const box = (row && typeof row === "object" ? row : {}) as { message?: unknown };

                  return typeof box.message === "string" ? <span key={index} className="block"><bdi>{box.message}</bdi></span> : null;
                })}
              </span>
            }
          />
        )}
      </div>
    </SectionCard>
  );
}

function AboutCard({ settings }: { settings: EinSettings }) {
  const { t } = useTranslation("restaurant/tax");
  const language = i18n.resolvedLanguage ?? "en";
  const server = useServerText(settings.country_code);
  const prepare = settings.required_from_restaurant_i18n ? localList(settings.required_from_restaurant_i18n, language, settings.required_from_restaurant) : server.list("prepare", settings.required_from_restaurant ?? []);
  const dates = settings.legal_dates_i18n ? localList(settings.legal_dates_i18n, language, settings.legal_dates) : server.list("dates", settings.legal_dates ?? []);
  const notes = settings.notes_i18n ? localList(settings.notes_i18n, language, settings.notes) : server.list("notes", settings.notes ?? []);
  const links = settings.docs_urls ?? [];

  return (
    <SectionCard title={t("einSettings.about.title")}>
      <div className="space-y-5">
        <p className="type-body-sm text-fg">{t(`einSettings.model.${settings.integration_model}`, { defaultValue: t("einSettings.model.other") })}</p>
        {prepare.length > 0 && (
          <div className="space-y-2">
            <p className="type-label text-fg">{t("einSettings.about.prepare")}</p>
            <ul className="list-disc space-y-1 ps-5 type-body-sm text-fg-secondary">
              {prepare.map((line, index) => <li key={index}><bdi>{line}</bdi></li>)}
            </ul>
          </div>
        )}
        {dates.length > 0 && (
          <div className="space-y-2">
            <p className="type-label text-fg">{t("einSettings.about.dates")}</p>
            <ul className="space-y-2">
              {dates.map((line, index) => {
                const { text, tag } = legalDate(line);

                return (
                  <li key={index} className="flex flex-wrap items-start gap-2 type-body-sm text-fg-secondary">
                    <bdi className="min-w-0 flex-1">{text}</bdi>
                    {tag && <StatusBadge status={TAG_TONE[tag]}>{t(`einSettings.tags.${tag}`)}</StatusBadge>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {notes.length > 0 && (
          <div className="space-y-2">
            <p className="type-label text-fg">{t("einSettings.about.notes")}</p>
            <ul className="list-disc space-y-1 ps-5 type-body-sm text-fg-secondary">
              {notes.map((line, index) => <li key={index}><bdi>{line}</bdi></li>)}
            </ul>
          </div>
        )}
        {links.length > 0 && (
          <div className="space-y-2">
            <p className="type-label text-fg">{t("einSettings.about.docs")}</p>
            <ul className="space-y-1">
              {links.map((url) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noreferrer noopener" className="inline-flex max-w-full items-center gap-1 type-body-sm text-brand-primary underline-offset-4 hover:underline">
                    <bdi dir="ltr" className="truncate">{url}</bdi>
                    <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </SectionCard>
  );
}

export function EinCountryPage() {
  const { t } = useTranslation("restaurant/tax");
  const { countryCode = "" } = useParams();
  const code = countryCode.toUpperCase();
  const countryName = useCountryName();
  const canConfigure = useCan(EIN_DOC.settingsConfigure);
  const query = useEinSettings(/^[A-Z]{2}$/.test(code) ? code : undefined);
  const country = useEinCountry(/^[A-Z]{2}$/.test(code) ? code : undefined);
  const settings = query.data;
  const endpoints = pickEndpoints(settings, country.data);
  const apiError = query.isError ? toApiError(query.error) : null;
  const notFound = !/^[A-Z]{2}$/.test(code) || apiError?.status === 404 || apiError?.code === "EIN_COUNTRY_UNKNOWN";

  return (
    <DetailPageTemplate
      status={notFound ? "notFound" : query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      back={{ to: "/tax/einvoicing/countries", label: t("einSettings.back") }}
      tabsLabel={t("einSettings.title")}
      header={{
        title: countryName(code),
        subtitle: settings ? <bdi>{settings.display_name}</bdi> : undefined,
        status: settings ? <EinCountryStatusBadge country={settings} /> : undefined,
        badges: settings && isMock(settings) ? (
          <StatusBadge status="warning">
            <FlaskConical aria-hidden="true" className="me-1 inline size-3.5" />
            {t("einSettings.mock")}
          </StatusBadge>
        ) : undefined,
      }}
      notices={
        settings ? (
          <div className="space-y-3">
            {isMock(settings) && <InfoBanner tone="warning" title={t("einSettings.mockHint")} />}
            {code === "EG" && <InfoBanner tone="info" title={t("einSettings.eg.signerTitle")} description={t("einSettings.eg.signerHint")} />}
          </div>
        ) : undefined
      }
      tabs={[
        {
          value: "settings",
          label: t("einSettings.tabs.settings"),
          content: settings && (
            <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <div className="min-w-0 space-y-4">
                <SettingsForm key={settings.updated_at ?? "new"} settings={settings} endpoints={endpoints} canConfigure={canConfigure} />
                {code === "SA" && settings.status === "implemented" && <SaOnboarding canConfigure={canConfigure} />}
              </div>
              <div className="min-w-0 space-y-4">
                {canConfigure && settings.status === "implemented" && <TestCard code={code} />}
                <AboutCard settings={settings} />
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}
