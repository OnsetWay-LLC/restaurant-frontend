import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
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
  PageHeader,
  Skeleton,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  Section,
} from "../menu/menu-ui";

import {
  CRM,
  useCrmSettings,
  useSaveCrmSettings,
  type CrmSettings,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import {
  settingsBody,
  settingsProblems,
  type SettingsValues,
} from "./crm-logic";

import {
  RecalculateButton,
} from "./SegmentsPage";

function valuesOf(data: CrmSettings): SettingsValues {
  return {
    retention_months: String(data.retention_months ?? ""),
    auto_anonymize: Boolean(data.auto_anonymize),
    consent_version: data.consent_version ?? "",
    consent_text: data.consent_text ?? "",
    health_active_days: String(data.health_active_days ?? ""),
    health_regular_days: String(data.health_regular_days ?? ""),
    health_at_risk_days: String(data.health_at_risk_days ?? ""),
  };
}

function SettingsForm({
  data,
}: {
  data: CrmSettings;
}) {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useCrmErrorToast();
  const canConfigure = useCan(CRM.settingsConfigure);
  const save = useSaveCrmSettings();
  const before = valuesOf(data);
  const [values, setValues] = useState<SettingsValues>(before);
  const [tried, setTried] = useState(false);
  const problems = settingsProblems(values);
  const body = settingsBody(values, before);
  const dirty = Object.keys(body).length > 0;
  const shown = (key: keyof SettingsValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const days = (key: "health_active_days" | "health_regular_days" | "health_at_risk_days") => (
    <FormField id={`crm-${key}`} label={t(`settings.${key}`)} description={t(`settings.${key}Hint`)} required error={shown(key)}>
      <Input id={`crm-${key}`} inputMode="numeric" dir="ltr" disabled={!canConfigure} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
    </FormField>
  );

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);

        if (Object.keys(problems).length || !dirty) return;

        void save
          .mutateAsync(body)
          .then(() => toast.success(t("settings.saved")))
          .catch(showError);
      }}
    >
      <LeavePageGuard when={dirty && canConfigure} />
      {!canConfigure && <InfoBanner tone="info" title={t("settings.readOnly")} />}

      <Section title={t("settings.health")} description={t("settings.healthHint")}>
        <div className="grid gap-4 sm:grid-cols-3">
          {days("health_active_days")}
          {days("health_regular_days")}
          {days("health_at_risk_days")}
        </div>
      </Section>

      <Section title={t("settings.consent")} description={t("settings.consentHint")}>
        <FormField id="crm-consent-version" label={t("settings.consent_version")} description={t("settings.consent_versionHint")} error={shown("consent_version")}>
          <Input id="crm-consent-version" dir="ltr" maxLength={20} disabled={!canConfigure} value={values.consent_version} onChange={(event) => setValues({ ...values, consent_version: event.target.value })} />
        </FormField>
        <FormField id="crm-consent-text" label={t("settings.consent_text")} description={t("settings.consent_textHint")} error={shown("consent_text")}>
          <Textarea id="crm-consent-text" rows={6} maxLength={4000} disabled={!canConfigure} value={values.consent_text} onChange={(event) => setValues({ ...values, consent_text: event.target.value })} />
        </FormField>
      </Section>

      <Section title={t("settings.retention")} description={t("settings.retentionHint")}>
        <FormField id="crm-retention" label={t("settings.retention_months")} required error={shown("retention_months")}>
          <Input id="crm-retention" inputMode="numeric" dir="ltr" disabled={!canConfigure} value={values.retention_months} onChange={(event) => setValues({ ...values, retention_months: event.target.value })} />
        </FormField>
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("settings.auto_anonymize")}
            <span className="block type-caption text-fg-secondary">{t("settings.auto_anonymizeHint")}</span>
          </span>
          <Switch checked={values.auto_anonymize} disabled={!canConfigure} onCheckedChange={(auto_anonymize) => setValues({ ...values, auto_anonymize })} />
        </label>
        {values.auto_anonymize && <InfoBanner tone="warning" title={t("settings.autoWarning")} />}
      </Section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-caption text-fg-secondary">{data.updated_at ? t("settings.updatedAt", { date: formatDateTime(data.updated_at, language) }) : null}</p>
        {canConfigure && (
          <Button type="submit" disabled={!dirty || save.isPending}>
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        )}
      </div>
    </form>
  );
}

/*
 * ==========================================
 * CRM SETTINGS — /crm/settings (C2 §14)
 * ==========================================
 *
 * Health thresholds, the consent text shown to
 * new customers, and how long data is kept.
 */
export function CrmSettingsPage() {
  const { t } = useTranslation("restaurant/crm");
  const canRecalc = useCan(CRM.segmentManage);
  const query = useCrmSettings();

  return (
    <section className="space-y-5">
      <PageHeader title={t("settings.title")} description={t("settings.description")} actions={canRecalc ? <RecalculateButton /> : undefined} />
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <SettingsForm key={query.data.updated_at ?? "settings"} data={query.data} />
      )}
    </section>
  );
}
