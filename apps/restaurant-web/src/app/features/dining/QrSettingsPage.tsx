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
  Checkbox,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  useUsersList,
} from "../security/users/users.queries";

import {
  useFloor,
  usePageBranch,
  useQrSettings,
  useSaveQrSettings,
  useSaveSectionWaiters,
  useSectionWaiters,
  type QrSettings,
  type Section,
} from "./dining-common";

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
      <span>
        <span className="block type-body-sm font-semibold text-fg">{label}</span>
        <span className="type-caption text-fg-secondary">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function SettingsForm({
  branchId,
  data,
  staff,
}: {
  branchId: string;
  data: QrSettings;
  staff: { id: string; name: string }[];
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const save = useSaveQrSettings();
  const [values, setValues] = useState(data);
  const [minutes, setMinutes] = useState(String(data.escalation_minutes));
  const [dirty, setDirty] = useState(false);
  const minutesOk = /^\d+$/.test(minutes) && Number(minutes) >= 1 && Number(minutes) <= 120;
  const directOk = values.order_mode !== "direct" || Boolean(values.direct_user_id);

  const set = (patch: Partial<QrSettings>) => {
    setDirty(true);
    setValues((current) => ({ ...current, ...patch }));
  };

  return (
    <Card title={t("settings.title")} description={t("settings.hint")}>
      <LeavePageGuard when={dirty} />
      <Toggle label={t("settings.enabled")} hint={t("settings.enabledHint")} checked={values.qr_enabled} onChange={(qr_enabled) => set({ qr_enabled })} />
      <Toggle label={t("settings.hallOnly")} hint={t("settings.hallOnlyHint")} checked={values.hall_screen_only} onChange={(hall_screen_only) => set({ hall_screen_only })} />
      <Toggle label={t("settings.phone")} hint={t("settings.phoneHint")} checked={values.allow_phone_entry} onChange={(allow_phone_entry) => set({ allow_phone_entry })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="qr-mode" label={t("settings.mode")} description={t(`settings.modes.${values.order_mode}Hint`)}>
          <Select
            aria-label={t("settings.mode")}
            dir={i18n.dir()}
            value={values.order_mode}
            onValueChange={(order_mode) => set({ order_mode: order_mode as QrSettings["order_mode"] })}
            options={(["assisted", "direct"] as const).map((mode) => ({ value: mode, label: t(`settings.modes.${mode}`) }))}
          />
        </FormField>
        {values.order_mode === "direct" && (
          <FormField id="qr-direct" label={t("settings.directUser")} description={t("settings.directUserHint")} error={directOk ? undefined : t("errors.directUser")}>
            <Select
              aria-label={t("settings.directUser")}
              dir={i18n.dir()}
              value={values.direct_user_id ?? ""}
              placeholder={t("settings.chooseUser")}
              onValueChange={(direct_user_id) => set({ direct_user_id })}
              options={staff.map((user) => ({ value: user.id, label: user.name }))}
            />
          </FormField>
        )}
        <FormField id="qr-escalation" label={t("settings.escalation")} description={t("settings.escalationHint")} error={minutesOk ? undefined : t("errors.minutes")}>
          <Input
            id="qr-escalation"
            inputMode="numeric"
            dir="ltr"
            value={minutes}
            onChange={(event) => {
              setDirty(true);
              setMinutes(event.target.value.replace(/\D/g, ""));
            }}
          />
        </FormField>
      </div>
      <div className="flex justify-end">
        <Button
          disabled={!dirty || !minutesOk || !directOk || save.isPending}
          onClick={() => {
            void save
              .mutateAsync({ branchId, body: { qr_enabled: values.qr_enabled, hall_screen_only: values.hall_screen_only, allow_phone_entry: values.allow_phone_entry, order_mode: values.order_mode, escalation_minutes: Number(minutes), ...(values.order_mode === "direct" ? { direct_user_id: values.direct_user_id } : {}) } })
              .then(() => {
                setDirty(false);
                toast.success(t("settings.saved"));
              })
              .catch(showError);
          }}
        >
          {save.isPending ? t("common.saving") : t("common.save")}
        </Button>
      </div>
    </Card>
  );
}

/*
 * Who answers calls from a section's tables.
 * Nobody picked: the table's waiter.
 */
function SectionWaiters({
  section,
  staff,
}: {
  section: Section;
  staff: { id: string; name: string }[];
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const query = useSectionWaiters(section.id);
  const save = useSaveSectionWaiters();
  const [picked, setPicked] = useState<string[] | null>(null);
  const current = picked ?? query.data?.user_ids ?? [];

  return (
    <div className="space-y-2 rounded-card border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="type-body-sm font-semibold text-fg">{section.name}</p>
        <Button
          size="sm"
          variant="outline"
          disabled={picked === null || save.isPending}
          onClick={() => {
            void save
              .mutateAsync({ sectionId: section.id, userIds: current })
              .then(() => {
                setPicked(null);
                toast.success(t("waiters.saved"));
              })
              .catch(showError);
          }}
        >
          {t("common.save")}
        </Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {staff.map((user) => (
          <label key={user.id} className="flex items-center gap-2 type-body-sm text-fg">
            <Checkbox
              checked={current.includes(user.id)}
              onCheckedChange={(checked) => setPicked(checked === true ? [...current, user.id] : current.filter((id) => id !== user.id))}
            />
            <bdi>{user.name}</bdi>
          </label>
        ))}
      </div>
    </div>
  );
}

/*
 * ==========================================
 * QR SETTINGS — /dining/qr-settings (QR v1.0 §2)
 * ==========================================
 */
export function QrSettingsPage() {
  const { t } = useTranslation("restaurant/dining");
  const { branches } = useBranchContext();
  const [branchId, setBranchId] = usePageBranch();
  const settings = useQrSettings(branchId);
  const floor = useFloor(branchId);
  const users = useUsersList({ page: 1, limit: 100, status: "active" });
  const staff = (users.data?.items ?? []).map((user) => ({ id: user.id, name: user.fullName || user.username }));

  return (
    <section className="space-y-5">
      <PageHeader title={t("settings.pageTitle")} description={t("settings.pageDescription")} />
      <div className="max-w-xs">
        <Select aria-label={t("common.branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
      </div>
      {settings.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : settings.isError ? (
        <QueryErrorState
          error={settings.error}
          onRetry={() => {
            void settings.refetch();
          }}
        />
      ) : (
        <SettingsForm key={branchId} branchId={branchId} data={settings.data} staff={staff} />
      )}
      <Card title={t("waiters.title")} description={t("waiters.hint")}>
        {(floor.data?.sections ?? []).length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("waiters.noSections")}</p>
        ) : (
          (floor.data?.sections ?? []).filter((section) => section.is_active).map((section) => <SectionWaiters key={section.id} section={section} staff={staff} />)
        )}
      </Card>
    </section>
  );
}
