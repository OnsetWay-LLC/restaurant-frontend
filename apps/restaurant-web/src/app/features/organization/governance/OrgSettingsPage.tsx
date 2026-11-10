import {
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  Save,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  SectionCard,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  ORG,
  useOrgSettings,
  useSaveOrgSettings,
} from "./governance-api";

import {
  useOrgErrorToast,
} from "./governance-errors";

import {
  settingsBody,
  settingsProblems,
  settingsValues,
  type SettingsField,
  type SettingsValues,
} from "./governance.logic";

import type {
  OrgSettings,
} from "./governance-types";

import {
  PageShell,
} from "./governance-ui";

import {
  useGt,
} from "./governance-hooks";

function ToggleRow({ label, hint, checked, disabled, onChange }: { label: string; hint: string; checked: boolean; disabled: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-start justify-between gap-4">
      <span className="min-w-0">
        <span className="block type-body-sm font-medium text-fg">{label}</span>
        <span className="block type-caption text-fg-secondary">{hint}</span>
      </span>
      <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </label>
  );
}

/*
 * ==========================================
 * ORGANISATION SETTINGS — /organization/settings (N6 §10)
 * ==========================================
 */
function SettingsForm({ settings }: { settings: OrgSettings }) {
  const { t } = useGt();
  const canEdit = useCan(ORG.settingsManage);
  const showError = useOrgErrorToast();
  const save = useSaveOrgSettings();
  const before = useMemo(() => settingsValues(settings), [settings]);
  const [values, setValues] = useState<SettingsValues>(before);
  const [tried, setTried] = useState(false);

  const problems = settingsProblems(values);
  const body = settingsBody(values, before);
  const dirty = Object.keys(body).length > 0;
  const set = (patch: Partial<SettingsValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: SettingsField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const number = (field: SettingsField, label: string, hint: string, suffix?: ReactNode) => (
    <FormField id={`set-${field}`} label={label} description={hint} error={error(field)}>
      <div className="flex items-center gap-2">
        <Input id={`set-${field}`} dir="ltr" inputMode="numeric" className="max-w-[10rem]" disabled={!canEdit} value={values[field] as string} onChange={(event) => set({ [field]: event.target.value.replace(/[^\d.]/g, "") } as Partial<SettingsValues>)} />
        {suffix && <span className="type-caption text-fg-secondary">{suffix}</span>}
      </div>
    </FormField>
  );

  return (
    <PageShell
      title={t("settings.title")}
      description={t("settings.description")}
      actions={
        canEdit ? (
          <Button
            disabled={!dirty || save.isPending}
            onClick={async () => {
              setTried(true);

              if (Object.keys(problems).length) return;

              try {
                await save.mutateAsync(body);
                toast.success(t("settings.saved"));
              } catch (failure) {
                showError(failure);
              }
            }}
          >
            <Save aria-hidden="true" className="size-4" />
            {t("common.save")}
          </Button>
        ) : undefined
      }
    >
      <SectionCard title={t("settings.activation")}>
        <div className="space-y-4">
          <ToggleRow label={t("settings.enforceActivation")} hint={t("settings.enforceActivationHint")} checked={values.enforce_activation} disabled={!canEdit} onChange={(value) => set({ enforce_activation: value })} />
          {values.enforce_activation && !before.enforce_activation && <InfoBanner tone="warning" title={t("settings.enforceWarning")} description={t("settings.enforceWarningHint")} />}
          {number("activation_notice_days", t("settings.activationNotice"), t("settings.activationNoticeHint"), t("settings.days"))}
        </div>
      </SectionCard>
      <SectionCard title={t("settings.intercompany")}>
        <div className="space-y-4">
          <ToggleRow label={t("settings.autoReconcile")} hint={t("settings.autoReconcileHint")} checked={values.ic_auto_reconcile} disabled={!canEdit} onChange={(value) => set({ ic_auto_reconcile: value })} />
          {number("ic_reconcile_day", t("settings.reconcileDay"), t("settings.reconcileDayHint"))}
          {number("ic_variance_tolerance", t("settings.tolerance"), t("settings.toleranceHint"))}
        </div>
      </SectionCard>
      <SectionCard title={t("settings.other")}>
        <div className="space-y-4">
          {number("account_request_sla_hours", t("settings.sla"), t("settings.slaHint"), t("settings.hours"))}
          {number("tax_identity_notice_days", t("settings.taxNotice"), t("settings.taxNoticeHint"), t("settings.days"))}
          {number("max_dimensions", t("settings.maxDimensions"), t("settings.maxDimensionsHint"))}
        </div>
      </SectionCard>
    </PageShell>
  );
}

export function OrgSettingsPage() {
  const query = useOrgSettings();

  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError || !query.data) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;

  return <SettingsForm key={query.dataUpdatedAt} settings={query.data} />;
}
