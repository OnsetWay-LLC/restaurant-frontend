import {
  useEffect,
  useState,
} from "react";

import {
  Eye,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  randomCode,
} from "../../lib/random-code";

import {
  usePreviewTemplate,
  useSaveTemplate,
  useTemplate,
  valuesOfTemplate,
  type Template,
  type TemplatePreview,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  CHANNELS,
  EMPTY_TEMPLATE,
  fillVariables,
  LOCALES,
  MESSAGE_CLASSES,
  numberAt,
  parseVariables,
  TEMPLATE_VARIABLES,
  templateCode,
  templateCreateBody,
  templatePatch,
  templateProblems,
  textAt,
  type Locale,
  type TemplateValues,
} from "./marketing-logic";

import {
  MessagePreview,
} from "./marketing-ui";

/*
 * ==========================================
 * TEMPLATE — create / edit (MKT §3)
 * ==========================================
 *
 * One text per language. The channel and the
 * class are fixed once saved. The preview on the
 * right fills the variables locally; "Preview
 * from server" asks the server (saved template).
 */
export function TemplateSheet({
  template,
  readOnly,
  onClose,
}: {
  template: Template | null;
  readOnly?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const save = useSaveTemplate();
  const serverPreview = usePreviewTemplate();
  const before = template ? valuesOfTemplate(template) : EMPTY_TEMPLATE;
  const [values, setValues] = useState<TemplateValues>(before);
  const [locale, setLocale] = useState<Locale>(i18n.resolvedLanguage === "en" ? "en" : "ar");
  const [tried, setTried] = useState(false);
  const [sample, setSample] = useState({ customer_name: "", coupon_code: "" });
  const [fromServer, setFromServer] = useState<{ locale: Locale; data: TemplatePreview } | null>(null);
  const problems = templateProblems(values);
  const patch = template ? templatePatch(values, before) : null;
  const dirty = template ? Object.keys(patch ?? {}).length > 0 : Boolean(values.name || values.body_ar || values.body_en);
  const shown = (key: keyof TemplateValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof TemplateValues>(key: K, value: TemplateValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const body = values[`body_${locale}`];
  const filled = fillVariables(body, {
    customer_name: sample.customer_name || t("templates.sampleName"),
    coupon_code: sample.coupon_code || "SAVE10",
    link_url: "https://example.com/c/…",
    unsubscribe_url: "https://example.com/u/…",
  });
  const serverText = fromServer && fromServer.locale === locale ? textAt(fromServer.data, ["body", "text", "rendered"]) : null;
  const serverSegments = fromServer && fromServer.locale === locale ? numberAt(fromServer.data, ["sms_segments", "segments"]) : null;
  const needsOptOut = values.message_class === "marketing" && values.channel !== "push";

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t(template ? (readOnly ? "templates.viewTitle" : "templates.editTitle") : "templates.newTitle")}
      description={t("templates.sheetHint")}
      submitLabel={t(template ? "common.save" : "templates.create")}
      submitDisabled={readOnly || (Boolean(template) && !dirty)}
      isSubmitting={save.isPending}
      isDirty={dirty && !readOnly}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (readOnly || Object.values(problems).some(Boolean)) return;

        try {
          await save.mutateAsync(template ? { id: template.id, body: patch ?? {} } : { body: templateCreateBody(values, templateCode(values.name, randomCode(6))) });
          toast.success(t(template ? "templates.saved" : "templates.created"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-template-name" label={t("templates.name")} required error={shown("name")}>
        <Input id="mkt-template-name" maxLength={150} disabled={readOnly} value={values.name} onChange={(event) => set("name", event.target.value)} />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="mkt-template-channel" label={t("templates.channel")} required description={template ? t("templates.fixedHint") : undefined}>
          <Select
            aria-label={t("templates.channel")}
            dir={i18n.dir()}
            disabled={Boolean(template) || readOnly}
            value={values.channel}
            onValueChange={(value) => set("channel", value as TemplateValues["channel"])}
            options={CHANNELS.map((channel) => ({ value: channel, label: t(`channels.${channel}`) }))}
          />
        </FormField>
        <FormField id="mkt-template-class" label={t("templates.class")} description={t(`classes.${values.message_class}Hint`)}>
          <Select
            aria-label={t("templates.class")}
            dir={i18n.dir()}
            disabled={Boolean(template) || readOnly}
            value={values.message_class}
            onValueChange={(value) => set("message_class", value as TemplateValues["message_class"])}
            options={MESSAGE_CLASSES.map((item) => ({ value: item, label: t(`classes.${item}`) }))}
          />
        </FormField>
      </div>

      {template && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>{t("templates.active")}</span>
          <Switch checked={values.is_active} disabled={readOnly} onCheckedChange={(next) => set("is_active", next)} />
        </label>
      )}

      {needsOptOut && <InfoBanner tone="info" title={t("templates.optOutRule")} description={t("templates.optOutRuleHint")} />}

      <SegmentedControl
        aria-label={t("templates.language")}
        dir={i18n.dir()}
        size="sm"
        value={locale}
        onValueChange={(value) => setLocale(value as Locale)}
        options={LOCALES.map((code) => ({ value: code, label: t(`locales.${code}`) }))}
      />

      {LOCALES.filter((code) => code === locale).map((code) => (
        <div key={code} className="space-y-4">
          {values.channel === "email" && (
            <FormField id={`mkt-template-subject-${code}`} label={t("templates.subject")} error={shown(`subject_${code}`)}>
              <Input id={`mkt-template-subject-${code}`} dir={code === "ar" ? "rtl" : "ltr"} maxLength={200} disabled={readOnly} value={values[`subject_${code}`]} onChange={(event) => set(`subject_${code}`, event.target.value)} />
            </FormField>
          )}
          <FormField id={`mkt-template-body-${code}`} label={t("templates.body")} description={t("templates.bodyHint")} error={shown(`body_${code}`)}>
            <Textarea id={`mkt-template-body-${code}`} dir={code === "ar" ? "rtl" : "ltr"} rows={6} maxLength={4000} disabled={readOnly} value={values[`body_${code}`]} onChange={(event) => set(`body_${code}`, event.target.value)} />
          </FormField>
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              {TEMPLATE_VARIABLES.map((name) => (
                <Button
                  key={name}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => set(`body_${code}`, `${values[`body_${code}`]}${values[`body_${code}`] && !values[`body_${code}`].endsWith(" ") ? " " : ""}{{${name}}}`)}
                >
                  {t(`variables.${name}`)}
                </Button>
              ))}
            </div>
          )}
          {parseVariables(values[`body_${code}`]).length > 0 && (
            <p className="type-caption text-fg-secondary">{t("templates.usesVariables", { list: parseVariables(values[`body_${code}`]).map((name) => ((TEMPLATE_VARIABLES as readonly string[]).includes(name) ? t(`variables.${name}`) : name)).join("، ") })}</p>
          )}
        </div>
      ))}

      <section className="space-y-3 rounded-card border border-border p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="type-label text-fg">{t("templates.preview")}</h3>
            <p className="type-caption text-fg-secondary">{t("templates.previewHint")}</p>
          </div>
          {template && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={serverPreview.isPending || dirty}
              onClick={() => {
                void serverPreview
                  .mutateAsync({ id: template.id, body: { locale, ...(sample.customer_name.trim() ? { customer_name: sample.customer_name.trim() } : {}), ...(sample.coupon_code.trim() ? { coupon_code: sample.coupon_code.trim() } : {}) } })
                  .then((data) => setFromServer({ locale, data }))
                  .catch(showError);
              }}
            >
              <Eye aria-hidden="true" className="size-4" />
              {serverPreview.isPending ? t("common.loading") : t("templates.serverPreview")}
            </Button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="mkt-sample-name" label={t("templates.sampleNameLabel")}>
            <Input id="mkt-sample-name" maxLength={100} value={sample.customer_name} onChange={(event) => setSample({ ...sample, customer_name: event.target.value })} />
          </FormField>
          <FormField id="mkt-sample-coupon" label={t("templates.sampleCoupon")}>
            <Input id="mkt-sample-coupon" dir="ltr" maxLength={40} value={sample.coupon_code} onChange={(event) => setSample({ ...sample, coupon_code: event.target.value })} />
          </FormField>
        </div>
        <MessagePreview channel={values.channel} subject={values[`subject_${locale}`]} body={serverText ?? filled} dir={locale === "ar" ? "rtl" : "ltr"} />
        {serverText !== null && (
          <p className="type-caption text-fg-secondary">
            {t("templates.fromServer")}
            {serverSegments !== null && values.channel === "sms" ? ` · ${t("templates.segments", { count: serverSegments })}` : ""}
            {fromServer?.data.opt_out_present === false && needsOptOut ? ` · ${t("templates.optOutMissing")}` : ""}
          </p>
        )}
      </section>
    </FormSheet>
  );
}

/*
 * The list may leave the texts out: open the
 * sheet with the full template.
 */
export function TemplateSheetById({
  row,
  readOnly,
  onClose,
}: {
  row: Template;
  readOnly?: boolean;
  onClose: () => void;
}) {
  const query = useTemplate(row.id);
  const showError = useMktErrorToast();
  const full = query.data && !query.isPlaceholderData ? query.data : null;

  useEffect(() => {
    if (query.isError) {
      showError(query.error);
      onClose();
    }
    // Only when the load fails.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.isError]);

  if (!full) return null;

  return <TemplateSheet template={full} readOnly={readOnly} onClose={onClose} />;
}
