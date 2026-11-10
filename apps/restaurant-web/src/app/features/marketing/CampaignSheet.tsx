import {
  useState,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Select,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useSaveCampaign,
  valuesOfCampaign,
  type Campaign,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  AUDIENCE_CHOICES,
  campaignBody,
  campaignPatch,
  campaignProblems,
  CHANNELS,
  EMPTY_CAMPAIGN,
  LOCALES,
  OCCASION_TYPES,
  SEND_POLICIES,
  type CampaignValues,
} from "./marketing-logic";

import {
  SegmentSelect,
  TemplateSelect,
} from "./marketing-ui";

/*
 * ==========================================
 * CAMPAIGN — draft create / edit (MKT §6)
 * ==========================================
 *
 * Only a draft can change. Who gets it comes
 * from a CRM segment, an occasion, points about
 * to expire, or everyone who agreed on the
 * channel. Consent is checked by the server
 * twice (building the list and before sending).
 */
export function CampaignSheet({
  campaign,
  onClose,
}: {
  campaign: Campaign | null;
  onClose: (saved?: Campaign) => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const save = useSaveCampaign();
  const before = campaign ? valuesOfCampaign(campaign) : EMPTY_CAMPAIGN;
  const [values, setValues] = useState<CampaignValues>(before);
  const [tried, setTried] = useState(false);
  const problems = campaignProblems(values);
  const patch = campaign ? campaignPatch(values, before) : null;
  const dirty = campaign ? Object.keys(patch ?? {}).length > 0 : Boolean(values.name || values.template_id);
  const shown = (key: keyof CampaignValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof CampaignValues>(key: K, value: CampaignValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const audienceChoices = campaign && !(AUDIENCE_CHOICES as readonly string[]).includes(campaign.audience_type) ? [campaign.audience_type, ...AUDIENCE_CHOICES] : AUDIENCE_CHOICES;
  const text = (key: keyof CampaignValues, options: { numeric?: boolean; decimal?: boolean; ltr?: boolean; max?: number; hint?: string } = {}) => (
    <FormField id={`mkt-campaign-${key}`} label={t(`campaigns.fields.${key}`)} description={options.hint} error={shown(key)}>
      <Input
        id={`mkt-campaign-${key}`}
        inputMode={options.decimal ? "decimal" : options.numeric ? "numeric" : undefined}
        dir={options.ltr || options.numeric || options.decimal ? "ltr" : undefined}
        maxLength={options.max}
        value={values[key] as string}
        onChange={(event) => set(key, event.target.value as CampaignValues[typeof key])}
      />
    </FormField>
  );

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t(campaign ? "campaigns.editTitle" : "campaigns.newTitle")}
      description={t("campaigns.sheetHint")}
      submitLabel={t(campaign ? "common.save" : "campaigns.createDraft")}
      submitDisabled={Boolean(campaign) && !dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.values(problems).some(Boolean)) return;

        try {
          const saved = await save.mutateAsync(campaign ? { id: campaign.id, body: patch ?? {} } : { body: campaignBody(values) });

          toast.success(t(campaign ? "campaigns.saved" : "campaigns.created"));
          onClose(saved);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-campaign-name" label={t("campaigns.fields.name")} required error={shown("name")}>
        <Input id="mkt-campaign-name" maxLength={150} value={values.name} onChange={(event) => set("name", event.target.value)} />
      </FormField>

      <section className="space-y-4 rounded-card border border-border p-3 sm:p-4">
        <h3 className="type-label text-fg">{t("campaigns.messageSection")}</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="mkt-campaign-channel" label={t("campaigns.fields.channel")} required>
            <Select
              aria-label={t("campaigns.fields.channel")}
              dir={i18n.dir()}
              value={values.channel}
              onValueChange={(value) => setValues((current) => ({ ...current, channel: value as CampaignValues["channel"], template_id: value === current.channel ? current.template_id : "" }))}
              options={CHANNELS.map((channel) => ({ value: channel, label: t(`channels.${channel}`) }))}
            />
          </FormField>
          <FormField id="mkt-campaign-fallback" label={t("campaigns.fields.fallback_channel")} description={t("campaigns.fallbackHint")} error={shown("fallback_channel")}>
            <Select
              aria-label={t("campaigns.fields.fallback_channel")}
              dir={i18n.dir()}
              value={values.fallback_channel || "none"}
              onValueChange={(value) => set("fallback_channel", value === "none" ? "" : (value as CampaignValues["fallback_channel"]))}
              options={[{ value: "none", label: t("common.none") }, ...CHANNELS.filter((channel) => channel !== values.channel).map((channel) => ({ value: channel, label: t(`channels.${channel}`) }))]}
            />
          </FormField>
        </div>
        <FormField id="mkt-campaign-template" label={t("campaigns.template")} required error={shown("template_id")}>
          <TemplateSelect channel={values.channel} value={values.template_id} onChange={(id) => set("template_id", id)} invalid={Boolean(shown("template_id"))} fallbackLabel={campaign?.template_name} />
        </FormField>
        <FormField id="mkt-campaign-locale" label={t("campaigns.fields.locale")} description={t("campaigns.localeHint")}>
          <Select
            aria-label={t("campaigns.fields.locale")}
            dir={i18n.dir()}
            value={values.locale || "auto"}
            onValueChange={(value) => set("locale", value === "auto" ? "" : (value as CampaignValues["locale"]))}
            options={[{ value: "auto", label: t("campaigns.localeAuto") }, ...LOCALES.map((code) => ({ value: code, label: t(`locales.${code}`) }))]}
          />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("coupon_code", { ltr: true, max: 40, hint: t("campaigns.couponHint") })}
          {text("link_url", { ltr: true, max: 500, hint: t("campaigns.linkHint") })}
        </div>
      </section>

      <section className="space-y-4 rounded-card border border-border p-3 sm:p-4">
        <h3 className="type-label text-fg">{t("campaigns.audienceSection")}</h3>
        <FormField id="mkt-campaign-audience" label={t("campaigns.fields.audience_type")} required description={t(`audience.${values.audience_type}Hint`)}>
          <Select
            aria-label={t("campaigns.fields.audience_type")}
            dir={i18n.dir()}
            value={values.audience_type}
            onValueChange={(value) => set("audience_type", value as CampaignValues["audience_type"])}
            options={audienceChoices.map((type) => ({ value: type, label: t(`audience.${type}`) }))}
          />
        </FormField>
        {values.audience_type === "segment" && (
          <FormField id="mkt-campaign-segment" label={t("audience.segment")} required error={shown("segment_id")}>
            <SegmentSelect value={values.segment_id} onChange={(id) => set("segment_id", id)} invalid={Boolean(shown("segment_id"))} fallbackLabel={campaign?.segment_name} />
          </FormField>
        )}
        {values.audience_type === "occasion" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="mkt-campaign-occasion" label={t("audience.occasionType")}>
              <Select
                aria-label={t("audience.occasionType")}
                dir={i18n.dir()}
                value={values.occasion_type}
                onValueChange={(value) => set("occasion_type", value as CampaignValues["occasion_type"])}
                options={OCCASION_TYPES.map((type) => ({ value: type, label: t(`occasions.${type}`) }))}
              />
            </FormField>
            {text("days", { numeric: true, hint: t("audience.occasionDaysHint") })}
          </div>
        )}
        {values.audience_type === "loyalty_expiry" && text("days", { numeric: true, hint: t("audience.loyaltyDaysHint") })}
        {values.audience_type === "filter" && <p className="type-caption text-fg-secondary">{t("audience.filterKept")}</p>}
        {text("control_group_pct", { numeric: true, hint: t("campaigns.controlHint") })}
      </section>

      <section className="space-y-4 rounded-card border border-border p-3 sm:p-4">
        <h3 className="type-label text-fg">{t("campaigns.sendingSection")}</h3>
        <FormField id="mkt-campaign-policy" label={t("campaigns.fields.send_window_policy")} description={t(`policies.${values.send_window_policy}Hint`)}>
          <Select
            aria-label={t("campaigns.fields.send_window_policy")}
            dir={i18n.dir()}
            value={values.send_window_policy}
            onValueChange={(value) => set("send_window_policy", value as CampaignValues["send_window_policy"])}
            options={SEND_POLICIES.map((policy) => ({ value: policy, label: t(`policies.${policy}`) }))}
          />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-3">
          {text("throttle_per_minute", { numeric: true, hint: t("campaigns.throttleHint") })}
          {text("attribution_window_days", { numeric: true, hint: t("campaigns.attributionHint") })}
          {text("budget_limit", { decimal: true, hint: t("campaigns.budgetHint") })}
        </div>
      </section>
    </FormSheet>
  );
}
