import {
  useState,
} from "react";

import {
  Brush,
  FileSignature,
  MapPin,
  Pencil,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ColorField,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  MapLinkField,
  PageHeader,
  SegmentedControl,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  pointOfInputs,
  resolveMapLink,
  useMapLinkLabels,
} from "../../lib/map-link";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  Section,
} from "../menu/menu-ui";

import {
  GEO,
  useAddConsentText,
  useCleanup,
  useConsentTexts,
  useFences,
  useGeoSettings,
  useSaveFence,
  useSaveGeoSettings,
  type Fence,
} from "./geo-common";

import {
  useGeoErrorToast,
} from "./geo-errors";

import {
  consentTextProblems,
  fenceBody,
  fenceProblems,
  guestOptoutUrl,
  latestTexts,
  PURPOSES,
  readConsentTexts,
  SETTINGS_NUMBERS,
  settingsBody,
  settingsProblems,
  settingsValuesOf,
  type FenceValues,
  type GeoSettingsValues,
  type Purpose,
  type SettingsNumber,
} from "./geo-logic";

import {
  SwitchRow,
} from "./geo-ui";

import {
  EmptyLine,
} from "./marketing-ui";

import {
  publicOrigin,
} from "../dining/dining-common";

/*
 * ------------------------------------------
 * Settings (#17–18)
 * ------------------------------------------
 */
function SettingsForm({
  data,
}: {
  data: Record<string, unknown>;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useGeoErrorToast();
  const canManage = useCan(GEO.manage);
  const save = useSaveGeoSettings();
  const before = settingsValuesOf(data);
  const [values, setValues] = useState<GeoSettingsValues>(before);
  const [tried, setTried] = useState(false);
  const problems = settingsProblems(values);
  const body = settingsBody(values, before);
  const dirty = Object.keys(body).length > 0;
  const shown = (key: keyof GeoSettingsValues) => (tried && problems[key] ? t(problems[key] ?? "", SETTINGS_NUMBERS[key as SettingsNumber] ? { min: SETTINGS_NUMBERS[key as SettingsNumber][0], max: SETTINGS_NUMBERS[key as SettingsNumber][1] } : undefined) : undefined);
  const set = <K extends keyof GeoSettingsValues>(key: K, value: GeoSettingsValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const number = (key: SettingsNumber) => (
    <FormField key={key} id={`geo-set-${key}`} label={t(`geo.settings.fields.${key}`)} description={t(`geo.settings.fields.${key}Hint`)} error={shown(key)}>
      <Input id={`geo-set-${key}`} inputMode="numeric" dir="ltr" disabled={!canManage} value={values[key]} onChange={(event) => set(key, event.target.value)} />
    </FormField>
  );
  const textField = (key: "public_base_url" | "optout_url_template" | "pass_org_name" | "pass_description", ltr = false) => (
    <FormField id={`geo-set-${key}`} label={t(`geo.settings.fields.${key}`)} description={t(`geo.settings.fields.${key}Hint`)} error={shown(key)}>
      <Input id={`geo-set-${key}`} dir={ltr ? "ltr" : undefined} disabled={!canManage} value={values[key]} onChange={(event) => set(key, event.target.value)} />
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
          .then(() => toast.success(t("geo.settings.saved")))
          .catch(showError);
      }}
    >
      <LeavePageGuard when={dirty && canManage} />
      {!canManage && <InfoBanner tone="info" title={t("geo.readOnly")} />}

      <Section title={t("geo.settings.feature")} description={t("geo.settings.featureHint")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <SwitchRow label={t("geo.settings.fields.enabled")} hint={t("geo.settings.fields.enabledHint")} checked={values.enabled} disabled={!canManage} onChange={(next) => set("enabled", next)} />
          <SwitchRow label={t("geo.settings.fields.require_phone_verification")} hint={t("geo.settings.fields.require_phone_verificationHint")} checked={values.require_phone_verification} disabled={!canManage} onChange={(next) => set("require_phone_verification", next)} />
          <SwitchRow label={t("geo.settings.fields.respect_quiet_hours")} hint={t("geo.settings.fields.respect_quiet_hoursHint")} checked={values.respect_quiet_hours} disabled={!canManage} onChange={(next) => set("respect_quiet_hours", next)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">{(["default_radius_m", "min_accuracy_m", "min_ping_interval_seconds"] as const).map(number)}</div>
      </Section>

      <Section title={t("geo.settings.limits")} description={t("geo.settings.limitsHint")}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{(["offer_cooldown_minutes", "subscriber_cooldown_minutes", "daily_cap_per_subscriber", "daily_cap_paid_messages"] as const).map(number)}</div>
        <FormField id="geo-set-paid" label={t("geo.settings.fields.paid_channel_order")} description={t("geo.settings.fields.paid_channel_orderHint")}>
          <SegmentedControl
            aria-label={t("geo.settings.fields.paid_channel_order")}
            dir={i18n.dir()}
            disabled={!canManage}
            value={values.paid_first}
            onValueChange={(value) => set("paid_first", value === "sms" ? "sms" : "whatsapp")}
            options={[
              { value: "whatsapp", label: t("geo.settings.whatsappFirst") },
              { value: "sms", label: t("geo.settings.smsFirst") },
            ]}
          />
        </FormField>
        {number("ping_retention_days")}
      </Section>

      <Section title={t("geo.settings.links")} description={t("geo.settings.linksHint")}>
        {textField("public_base_url", true)}
        {textField("optout_url_template", true)}
        {canManage && values.optout_url_template !== guestOptoutUrl(publicOrigin()) && (
          <Button type="button" variant="outline" size="sm" onClick={() => set("optout_url_template", guestOptoutUrl(publicOrigin()))}>
            {t("geo.settings.useGuestPage")}
          </Button>
        )}
      </Section>

      <Section title={t("geo.settings.pass")} description={t("geo.settings.passHint")}>
        <SwitchRow label={t("geo.settings.fields.wallet_mock_enabled")} hint={t("geo.settings.fields.wallet_mock_enabledHint")} checked={values.wallet_mock_enabled} disabled={!canManage} onChange={(next) => set("wallet_mock_enabled", next)} />
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("pass_org_name")}
          {number("pass_validity_days")}
        </div>
        {textField("pass_description")}
        <div className="grid gap-4 sm:grid-cols-2">
          {(["pass_brand_color", "pass_text_color"] as const).map((key) => (
            <ColorField
              key={key}
              label={t(`geo.settings.fields.${key}`)}
              description={shown(key) ?? t(`geo.settings.fields.${key}Hint`)}
              value={values[key] || (key === "pass_brand_color" ? "#1F2937" : "#FFFFFF")}
              onChange={(hex) => set(key, hex.toUpperCase())}
              pickLabel={t("geo.settings.pickColor")}
              invalidLabel={t("geo.validation.color")}
              disabled={!canManage}
            />
          ))}
        </div>
        <p className="flex items-center gap-2 type-caption text-fg-secondary">
          <Brush aria-hidden="true" className="size-4" />
          {t("geo.settings.passSync")}
        </p>
      </Section>

      {canManage && (
        <div className="flex justify-end">
          <Button type="submit" disabled={!dirty || save.isPending}>
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </form>
  );
}

/*
 * ------------------------------------------
 * Fences (#19–20): where each branch is and how
 * far its offers reach.
 * ------------------------------------------
 */
const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));

function fenceValuesOf(row: Fence): FenceValues {
  return {
    latitude: text(row.latitude),
    longitude: text(row.longitude),
    radius_m: text(row.radius_m),
    is_active: row.is_active === true,
    phone: text(row.phone),
    address: text(row.address),
    website: text(row.website),
  };
}

function FenceSheet({
  fence,
  defaultRadius,
  onClose,
}: {
  fence: Fence;
  defaultRadius: number | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useGeoErrorToast();
  const save = useSaveFence();
  const before = fenceValuesOf(fence);
  const [values, setValues] = useState<FenceValues>(before);
  const [tried, setTried] = useState(false);
  const problems = fenceProblems(values);
  const body = fenceBody(values, before);
  const dirty = Object.keys(body).length > 0;
  const shown = (key: keyof FenceValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof FenceValues>(key: K, value: FenceValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const mapLinkLabels = useMapLinkLabels();

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("geo.fences.editTitle", { name: fence.name })}
      description={t("geo.fences.editHint")}
      submitLabel={t("common.save")}
      submitDisabled={!dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ branchId: fence.branch_id, body });
          toast.success(t("geo.fences.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <SwitchRow label={t("geo.fences.active")} hint={t("geo.fences.activeHint")} checked={values.is_active} onChange={(next) => set("is_active", next)} />
      <MapLinkField
        id="geo-fence-map-link"
        labels={mapLinkLabels}
        resolveShortLink={resolveMapLink}
        current={pointOfInputs(values.latitude, values.longitude)}
        onLocate={(point) => setValues((current) => ({ ...current, latitude: String(point.latitude), longitude: String(point.longitude) }))}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="geo-fence-lat" label={t("geo.fences.latitude")} error={shown("latitude")}>
          <Input id="geo-fence-lat" inputMode="decimal" dir="ltr" value={values.latitude} onChange={(event) => set("latitude", event.target.value)} />
        </FormField>
        <FormField id="geo-fence-lng" label={t("geo.fences.longitude")} error={shown("longitude")}>
          <Input id="geo-fence-lng" inputMode="decimal" dir="ltr" value={values.longitude} onChange={(event) => set("longitude", event.target.value)} />
        </FormField>
      </div>
      <p className="type-caption text-fg-secondary">{t("geo.fences.coordinatesHint")}</p>
      <FormField id="geo-fence-radius" label={t("geo.fences.radius")} description={t("geo.fences.radiusHint", { meters: defaultRadius ?? "—" })} error={shown("radius_m")}>
        <Input id="geo-fence-radius" inputMode="numeric" dir="ltr" value={values.radius_m} onChange={(event) => set("radius_m", event.target.value)} />
      </FormField>
      <FormField id="geo-fence-phone" label={t("geo.fences.phone")} error={shown("phone")}>
        <Input id="geo-fence-phone" type="tel" dir="ltr" value={values.phone} onChange={(event) => set("phone", event.target.value)} />
      </FormField>
      <FormField id="geo-fence-address" label={t("geo.fences.address")} error={shown("address")}>
        <Textarea id="geo-fence-address" rows={2} maxLength={300} value={values.address} onChange={(event) => set("address", event.target.value)} />
      </FormField>
      <FormField id="geo-fence-website" label={t("geo.fences.website")} error={shown("website")}>
        <Input id="geo-fence-website" type="url" dir="ltr" value={values.website} onChange={(event) => set("website", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function FencesSection() {
  const { t } = useTranslation("restaurant/marketing");
  const canManage = useCan(GEO.manage);
  const query = useFences();
  const [editing, setEditing] = useState<Fence | null>(null);
  const rows = query.data?.items ?? [];

  return (
    <Section title={t("geo.fences.title")} description={t("geo.fences.description")}>
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-32 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("geo.fences.empty")}</EmptyLine>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((row) => {
            const located = row.latitude !== null && row.latitude !== undefined && row.longitude !== null && row.longitude !== undefined;

            return (
              <li key={row.branch_id} className="space-y-2 rounded-card border border-border bg-surface p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="flex items-center gap-2 type-label text-fg">
                    <MapPin aria-hidden="true" className="size-4 text-fg-secondary" />
                    <bdi>{row.name}</bdi>
                  </p>
                  <Badge variant={row.is_active ? "success" : "neutral"}>{t(row.is_active ? "geo.fences.on" : "geo.fences.off")}</Badge>
                </div>
                <p className="type-caption text-fg-secondary">
                  {located ? t("geo.fences.radiusLine", { meters: row.radius_m ?? query.data?.default_radius_m ?? "—" }) : t("geo.fences.noCoordinates")}
                </p>
                {canManage && (
                  <Button size="sm" variant="outline" onClick={() => setEditing(row)}>
                    <Pencil aria-hidden="true" className="size-4" />
                    {t("common.edit")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editing && <FenceSheet fence={editing} defaultRadius={query.data?.default_radius_m ?? null} onClose={() => setEditing(null)} />}
    </Section>
  );
}

/*
 * ------------------------------------------
 * Consent texts (#21–22): a new version each
 * time; old ones stay as proof.
 * ------------------------------------------
 */
function ConsentTextSheet({
  purpose,
  current,
  onClose,
}: {
  purpose: Purpose;
  current: { text_ar: string; text_en: string } | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useGeoErrorToast();
  const add = useAddConsentText();
  const [values, setValues] = useState({ text_ar: current?.text_ar ?? "", text_en: current?.text_en ?? "" });
  const [tried, setTried] = useState(false);
  const problems = consentTextProblems(values);
  const dirty = values.text_ar.trim() !== (current?.text_ar ?? "") || values.text_en.trim() !== (current?.text_en ?? "");

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("geo.consent.newTitle", { purpose: t(`geo.purposes.${purpose}`) })}
      description={t("geo.consent.newHint")}
      submitLabel={t("geo.consent.publish")}
      submitDisabled={!dirty}
      isSubmitting={add.isPending}
      isDirty={dirty}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await add.mutateAsync({ purpose, text_ar: values.text_ar.trim(), text_en: values.text_en.trim() });
          toast.success(t("geo.consent.published"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <InfoBanner tone="warning" title={t("geo.consent.lawyer")} />
      <FormField id="geo-consent-ar" label={t("geo.consent.arabic")} required error={tried && problems.text_ar ? t(problems.text_ar, { min: 20 }) : undefined}>
        <Textarea id="geo-consent-ar" dir="rtl" lang="ar" rows={5} value={values.text_ar} onChange={(event) => setValues({ ...values, text_ar: event.target.value })} />
      </FormField>
      <FormField id="geo-consent-en" label={t("geo.consent.english")} required error={tried && problems.text_en ? t(problems.text_en, { min: 20 }) : undefined}>
        <Textarea id="geo-consent-en" dir="ltr" lang="en" rows={5} value={values.text_en} onChange={(event) => setValues({ ...values, text_en: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function ConsentTextsSection() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(GEO.manage);
  const query = useConsentTexts();
  const [editing, setEditing] = useState<Purpose | null>(null);
  const rows = readConsentTexts(query.data);
  const latest = latestTexts(rows);

  return (
    <Section title={t("geo.consent.title")} description={t("geo.consent.description")}>
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <ul className="divide-y divide-border">
          {PURPOSES.map((purpose) => {
            const row = latest[purpose];
            const shownText = row ? (language.startsWith("ar") ? row.text_ar || row.text_en : row.text_en || row.text_ar) : "";

            return (
              <li key={purpose} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="flex flex-wrap items-center gap-2 type-label text-fg">
                    <FileSignature aria-hidden="true" className="size-4 text-fg-secondary" />
                    {t(`geo.purposes.${purpose}`)}
                    {row && <Badge variant="neutral">{t("geo.consent.version", { version: row.version })}</Badge>}
                  </p>
                  <p className="line-clamp-2 type-caption text-fg-secondary">{shownText || t("geo.consent.none")}</p>
                  {row?.created_at && <p className="type-caption text-fg-muted">{t("geo.consent.since", { date: formatDate(row.created_at, language) })}</p>}
                </div>
                {canManage && (
                  <Button size="sm" variant="outline" className="shrink-0" onClick={() => setEditing(purpose)}>
                    <Pencil aria-hidden="true" className="size-4" />
                    {t("geo.consent.newVersion")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editing && <ConsentTextSheet purpose={editing} current={latest[editing] ?? null} onClose={() => setEditing(null)} />}
    </Section>
  );
}

/*
 * ==========================================
 * GEO SETTINGS — /marketing/geo/settings (N2 §5.1)
 * ==========================================
 *
 * Off by default: the switch, each branch's
 * fence, the consent texts shown to guests, and
 * the wallet pass look.
 */
export function GeoSettingsPage() {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useGeoErrorToast();
  const canManage = useCan(GEO.manage);
  const query = useGeoSettings();
  const cleanup = useCleanup();
  const [cleaning, setCleaning] = useState(false);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("geo.settings.title")}
        description={t("geo.settings.description")}
        actions={
          canManage ? (
            <Button variant="outline" onClick={() => setCleaning(true)}>
              <Trash2 aria-hidden="true" className="size-4" />
              {t("geo.settings.cleanup")}
            </Button>
          ) : undefined
        }
      />
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <SettingsForm key={String(query.data.updated_at ?? "geo-settings")} data={query.data} />
      )}
      <FencesSection />
      <ConsentTextsSection />

      {cleaning && (
        <ConfirmDialog
          open
          onOpenChange={() => setCleaning(false)}
          title={t("geo.settings.cleanupTitle")}
          description={t("geo.settings.cleanupHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("geo.settings.cleanup")}
          confirmLoadingLabel={t("common.working")}
          confirmVariant="primary"
          onConfirm={async () => {
            await cleanup.mutateAsync();
            toast.success(t("geo.settings.cleaned"));
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}
