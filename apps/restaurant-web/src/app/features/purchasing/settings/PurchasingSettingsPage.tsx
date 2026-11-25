import {
  useState,
  type ReactNode,
} from "react";

import {
  BadgeCheck,
  CalendarClock,
  ClipboardCheck,
  Link2,
  Lock,
  PackageCheck,
  Percent,
  Scale,
  ShieldAlert,
  Timer,
  Undo2,
  Wallet,
  Receipt,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  Select,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  PUR,
} from "../purchasing-permissions";

import {
  settingsBody,
  settingsDraft,
  settingsProblems,
  SWITCH_FIELDS,
  usePurchasingSettings,
  useSavePurchasingSettings,
  type PurchasingSettings,
  type SettingsDraft,
} from "./purchasing-settings";

import {
  useTaxGroups,
} from "../../tax/tax.queries";

/*
 * ==========================================
 * PURCHASING SETTINGS — /purchasing/settings
 * ==========================================
 *
 * PUR v1.0 §4 (pur.settings.view / configure)
 *
 *  Invoice matching:  price % · quantity % · amount
 *                     · block unmatched invoices
 *  Receiving:         over-receipt % · needs approval
 *                     · quality check on every receipt
 *  Requests & RFQs:   order required · award
 *                     justification above · link valid
 *  Returns & terms:   unlinked returns need approval
 *                     · default payment terms
 */
export function PurchasingSettingsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const canView =
    useCan(PUR.settingsView);

  const canConfigure =
    useCan(PUR.settingsConfigure);

  const settings =
    usePurchasingSettings(canView);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />

      {settings.isPending ? (
        <Skeleton className="h-96 rounded-card" />
      ) : settings.isError ? (
        <QueryErrorState
          error={settings.error}
          onRetry={() => {
            void settings.refetch();
          }}
        />
      ) : (
        <SettingsForm
          key={settings.data.updated_at ?? "new"}
          settings={settings.data}
          canConfigure={canConfigure}
        />
      )}
    </section>
  );
}

const NO_TAX = "__none__";

function SettingsForm({
  settings,
  canConfigure,
}: {
  settings: PurchasingSettings;
  canConfigure: boolean;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const save =
    useSavePurchasingSettings();

  const taxGroups =
    useTaxGroups();

  const showError =
    useErrorToast();

  const [
    draft,
    setDraft,
  ] =
    useState<SettingsDraft>(() => settingsDraft(settings));

  const problems =
    settingsProblems(draft);

  const body =
    settingsBody(draft, settings);

  const dirty =
    Object.keys(body).length > 0;

  const set =
    <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) =>
      setDraft((current) => ({ ...current, [key]: value }));

  const onSave =
    () => {
      save
        .mutateAsync(body)
        .then(() => toast.success(t("settings.saved")))
        .catch(showError);
    };

  const number =
    (key: Exclude<keyof SettingsDraft, (typeof SWITCH_FIELDS)[number] | "default_tax_group_code">, suffix: string) => (
      <div className="flex items-center gap-2">
        <Input
          id={`pur-${key}`}
          aria-label={t(`settings.fields.${key}.title`)}
          inputMode="decimal"
          dir="ltr"
          className="w-28 text-end"
          value={draft[key]}
          disabled={!canConfigure}
          isInvalid={Boolean(problems[key])}
          onChange={(event) => set(key, event.target.value)}
        />
        {suffix && <span className="type-body-sm text-fg-secondary">{suffix}</span>}
      </div>
    );

  const toggle =
    (key: (typeof SWITCH_FIELDS)[number]) => (
      <Switch
        aria-label={t(`settings.fields.${key}.title`)}
        checked={draft[key]}
        disabled={!canConfigure}
        onCheckedChange={(checked) => set(key, checked)}
      />
    );

  const row =
    (key: keyof SettingsDraft, icon: ReactNode, control: ReactNode) => (
      <Row
        key={key}
        icon={icon}
        title={t(`settings.fields.${key}.title`)}
        hint={t(`settings.fields.${key}.hint`)}
        error={problems[key] ? t(problems[key]) : undefined}
        control={control}
      />
    );

  return (
    <div className="space-y-5">
      {!canConfigure && (
        <InfoBanner
          tone="info"
          icon={<Lock />}
          title={t("settings.readOnly")}
        />
      )}

      <Group title={t("settings.groups.matching")}>
        {row("price_tolerance_pct", <Percent />, number("price_tolerance_pct", "%"))}
        {row("qty_tolerance_pct", <Scale />, number("qty_tolerance_pct", "%"))}
        {row("tolerance_amount", <Wallet />, number("tolerance_amount", t("settings.amountUnit")))}
        {row("block_unmatched_invoice", <ShieldAlert />, toggle("block_unmatched_invoice"))}
      </Group>

      <Group title={t("settings.groups.receiving")}>
        {row("over_receipt_pct", <PackageCheck />, number("over_receipt_pct", "%"))}
        {row("over_receipt_requires_approval", <BadgeCheck />, toggle("over_receipt_requires_approval"))}
        {row("qc_required", <ClipboardCheck />, toggle("qc_required"))}
        {row("allow_future_receipt_date", <CalendarClock />, toggle("allow_future_receipt_date"))}
      </Group>

      <Group title={t("settings.groups.ordering")}>
        {row("require_po", <ClipboardCheck />, toggle("require_po"))}
        {row("award_justification_threshold", <Wallet />, number("award_justification_threshold", ""))}
        {row("rfq_link_valid_days", <Link2 />, number("rfq_link_valid_days", t("settings.daysUnit")))}
        {row(
          "default_tax_group_code",
          <Receipt />,
          <div className="w-56">
            <Select
              aria-label={t("settings.fields.default_tax_group_code.title")}
              dir={i18n.dir()}
              disabled={!canConfigure}
              value={draft.default_tax_group_code || NO_TAX}
              onValueChange={(value) => set("default_tax_group_code", value === NO_TAX ? "" : value)}
              options={[
                { value: NO_TAX, label: t("settings.noDefaultTax") },
                ...(taxGroups.data ?? [])
                  .filter((group) => group.isActive || group.code === draft.default_tax_group_code)
                  .map((group) => ({ value: group.code, label: group.name })),
              ]}
            />
          </div>,
        )}
      </Group>

      <Group title={t("settings.groups.returns")}>
        {row("unlinked_return_requires_approval", <Undo2 />, toggle("unlinked_return_requires_approval"))}
        {row("default_payment_terms_days", <Timer />, number("default_payment_terms_days", t("settings.daysUnit")))}
      </Group>

      {settings.updated_at && (
        <p className="flex items-center gap-1.5 type-caption text-fg-muted">
          <CalendarClock
            aria-hidden="true"
            className="size-3.5"
          />
          {t("settings.updatedAt", { date: formatDateTime(settings.updated_at, i18n.resolvedLanguage ?? "en") })}
        </p>
      )}

      {canConfigure && (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            disabled={!dirty || save.isPending}
            onClick={() => setDraft(settingsDraft(settings))}
          >
            {t("common.cancel")}
          </Button>
          <Button
            disabled={!dirty || Object.keys(problems).length > 0}
            isLoading={save.isPending}
            loadingText={t("common.saving")}
            onClick={onSave}
          >
            {t("common.save")}
          </Button>
        </div>
      )}
    </div>
  );
}

function Group({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h2 className="type-body font-semibold text-fg">{title}</h2>
      <div className="grid gap-3 lg:grid-cols-2">{children}</div>
    </section>
  );
}

function Row({
  icon,
  title,
  hint,
  error,
  control,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  error?: string;
  control: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="type-body-sm font-semibold text-fg">{title}</p>
          <p className="type-caption text-fg-secondary">{hint}</p>
          {error && <p className="type-caption text-danger">{error}</p>}
        </div>
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}
