import {
  useState,
} from "react";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  useTerminals,
} from "../pos/pos-common";

import {
  useUsersList,
} from "../security/users/users.queries";

import {
  SeoCard,
} from "./SeoCard";

import {
  directSettingsProblems,
  useDirectSettings,
  useSaveDirectSettings,
  type DirectSettings,
} from "./direct-common";

type Flag = "online_enabled" | "accept_delivery" | "accept_pickup" | "accept_dine_in" | "accept_scheduled" | "cod_enabled" | "online_payment_enabled" | "guest_checkout_enabled" | "require_allergen_ack" | "auto_send_to_kitchen";

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
      <span>
        <span className="block type-body-sm font-semibold text-fg">{label}</span>
        {hint && <span className="type-caption text-fg-secondary">{hint}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function SettingsForm({
  branchId,
  data,
}: {
  branchId: string;
  data: DirectSettings;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const save = useSaveDirectSettings();
  const terminals = useTerminals({ branch_id: branchId, status: "active", limit: 100 });
  const users = useUsersList({ page: 1, limit: 100, status: "active" });
  const [flags, setFlags] = useState<Record<Flag, boolean>>({
    online_enabled: Boolean(data.online_enabled),
    accept_delivery: Boolean(data.accept_delivery),
    accept_pickup: Boolean(data.accept_pickup),
    accept_dine_in: Boolean(data.accept_dine_in),
    accept_scheduled: Boolean(data.accept_scheduled),
    cod_enabled: Boolean(data.cod_enabled),
    online_payment_enabled: Boolean(data.online_payment_enabled),
    guest_checkout_enabled: Boolean(data.guest_checkout_enabled),
    require_allergen_ack: Boolean(data.require_allergen_ack),
    auto_send_to_kitchen: Boolean(data.auto_send_to_kitchen),
  });
  const [prep, setPrep] = useState(String(data.min_prep_minutes ?? 30));
  const [days, setDays] = useState(String(data.schedule_max_days ?? 7));
  const [codMax, setCodMax] = useState(data.cod_max_amount === null || data.cod_max_amount === undefined ? "" : String(Number(data.cod_max_amount)));
  const [noticeAr, setNoticeAr] = useState(data.allergen_notice?.ar ?? "");
  const [noticeEn, setNoticeEn] = useState(data.allergen_notice?.en ?? "");
  const [terminal, setTerminal] = useState(data.pos_terminal_id ?? "");
  const [user, setUser] = useState(data.pos_user_id ?? "");
  const [dirty, setDirty] = useState(false);
  const problems = directSettingsProblems({ prep, days, codMax });
  const staff = (users.data?.items ?? []).map((row) => ({ value: row.id, label: row.fullName || row.username }));
  const posTerminals = (terminals.data?.items ?? []).filter((row) => (row as { kind?: string }).kind !== "kiosk").map((row) => ({ value: row.id, label: row.name }));
  const flag = (key: Flag, hint = true) => (
    <Toggle
      label={t(`online.flags.${key}`)}
      hint={hint ? t(`online.flags.${key}Hint`) : undefined}
      checked={flags[key]}
      onChange={(value) => {
        setDirty(true);
        setFlags((current) => ({ ...current, [key]: value }));
      }}
    />
  );
  const text = (set: (value: string) => void, digits = false) => (event: { target: { value: string } }) => {
    setDirty(true);
    set(digits ? event.target.value.replace(/\D/g, "") : event.target.value);
  };

  return (
    <>
      <LeavePageGuard when={dirty} />
      <Card title={t("online.channelTitle")} description={t("online.channelHint")}>
        {flag("online_enabled")}
        <div className="grid gap-3 sm:grid-cols-2">
          {flag("accept_delivery", false)}
          {flag("accept_pickup", false)}
          {flag("accept_dine_in", false)}
          {flag("accept_scheduled", false)}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="online-prep" label={t("online.prep")} description={t("online.prepHint")} error={problems.prep ? t(problems.prep) : undefined}>
            <Input id="online-prep" inputMode="numeric" dir="ltr" value={prep} onChange={text(setPrep, true)} />
          </FormField>
          {flags.accept_scheduled && (
            <FormField id="online-days" label={t("online.days")} description={t("online.daysHint")} error={problems.days ? t(problems.days) : undefined}>
              <Input id="online-days" inputMode="numeric" dir="ltr" value={days} onChange={text(setDays, true)} />
            </FormField>
          )}
        </div>
      </Card>

      <Card title={t("online.payTitle")} description={t("online.payHint")}>
        {flag("cod_enabled")}
        {flags.cod_enabled && (
          <FormField id="online-cod-max" label={t("online.codMax")} description={t("online.codMaxHint")} error={problems.codMax ? t(problems.codMax) : undefined}>
            <Input id="online-cod-max" inputMode="decimal" dir="ltr" value={codMax} onChange={text(setCodMax)} />
          </FormField>
        )}
        {flag("online_payment_enabled")}
        {flag("guest_checkout_enabled")}
      </Card>

      <Card title={t("online.allergenTitle")} description={t("online.allergenHint")}>
        {flag("require_allergen_ack")}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="online-notice-ar" label={t("online.noticeAr")}>
            <Textarea id="online-notice-ar" dir="rtl" lang="ar" rows={3} maxLength={500} value={noticeAr} onChange={text(setNoticeAr)} />
          </FormField>
          <FormField id="online-notice-en" label={t("online.noticeEn")}>
            <Textarea id="online-notice-en" dir="ltr" lang="en" rows={3} maxLength={500} value={noticeEn} onChange={text(setNoticeEn)} />
          </FormField>
        </div>
      </Card>

      <Card title={t("online.posTitle")} description={t("online.posHint")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="online-terminal" label={t("online.terminal")} description={t("online.terminalHint")}>
            <Select aria-label={t("online.terminal")} dir={i18n.dir()} value={terminal || "none"} onValueChange={(value) => { setDirty(true); setTerminal(value === "none" ? "" : value); }} options={[{ value: "none", label: t("online.notSet") }, ...posTerminals]} />
          </FormField>
          <FormField id="online-user" label={t("online.user")} description={t("online.userHint")}>
            <Select aria-label={t("online.user")} dir={i18n.dir()} value={user || "none"} onValueChange={(value) => { setDirty(true); setUser(value === "none" ? "" : value); }} options={[{ value: "none", label: t("online.notSet") }, ...staff]} />
          </FormField>
        </div>
        {flag("auto_send_to_kitchen")}
      </Card>

      <div className="flex justify-end">
        <Button
          disabled={!dirty || Object.keys(problems).length > 0 || save.isPending}
          onClick={() => {
            void save
              .mutateAsync({
                branchId,
                body: {
                  ...flags,
                  min_prep_minutes: Number(prep),
                  schedule_max_days: Number(days),
                  cod_max_amount: codMax.trim() ? codMax.trim() : null,
                  allergen_notice: { ar: noticeAr.trim(), en: noticeEn.trim() },
                  pos_terminal_id: terminal || null,
                  pos_user_id: user || null,
                },
              })
              .then(() => {
                setDirty(false);
                toast.success(t("online.saved"));
              })
              .catch(showError);
          }}
        >
          {save.isPending ? t("common.saving") : t("common.save")}
        </Button>
      </div>
    </>
  );
}

/*
 * ==========================================
 * ONLINE ORDERING — /dining/online-settings (C1 §7)
 * ==========================================
 *
 * Per branch: whether the restaurant's own
 * website / app takes orders, which kinds, how
 * guests pay, the allergy notice, and the POS
 * device and staff member the orders go under.
 * A branch never set up stays off.
 */
export function OnlineSettingsPage() {
  const { t } = useTranslation("restaurant/dining");
  const { branches } = useBranchContext();
  const [branchId, setBranchId] = usePageBranch();
  const settings = useDirectSettings(branchId);

  return (
    <section className="space-y-5">
      <PageHeader title={t("online.settingsTitle")} description={t("online.settingsDescription")} />
      <div className="max-w-xs">
        <Select aria-label={t("common.branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
      </div>
      {settings.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : settings.isError ? (
        <QueryErrorState error={settings.error} onRetry={() => void settings.refetch()} />
      ) : (
        <SettingsForm key={branchId} branchId={branchId} data={settings.data} />
      )}
      {branchId && <SeoCard key={branchId} branchId={branchId} />}
    </section>
  );
}
