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
  useSaveAutomation,
  valuesOfAutomation,
  type Automation,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  automationBody,
  automationProblems,
  CHANNELS,
  EMPTY_AUTOMATION,
  LOCALES,
  TRIGGER_TYPES,
  type AutomationValues,
} from "./marketing-logic";

import {
  TemplateSelect,
} from "./marketing-ui";

/*
 * ==========================================
 * AUTOMATION — create / edit (MKT §8)
 * ==========================================
 *
 * The trigger and the channel are fixed once
 * saved. A new automation starts switched off.
 */
export function AutomationSheet({
  automation,
  onClose,
}: {
  automation: Automation | null;
  onClose: (saved?: Automation) => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const save = useSaveAutomation();
  const before = automation ? valuesOfAutomation(automation) : EMPTY_AUTOMATION;
  const [values, setValues] = useState<AutomationValues>(before);
  const [tried, setTried] = useState(false);
  const problems = automationProblems(values);
  const patch = automation ? automationBody(values, before) : null;
  const dirty = automation ? Object.keys(patch ?? {}).length > 0 : Boolean(values.name || values.template_id);
  const shown = (key: keyof AutomationValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof AutomationValues>(key: K, value: AutomationValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const number = (key: "days_before" | "inactive_days" | "delay_minutes" | "cooldown_days", required = false) => (
    <FormField id={`mkt-auto-${key}`} label={t(`automations.fields.${key}`)} description={t(`automations.fields.${key}Hint`)} required={required} error={shown(key)}>
      <Input id={`mkt-auto-${key}`} inputMode="numeric" dir="ltr" value={values[key]} onChange={(event) => set(key, event.target.value)} />
    </FormField>
  );

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t(automation ? "automations.editTitle" : "automations.newTitle")}
      description={t("automations.sheetHint")}
      submitLabel={t(automation ? "common.save" : "automations.create")}
      submitDisabled={Boolean(automation) && !dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.values(problems).some(Boolean)) return;

        try {
          const saved = await save.mutateAsync(automation ? { id: automation.id, body: patch ?? {} } : { body: automationBody(values) });

          toast.success(t(automation ? "automations.saved" : "automations.created"));
          onClose(saved);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-auto-name" label={t("automations.fields.name")} required error={shown("name")}>
        <Input id="mkt-auto-name" maxLength={150} value={values.name} onChange={(event) => set("name", event.target.value)} />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="mkt-auto-trigger" label={t("automations.fields.trigger_type")} required description={t(`triggers.${values.trigger_type}Hint`)}>
          <Select
            aria-label={t("automations.fields.trigger_type")}
            dir={i18n.dir()}
            disabled={Boolean(automation)}
            value={values.trigger_type}
            onValueChange={(value) => set("trigger_type", value as AutomationValues["trigger_type"])}
            options={TRIGGER_TYPES.map((type) => ({ value: type, label: t(`triggers.${type}`) }))}
          />
        </FormField>
        <FormField id="mkt-auto-channel" label={t("campaigns.fields.channel")} required>
          <Select
            aria-label={t("campaigns.fields.channel")}
            dir={i18n.dir()}
            disabled={Boolean(automation)}
            value={values.channel}
            onValueChange={(value) => setValues((current) => ({ ...current, channel: value as AutomationValues["channel"], template_id: value === current.channel ? current.template_id : "" }))}
            options={CHANNELS.map((channel) => ({ value: channel, label: t(`channels.${channel}`) }))}
          />
        </FormField>
      </div>

      {(values.trigger_type === "birthday" || values.trigger_type === "anniversary") && number("days_before", true)}
      {values.trigger_type === "lapsed" && number("inactive_days", true)}

      <FormField id="mkt-auto-template" label={t("campaigns.template")} required error={shown("template_id")}>
        <TemplateSelect channel={values.channel} value={values.template_id} onChange={(id) => set("template_id", id)} invalid={Boolean(shown("template_id"))} fallbackLabel={automation?.template_name} />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="mkt-auto-fallback" label={t("campaigns.fields.fallback_channel")} description={t("campaigns.fallbackHint")} error={shown("fallback_channel")}>
          <Select
            aria-label={t("campaigns.fields.fallback_channel")}
            dir={i18n.dir()}
            value={values.fallback_channel || "none"}
            onValueChange={(value) => set("fallback_channel", value === "none" ? "" : (value as AutomationValues["fallback_channel"]))}
            options={[{ value: "none", label: t("common.none") }, ...CHANNELS.filter((channel) => channel !== values.channel).map((channel) => ({ value: channel, label: t(`channels.${channel}`) }))]}
          />
        </FormField>
        <FormField id="mkt-auto-locale" label={t("campaigns.fields.locale")}>
          <Select
            aria-label={t("campaigns.fields.locale")}
            dir={i18n.dir()}
            value={values.locale || "auto"}
            onValueChange={(value) => set("locale", value === "auto" ? "" : (value as AutomationValues["locale"]))}
            options={[{ value: "auto", label: t("campaigns.localeAuto") }, ...LOCALES.map((code) => ({ value: code, label: t(`locales.${code}`) }))]}
          />
        </FormField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {number("delay_minutes")}
        {number("cooldown_days")}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="mkt-auto-coupon" label={t("campaigns.fields.coupon_code")} description={t("campaigns.couponHint")} error={shown("coupon_code")}>
          <Input id="mkt-auto-coupon" dir="ltr" maxLength={40} value={values.coupon_code} onChange={(event) => set("coupon_code", event.target.value)} />
        </FormField>
        <FormField id="mkt-auto-link" label={t("campaigns.fields.link_url")} description={t("campaigns.linkHint")} error={shown("link_url")}>
          <Input id="mkt-auto-link" dir="ltr" maxLength={500} value={values.link_url} onChange={(event) => set("link_url", event.target.value)} />
        </FormField>
      </div>
    </FormSheet>
  );
}
