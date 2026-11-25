import {
  useState,
} from "react";

import {
  Clock,
  Plus,
  X,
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
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  Section,
} from "../menu/menu-ui";

import {
  MKT,
  useMktSettings,
  useSaveMktSettings,
  useSendWindows,
  type MktSettings,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  CHANNELS,
  isOvernight,
  isRealDay,
  settingsBody,
  settingsProblems,
  type SettingsValues,
} from "./marketing-logic";

import {
  publicOrigin,
} from "../dining/dining-common";

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));

function valuesOf(data: MktSettings): SettingsValues {
  const costs = data.channel_costs ?? {};

  return {
    window_start: text(data.window_start).slice(0, 5),
    window_end: text(data.window_end).slice(0, 5),
    blocked_dates: Array.isArray(data.blocked_dates) ? data.blocked_dates.map((day) => String(day).slice(0, 10)) : [],
    freq_cap_count: text(data.freq_cap_count),
    freq_cap_hours: text(data.freq_cap_hours),
    default_throttle_per_minute: text(data.default_throttle_per_minute),
    attribution_window_days: text(data.attribution_window_days),
    consent_validity_months: text(data.consent_validity_months),
    cost_sms: text(costs.sms),
    cost_whatsapp: text(costs.whatsapp),
    cost_email: text(costs.email),
    cost_push: text(costs.push),
    unsubscribe_url_template: text(data.unsubscribe_url_template),
    click_url_template: text(data.click_url_template),
    token_ttl_days: text(data.token_ttl_days),
  };
}

/*
 * The guest page in apps/customer that reads the
 * token and calls /public/unsubscribe/:token.
 */
function guestUnsubscribeUrl(): string {
  return `${publicOrigin()}/apps/customer/unsubscribe/{token}`;
}

function NowWindow() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const query = useSendWindows();
  const data = query.data;

  if (!data) return null;

  const open = data.is_open ?? data.open_now;

  return (
    <div className="flex flex-wrap items-center gap-2 type-caption text-fg-secondary">
      <Clock aria-hidden="true" className="size-4" />
      {typeof open === "boolean" && <Badge variant={open ? "success" : "warning"}>{t(open ? "settings.openNow" : "settings.closedNow")}</Badge>}
      {data.timezone && <span>{t("settings.timezone", { zone: data.timezone })}</span>}
      {data.next_open_at && !open && <span>{t("settings.nextOpen", { date: formatDateTime(data.next_open_at, language) })}</span>}
    </div>
  );
}

function SettingsForm({
  data,
}: {
  data: MktSettings;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useMktErrorToast();
  const canManage = useCan(MKT.settingsManage);
  const save = useSaveMktSettings();
  const before = valuesOf(data);
  const [values, setValues] = useState<SettingsValues>(before);
  const [newDay, setNewDay] = useState("");
  const [tried, setTried] = useState(false);
  const problems = settingsProblems(values);
  const body = settingsBody(values, before);
  const dirty = Object.keys(body).length > 0;
  const shown = (key: keyof SettingsValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const field = (key: keyof SettingsValues, options: { numeric?: boolean; decimal?: boolean; type?: string; required?: boolean } = {}) => (
    <FormField id={`mkt-set-${key}`} label={t(`settings.fields.${key}`)} description={t(`settings.fields.${key}Hint`)} required={options.required} error={shown(key)}>
      <Input
        id={`mkt-set-${key}`}
        type={options.type}
        inputMode={options.decimal ? "decimal" : options.numeric ? "numeric" : undefined}
        dir="ltr"
        disabled={!canManage}
        value={values[key] as string}
        onChange={(event) => set(key, event.target.value as SettingsValues[typeof key])}
      />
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
      <LeavePageGuard when={dirty && canManage} />
      {!canManage && <InfoBanner tone="info" title={t("settings.readOnly")} />}

      <Section title={t("settings.window")} description={t("settings.windowHint")} aside={<NowWindow />}>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("window_start", { type: "time", required: true })}
          {field("window_end", { type: "time", required: true })}
        </div>
        {isOvernight(values.window_start, values.window_end) && <p className="type-caption text-fg-secondary">{t("settings.overnight")}</p>}
        <FormField id="mkt-set-blocked" label={t("settings.fields.blocked_dates")} description={t("settings.fields.blocked_datesHint")} error={shown("blocked_dates")}>
          <div className="space-y-2">
            {canManage && (
              <div className="flex gap-2">
                <Input id="mkt-set-blocked" type="date" dir="ltr" className="max-w-xs" value={newDay} onChange={(event) => setNewDay(event.target.value)} />
                <Button
                  type="button"
                  variant="outline"
                  disabled={!isRealDay(newDay) || values.blocked_dates.includes(newDay)}
                  onClick={() => {
                    set("blocked_dates", [...values.blocked_dates, newDay].sort());
                    setNewDay("");
                  }}
                >
                  <Plus aria-hidden="true" className="size-4" />
                  {t("settings.addDay")}
                </Button>
              </div>
            )}
            {values.blocked_dates.length === 0 ? (
              <p className="type-caption text-fg-secondary">{t("settings.noBlocked")}</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {values.blocked_dates.map((day) => (
                  <li key={day} className="flex items-center gap-1 rounded-full border border-border bg-surface-muted px-3 py-1 type-caption text-fg">
                    {formatDate(day, language)}
                    {canManage && (
                      <button type="button" aria-label={t("settings.removeDay")} className="rounded-full p-0.5 text-fg-secondary hover:text-fg" onClick={() => set("blocked_dates", values.blocked_dates.filter((item) => item !== day))}>
                        <X aria-hidden="true" className="size-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </FormField>
      </Section>

      <Section title={t("settings.limits")} description={t("settings.limitsHint")}>
        <div className="grid gap-4 sm:grid-cols-3">
          {field("freq_cap_count", { numeric: true, required: true })}
          {field("freq_cap_hours", { numeric: true, required: true })}
          {field("default_throttle_per_minute", { numeric: true, required: true })}
        </div>
      </Section>

      <Section title={t("settings.costs")} description={t("settings.costsHint")}>
        <div className="grid gap-4 sm:grid-cols-4">
          {CHANNELS.map((channel) => (
            <FormField key={channel} id={`mkt-set-cost-${channel}`} label={t(`channels.${channel}`)} error={shown(`cost_${channel}`)}>
              <Input id={`mkt-set-cost-${channel}`} inputMode="decimal" dir="ltr" disabled={!canManage} value={values[`cost_${channel}`]} onChange={(event) => set(`cost_${channel}`, event.target.value)} />
            </FormField>
          ))}
        </div>
      </Section>

      <Section title={t("settings.consentAttribution")} description={t("settings.consentAttributionHint")}>
        <div className="grid gap-4 sm:grid-cols-3">
          {field("attribution_window_days", { numeric: true, required: true })}
          {field("consent_validity_months", { numeric: true })}
          {field("token_ttl_days", { numeric: true, required: true })}
        </div>
      </Section>

      <Section title={t("settings.links")} description={t("settings.linksHint")}>
        {field("unsubscribe_url_template")}
        {canManage && values.unsubscribe_url_template !== guestUnsubscribeUrl() && (
          <Button type="button" variant="outline" size="sm" onClick={() => set("unsubscribe_url_template", guestUnsubscribeUrl())}>
            {t("settings.useGuestPage")}
          </Button>
        )}
        {field("click_url_template")}
      </Section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-caption text-fg-secondary">{data.updated_at ? t("settings.updatedAt", { date: formatDateTime(data.updated_at, language) }) : null}</p>
        {canManage && (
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
 * SETTINGS — /marketing/settings (MKT §1)
 * ==========================================
 *
 * Quiet hours, how often one customer may be
 * messaged, the cost per message, and the links
 * placed in messages.
 */
export function MarketingSettingsPage() {
  const { t } = useTranslation("restaurant/marketing");
  const query = useMktSettings();

  return (
    <section className="space-y-5">
      <PageHeader title={t("settings.title")} description={t("settings.description")} />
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
