import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Checkbox,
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
  RCP,
  useKitchenSettings,
  useSaveKitchenSettings,
  type KitchenSettings,
} from "./recipes-common";

import {
  plainQty,
  settingsBody,
  settingsProblems,
  type SettingsValues,
} from "./recipes-logic";

import {
  roleLabel,
} from "../security/roles/role-logic";

function valuesOf(data: KitchenSettings): SettingsValues {
  return {
    approvers: [...data.approver_role_codes],
    warning: plainQty(data.food_cost_warning_pct),
    critical: plainQty(data.food_cost_critical_pct),
    substitute: plainQty(data.substitute_approval_pct),
    yieldGap: plainQty(data.yield_variance_warning_pts),
    interval: String(data.auto_86_interval_minutes ?? 5),
  };
}

function SettingsForm({
  data,
}: {
  data: KitchenSettings;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const save =
    useSaveKitchenSettings();

  const kitchen =
    useCan(RCP.settingsConfigure);

  const cost =
    useCan(RCP.settingsCost);

  const [
    values,
    setValues,
  ] =
    useState(() => valuesOf(data));

  const [
    dirty,
    setDirty,
  ] =
    useState(false);

  const problems =
    settingsProblems(values);

  const set =
    (patch: Partial<SettingsValues>) => {
      setDirty(true);
      setValues((current) => ({ ...current, ...patch }));
    };

  const shown =
    (field: keyof SettingsValues, allowed: boolean) => (dirty && allowed && problems[field] ? t(problems[field]) : undefined);

  const blocking =
    (kitchen && (problems.approvers || problems.yieldGap || problems.interval)) || (cost && (problems.warning || problems.critical || problems.substitute));

  const number =
    (field: "warning" | "critical" | "substitute" | "yieldGap" | "interval", allowed: boolean, label: string, hint: string) => (
      <FormField
        id={`kitchen-${field}`}
        label={label}
        description={hint}
        error={shown(field, allowed)}
      >
        <Input
          id={`kitchen-${field}`}
          inputMode="decimal"
          dir="ltr"
          disabled={!allowed}
          value={values[field]}
          onChange={(event) => set({ [field]: event.target.value })}
        />
      </FormField>
    );

  return (
    <div className="space-y-5">
      <LeavePageGuard when={dirty} />

      {!kitchen && cost && (
        <InfoBanner
          tone="info"
          title={t("settings.costOnly")}
        />
      )}

      <Section
        title={t("settings.approvalTitle")}
        description={t("settings.approvalHint")}
      >
        <div className="grid gap-2 sm:grid-cols-3">
          {data.available_roles.map((role) => (
            <label
              key={role.code}
              className="flex items-center gap-2 type-body-sm text-fg"
            >
              <Checkbox
                checked={values.approvers.includes(role.code)}
                disabled={!kitchen}
                onCheckedChange={(checked) => set({ approvers: checked === true ? [...values.approvers, role.code] : values.approvers.filter((code) => code !== role.code) })}
              />
              {roleLabel({ code: role.code, name: role.name })}
            </label>
          ))}
        </div>
        {shown("approvers", kitchen) && <p className="type-caption text-danger">{shown("approvers", kitchen)}</p>}
      </Section>

      <Section title={t("settings.costTitle")}>
        <div className="grid gap-4 sm:grid-cols-3">
          {number("warning", cost, t("settings.warning"), t("settings.warningHint"))}
          {number("critical", cost, t("settings.critical"), t("settings.criticalHint"))}
          {number("substitute", cost, t("settings.substitute"), t("settings.substituteHint"))}
        </div>
      </Section>

      <Section title={t("settings.kitchenTitle")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {number("yieldGap", kitchen, t("settings.yieldGap"), t("settings.yieldGapHint"))}
          {number("interval", kitchen, t("settings.interval"), data.auto_86_last_run_at ? t("settings.lastRun", { time: formatDateTime(data.auto_86_last_run_at, language) }) : t("settings.intervalHint"))}
        </div>
      </Section>

      {(kitchen || cost) && (
        <div className="flex justify-end">
          <Button
            disabled={!dirty || Boolean(blocking) || save.isPending}
            onClick={() => {
              void save
                .mutateAsync(settingsBody(values, { kitchen, cost }))
                .then((next) => {
                  setValues(valuesOf(next));
                  setDirty(false);
                  toast.success(t("settings.saved"));
                })
                .catch(showError);
            }}
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </div>
  );
}

/*
 * ==========================================
 * KITCHEN SETTINGS — /recipes/settings (§2, §13)
 * ==========================================
 *
 * Who approves recipes, the food-cost limits,
 * when a substitute needs approval, and how
 * often Auto 86 checks stock. An accountant
 * changes the cost limits only.
 */
export function KitchenSettingsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const query =
    useKitchenSettings();

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />
      {query.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : query.isError ? (
        <QueryErrorState
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : (
        <SettingsForm
          key={query.data.updated_at ?? "settings"}
          data={query.data}
        />
      )}
    </section>
  );
}
