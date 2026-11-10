import {
  useMemo,
  useState,
} from "react";

import {
  Plus,
  Trash2,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useHeadOfficeCan,
} from "../../lib/use-head-office-can";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  pickName,
} from "../menu/menu-common";

import {
  Section,
} from "../menu/menu-ui";

import {
  PRM,
  useConflicts,
  useMarginPolicies,
  usePrmSettings,
  useSaveConflicts,
  useSaveMarginPolicies,
  useSavePrmSettings,
} from "./promotions-common";

import {
  usePrmErrorToast,
} from "./promotions-errors";

import {
  language,
  useMenuNames,
} from "./promotions-hooks";

import {
  BREACH_ACTIONS,
  FREE_ITEM_ACCOUNTING,
  FREE_ITEM_TAX,
  MANUAL_MODES,
  MARGIN_SCOPES,
  RESOLUTIONS,
  STACKING_MODES,
  VIP_PRECEDENCE,
  conflictsBody,
  conflictsFrom,
  conflictsProblems,
  marginPoliciesBody,
  marginPoliciesFrom,
  marginPoliciesProblems,
  rowKey,
  settingsBody,
  settingsProblems,
  settingsValues,
  type ConflictValues,
  type MarginPolicyValues,
  type SettingsValues,
} from "./promotions.logic";

import {
  ItemsPicker,
  PromotionSelect,
} from "./promotions-ui";

/*
 * ==========================================
 * PROMOTION SETTINGS — /promotions/settings
 * (PRM §6, head office only)
 * ==========================================
 *
 * How promotions combine, the discount ceiling,
 * manual discounts, approvals, free-item
 * accounting; margin policies; and which
 * promotions conflict. Each part saves alone.
 */
export function PromotionSettingsPage() {
  const { t } = useTranslation("restaurant/promotions");
  const [tab, setTab] = useState<"rules" | "margin" | "conflicts">("rules");

  return (
    <section className="space-y-5">
      <PageHeader title={t("settings.title")} description={t("settings.description")} />
      <SegmentedControl
        aria-label={t("settings.title")}
        dir={i18n.dir()}
        value={tab}
        onValueChange={(value) => setTab(value as typeof tab)}
        options={[
          { value: "rules", label: t("settings.rules") },
          { value: "margin", label: t("settings.margin") },
          { value: "conflicts", label: t("settings.conflicts") },
        ]}
      />
      {tab === "rules" && <RulesTab />}
      {tab === "margin" && <MarginTab />}
      {tab === "conflicts" && <ConflictsTab />}
    </section>
  );
}

function RulesTab() {
  const query = usePrmSettings();

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data === undefined) return <Skeleton className="h-96 w-full" />;

  return <SettingsForm key={JSON.stringify(query.data)} data={query.data} />;
}

function SettingsForm({
  data,
}: {
  data: unknown;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const showError = usePrmErrorToast();
  const canManage = useHeadOfficeCan(PRM.settings);
  const save = useSavePrmSettings();
  const before = settingsValues(data);
  const [values, setValues] = useState<SettingsValues>(before);
  const [tried, setTried] = useState(false);
  const problems = settingsProblems(values);
  const body = settingsBody(values, before);
  const dirty = Object.keys(body).length > 0;
  const shown = (key: keyof SettingsValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const field = (key: keyof SettingsValues, decimal = true) => (
    <FormField id={`prm-set-${key}`} label={t(`settings.fields.${key}`)} description={t(`settings.hints.${key}`)} error={shown(key)}>
      <Input id={`prm-set-${key}`} inputMode={decimal ? "decimal" : "numeric"} dir="ltr" disabled={!canManage} value={String(values[key])} onChange={(event) => set(key, event.target.value as never)} />
    </FormField>
  );
  const choice = (key: keyof SettingsValues, options: readonly string[]) => (
    <FormField id={`prm-set-${key}`} label={t(`settings.fields.${key}`)} description={t(`settings.hints.${key}`)}>
      <Select aria-label={t(`settings.fields.${key}`)} dir={i18n.dir()} disabled={!canManage} value={String(values[key])} onValueChange={(value) => set(key, value as never)} options={options.map((value) => ({ value, label: t(`settings.options.${value}`) }))} />
    </FormField>
  );
  const toggle = (key: "clear_discount_cap" | "require_approval") => (
    <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
      <span>
        {t(`settings.fields.${key}`)}
        <span className="block type-caption text-fg-secondary">{t(`settings.hints.${key}`)}</span>
      </span>
      <Switch checked={values[key]} disabled={!canManage} onCheckedChange={(value) => set(key, value)} />
    </label>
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

      <Section title={t("settings.combine")} description={t("settings.combineHint")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {choice("stacking_mode", STACKING_MODES)}
          {choice("vip_precedence", VIP_PRECEDENCE)}
          {field("best_combo_cap", false)}
        </div>
      </Section>

      <Section title={t("settings.ceiling")} description={t("settings.ceilingHint")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("max_total_discount_percent")}
          {field("max_total_discount_amount")}
        </div>
        {toggle("clear_discount_cap")}
        {choice("manual_discount_mode", MANUAL_MODES)}
      </Section>

      <Section title={t("settings.approvals")} description={t("settings.approvalsHint")}>
        {toggle("require_approval")}
        <div className="grid gap-4 sm:grid-cols-3">
          {field("finance_approval_threshold")}
          {field("finance_approval_discount_percent")}
          {field("simulation_required_budget")}
        </div>
      </Section>

      <Section title={t("settings.freeItems")} description={t("settings.freeItemsHint")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {choice("free_item_accounting", FREE_ITEM_ACCOUNTING)}
          {choice("free_item_tax_policy", FREE_ITEM_TAX)}
        </div>
        {values.free_item_accounting === "promotion_expense" && <InfoBanner tone="warning" title={t("settings.expenseNotReady")} />}
      </Section>

      <Section title={t("settings.coupons")}>{field("coupon_reserve_minutes", false)}</Section>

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

function MarginTab() {
  const query = useMarginPolicies();
  const initial = useMemo(() => marginPoliciesFrom(query.data), [query.data]);

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data === undefined) return <Skeleton className="h-64 w-full" />;

  return <MarginForm key={JSON.stringify(query.data)} initial={initial} />;
}

function MarginForm({
  initial,
}: {
  initial: MarginPolicyValues[];
}) {
  const { t } = useTranslation("restaurant/promotions");
  const showError = usePrmErrorToast();
  const canManage = useHeadOfficeCan(PRM.margin);
  const save = useSaveMarginPolicies();
  const names = useMenuNames();
  const lang = language();
  const [rows, setRows] = useState(initial);
  const [tried, setTried] = useState(false);
  const problems = marginPoliciesProblems(rows);
  const dirty = JSON.stringify(rows) !== JSON.stringify(initial);
  const patch = (key: string, change: Partial<MarginPolicyValues>) => setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));

  return (
    <Section title={t("margin.title")} description={t("margin.hint")}>
      <LeavePageGuard when={dirty && canManage} />
      {!canManage && <InfoBanner tone="info" title={t("settings.readOnly")} />}
      {rows.length === 0 && <p className="type-body-sm text-fg-secondary">{t("margin.none")}</p>}
      {rows.map((row) => (
        <div key={row.key} className="space-y-3 rounded-card border border-border p-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-end">
            <FormField id={`${row.key}-scope`} label={t("margin.scope")}>
              <Select aria-label={t("margin.scope")} dir={i18n.dir()} disabled={!canManage} value={row.scope_type} onValueChange={(value) => patch(row.key, { scope_type: value as MarginPolicyValues["scope_type"], scope_ref_id: "" })} options={MARGIN_SCOPES.map((value) => ({ value, label: t(`margin.scopes.${value}`) }))} />
            </FormField>
            <FormField id={`${row.key}-action`} label={t("margin.action")}>
              <Select aria-label={t("margin.action")} dir={i18n.dir()} disabled={!canManage} value={row.breach_action} onValueChange={(value) => patch(row.key, { breach_action: value as MarginPolicyValues["breach_action"] })} options={BREACH_ACTIONS.map((value) => ({ value, label: t(`margin.actions.${value}`) }))} />
            </FormField>
            <FormField id={`${row.key}-min`} label={t("margin.minPercent")}>
              <Input id={`${row.key}-min`} inputMode="decimal" dir="ltr" disabled={!canManage} value={row.min_margin_percent} onChange={(event) => patch(row.key, { min_margin_percent: event.target.value })} />
            </FormField>
            {canManage && <IconButton type="button" variant="ghost" aria-label={t("margin.remove")} icon={<Trash2 className="text-danger" />} onClick={() => setRows((current) => current.filter((other) => other.key !== row.key))} />}
          </div>
          {row.scope_type === "category" && (
            <Select
              aria-label={t("margin.scopes.category")}
              dir={i18n.dir()}
              disabled={!canManage}
              value={row.scope_ref_id || undefined}
              placeholder={t("picker.categories")}
              onValueChange={(value) => patch(row.key, { scope_ref_id: value })}
              options={names.categories.map((category) => ({ value: category.id, label: pickName(category, lang) }))}
            />
          )}
          {row.scope_type === "item" &&
            (row.scope_ref_id ? (
              <div className="flex items-center justify-between gap-2 rounded-control border border-border p-2 type-body-sm">
                <bdi>{names.item(row.scope_ref_id)}</bdi>
                {canManage && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => patch(row.key, { scope_ref_id: "" })}>
                    {t("margin.change")}
                  </Button>
                )}
              </div>
            ) : (
              <ItemsPicker id={`${row.key}-item`} label={t("margin.scopes.item")} value={[]} max={1} onChange={(ids) => patch(row.key, { scope_ref_id: ids[0] ?? "" })} />
            ))}
          {tried && problems[row.key] && <p className="type-caption text-danger">{t(problems[row.key] ?? "")}</p>}
        </div>
      ))}
      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="outline" size="sm" disabled={rows.length >= 500} onClick={() => setRows((current) => [...current, { key: rowKey("mp"), scope_type: current.some((row) => row.scope_type === "tenant") ? "category" : "tenant", scope_ref_id: "", min_margin_percent: "", breach_action: "warn" }])}>
            <Plus aria-hidden="true" className="size-4" />
            {t("margin.add")}
          </Button>
          <Button
            disabled={!dirty || save.isPending}
            onClick={() => {
              setTried(true);

              if (Object.keys(problems).length) return;

              void save
                .mutateAsync(marginPoliciesBody(rows))
                .then(() => toast.success(t("margin.saved")))
                .catch(showError);
            }}
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </Section>
  );
}

function ConflictsTab() {
  const query = useConflicts();
  const initial = useMemo(() => conflictsFrom(query.data), [query.data]);

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data === undefined) return <Skeleton className="h-64 w-full" />;

  return <ConflictsForm key={JSON.stringify(query.data)} initial={initial} />;
}

function ConflictsForm({
  initial,
}: {
  initial: ConflictValues[];
}) {
  const { t } = useTranslation("restaurant/promotions");
  const showError = usePrmErrorToast();
  const canManage = useHeadOfficeCan(PRM.stacking);
  const save = useSaveConflicts();
  const [rows, setRows] = useState(initial);
  const [tried, setTried] = useState(false);
  const problems = conflictsProblems(rows);
  const dirty = JSON.stringify(rows) !== JSON.stringify(initial);
  const patch = (key: string, change: Partial<ConflictValues>) => setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));

  return (
    <Section title={t("conflicts.title")} description={t("conflicts.hint")}>
      <LeavePageGuard when={dirty && canManage} />
      {!canManage && <InfoBanner tone="info" title={t("settings.readOnly")} />}
      {rows.length === 0 && <p className="type-body-sm text-fg-secondary">{t("conflicts.none")}</p>}
      {rows.map((row) => (
        <div key={row.key} className="space-y-2 rounded-card border border-border p-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
            <FormField id={`${row.key}-a`} label={t("conflicts.first")}>
              <PromotionSelect label={t("conflicts.first")} value={row.promotion_code} onChange={(value) => patch(row.key, { promotion_code: value })} />
            </FormField>
            <FormField id={`${row.key}-b`} label={t("conflicts.second")}>
              <PromotionSelect label={t("conflicts.second")} value={row.conflicting_code} onChange={(value) => patch(row.key, { conflicting_code: value })} />
            </FormField>
            <FormField id={`${row.key}-r`} label={t("conflicts.resolution")}>
              <Select aria-label={t("conflicts.resolution")} dir={i18n.dir()} disabled={!canManage} value={row.resolution} onValueChange={(value) => patch(row.key, { resolution: value as ConflictValues["resolution"] })} options={RESOLUTIONS.map((value) => ({ value, label: t(`conflicts.resolutions.${value}`) }))} />
            </FormField>
            {canManage && <IconButton type="button" variant="ghost" aria-label={t("conflicts.remove")} icon={<Trash2 className="text-danger" />} onClick={() => setRows((current) => current.filter((other) => other.key !== row.key))} />}
          </div>
          {tried && problems[row.key] && <p className="type-caption text-danger">{t(problems[row.key] ?? "")}</p>}
        </div>
      ))}
      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="outline" size="sm" disabled={rows.length >= 500} onClick={() => setRows((current) => [...current, { key: rowKey("cf"), promotion_code: "", conflicting_code: "", resolution: "block_both" }])}>
            <Plus aria-hidden="true" className="size-4" />
            {t("conflicts.add")}
          </Button>
          <Button
            disabled={!dirty || save.isPending}
            onClick={() => {
              setTried(true);

              if (Object.keys(problems).length) return;

              void save
                .mutateAsync(conflictsBody(rows))
                .then(() => toast.success(t("conflicts.saved")))
                .catch(showError);
            }}
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </Section>
  );
}
