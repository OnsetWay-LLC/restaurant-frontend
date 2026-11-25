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
  Badge,
  Button,
  Checkbox,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  RadioGroup,
  RadioGroupItem,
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
  NamesFields,
} from "../menu/menu-ui";

import {
  useMenuLanguages,
} from "../menu/use-menu-languages";

import {
  useUsersList,
} from "../security/users/users.queries";

import {
  useTerminals,
} from "../pos/pos-common";

import {
  KIOSK_START_MAX,
  KIOSK_TEXT_FIELDS,
  KIOSK_WELCOME_MAX,
  kioskProblems,
  kioskTexts,
  ORDER_STARTS,
  orderStartOf,
  saveDroppingUnknown,
  TABLE_QR_FIELDS,
  TABLE_QR_MODES,
  tableQrModeOf,
  withoutFields,
  useFloor,
  usePageBranch,
  useQrSettings,
  qrKioskBody,
  qrTableBody,
  useSaveQrSettings,
  useSaveSectionWaiters,
  useSectionWaiters,
  type KioskCardProvider,
  type QrSettings,
  type Section,
} from "./dining-common";

import {
  BrandingHint,
} from "./BrandingHint";

import {
  KioskPrinterLink,
} from "../settings/printers/KioskPrinterLink";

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

/*
 * One required choice: a title, then a card per
 * option with its own hint.
 */
function Choice<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  options: readonly { value: T; label: string; hint: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-2">
      <p id={id} className="type-body-sm font-semibold text-fg">{label}</p>
      <RadioGroup dir={i18n.dir()} aria-labelledby={id} aria-required="true" value={value} onValueChange={(next) => onChange(next as T)} className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label key={option.value} className="flex cursor-pointer items-start gap-3 rounded-card border border-border p-3 transition-colors has-[[data-state=checked]]:border-brand-primary has-[[data-state=checked]]:bg-surface-muted/60">
            <RadioGroupItem value={option.value} className="mt-0.5" aria-describedby={`${id}-${option.value}-hint`} />
            <span className="min-w-0 space-y-0.5">
              <span className="block type-body-sm font-semibold text-fg">{option.label}</span>
              <span id={`${id}-${option.value}-hint`} className="block type-caption text-fg-secondary">{option.hint}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </div>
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

  /*
   * The server doesn't take the table QR mode
   * yet: the rest is saved, the choice waits.
   */
  const [modePending, setModePending] = useState(false);
  const tableMode = tableQrModeOf(values);
  const orderStart = orderStartOf(values);
  const ordering = tableMode === "order";
  const minutesOk = /^\d+$/.test(minutes) && Number(minutes) >= 1 && Number(minutes) <= 120;
  const directOk = !ordering || values.order_mode !== "direct" || Boolean(values.direct_user_id);

  const set = (patch: Partial<QrSettings>) => {
    setDirty(true);
    setValues((current) => ({ ...current, ...patch }));
  };

  return (
    <Card title={t("settings.title")} description={t("settings.hint")}>
      <LeavePageGuard when={dirty} />
      <Toggle label={t("settings.enabled")} hint={t("settings.enabledHint")} checked={values.qr_enabled} onChange={(qr_enabled) => set({ qr_enabled })} />
      <div className="space-y-4 rounded-card border border-border p-3">
        {modePending && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="warning">{t("settings.modeNotConnected")}</Badge>
          </div>
        )}
        {modePending && <InfoBanner tone="neutral" title={t("settings.modePendingTitle")} description={t("settings.modePendingHint")} />}
        <Choice
          id="qr-table-mode"
          label={t("settings.tableMode")}
          value={tableMode}
          onChange={(table_qr_mode) => set({ table_qr_mode })}
          options={TABLE_QR_MODES.map((mode) => ({ value: mode, label: t(`settings.tableModes.${mode}`), hint: t(`settings.tableModes.${mode}Hint`) }))}
        />
        {ordering && (
          <Choice
            id="qr-order-start"
            label={t("settings.orderStart")}
            value={orderStart}
            onChange={(order_start) => set({ order_start })}
            options={ORDER_STARTS.map((start) => ({ value: start, label: t(`settings.orderStarts.${start}`), hint: t(`settings.orderStarts.${start}Hint`) }))}
          />
        )}
      </div>
      <Toggle label={t("settings.hallOnly")} hint={t("settings.hallOnlyHint")} checked={values.hall_screen_only} onChange={(hall_screen_only) => set({ hall_screen_only })} />
      <Toggle label={t("settings.phone")} hint={t("settings.phoneHint")} checked={values.allow_phone_entry} onChange={(allow_phone_entry) => set({ allow_phone_entry })} />
      <div className="grid gap-4 sm:grid-cols-2">
        {ordering && (
          <FormField id="qr-mode" label={t("settings.mode")} description={t(`settings.modes.${values.order_mode}Hint`)}>
            <Select
              aria-label={t("settings.mode")}
              dir={i18n.dir()}
              value={values.order_mode}
              onValueChange={(order_mode) => set({ order_mode: order_mode as QrSettings["order_mode"] })}
              options={(["assisted", "direct"] as const).map((mode) => ({ value: mode, label: t(`settings.modes.${mode}`) }))}
            />
          </FormField>
        )}
        {ordering && values.order_mode === "direct" && (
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
            const body: Partial<QrSettings> = {
              ...qrKioskBody(data),
              qr_enabled: values.qr_enabled,
              hall_screen_only: values.hall_screen_only,
              allow_phone_entry: values.allow_phone_entry,
              order_mode: values.order_mode,
              escalation_minutes: Number(minutes),
              ...(values.order_mode === "direct" ? { direct_user_id: values.direct_user_id } : {}),
              table_qr_mode: tableMode,
              order_start: orderStart,
            };

            void saveDroppingUnknown((next) => save.mutateAsync({ branchId, body: next }), modePending ? withoutFields(body, TABLE_QR_FIELDS) : body, [TABLE_QR_FIELDS])
              .then((dropped) => {
                setDirty(false);

                if (dropped.length > 0) {
                  setModePending(true);
                  toast.warning(t("settings.savedWithoutMode"));
                } else {
                  toast.success(t("settings.saved"));
                }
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
 * The kiosk in this branch (Q1 §4.4): how guests
 * pay, when it goes back to the start screen,
 * who the orders go under, the POS device that
 * takes them, and the card reader's provider.
 */
function KioskSettings({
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
  const terminals = useTerminals({ branch_id: branchId, status: "active", limit: 100 });
  const [payments, setPayments] = useState<("card" | "counter")[]>(data.kiosk_payments?.length ? data.kiosk_payments : ["card"]);
  const [idle, setIdle] = useState(String(data.kiosk_idle_seconds ?? 60));
  const [user, setUser] = useState(data.kiosk_user_id ?? "");
  const [terminal, setTerminal] = useState(data.kiosk_pos_terminal_id ?? "");
  const [provider, setProvider] = useState<KioskCardProvider>(data.kiosk_card_provider ?? "disabled");
  const [connector, setConnector] = useState(data.kiosk_card_connector_code ?? "");
  const languages = useMenuLanguages();
  const [welcome, setWelcome] = useState<Record<string, string>>(data.kiosk_welcome_text ?? {});
  const [startLabel, setStartLabel] = useState<Record<string, string>>(data.kiosk_start_label ?? {});
  const [textsTouched, setTextsTouched] = useState(false);
  const [textsPending, setTextsPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const problems = kioskProblems({ payments, idle, provider, connector });
  const hadTexts = Boolean(data.kiosk_welcome_text || data.kiosk_start_label);
  const posTerminals = (terminals.data?.items ?? []).filter((row) => (row as { kind?: string }).kind !== "kiosk");
  const touch = () => setDirty(true);

  return (
    <Card title={t("kiosk.settingsTitle")} description={t("kiosk.settingsHint")}>
      <LeavePageGuard when={dirty} />
      <KioskPrinterLink branchId={branchId} />
      <div className="space-y-2">
        <p className="type-body-sm font-semibold text-fg">{t("kiosk.payments")}</p>
        <div className="flex flex-wrap gap-4">
          {(["card", "counter"] as const).map((value) => (
            <label key={value} className="flex items-center gap-2 type-body-sm text-fg">
              <Checkbox
                checked={payments.includes(value)}
                onCheckedChange={(checked) => {
                  touch();
                  setPayments((current) => (checked === true ? [...current.filter((other) => other !== value), value] : current.filter((other) => other !== value)));
                }}
              />
              {t(`kiosk.pay.${value}`)}
            </label>
          ))}
        </div>
        {problems.payments && <p className="type-caption text-danger">{t(problems.payments)}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="kiosk-idle" label={t("kiosk.idle")} description={t("kiosk.idleHint")} error={problems.idle ? t(problems.idle) : undefined}>
          <Input id="kiosk-idle" inputMode="numeric" dir="ltr" value={idle} onChange={(event) => { touch(); setIdle(event.target.value.replace(/\D/g, "")); }} />
        </FormField>
        <FormField id="kiosk-user" label={t("kiosk.user")} description={t("kiosk.userHint")}>
          <Select
            aria-label={t("kiosk.user")}
            dir={i18n.dir()}
            value={user || "auto"}
            onValueChange={(value) => { touch(); setUser(value === "auto" ? "" : value); }}
            options={[{ value: "auto", label: t("kiosk.auto") }, ...staff.map((row) => ({ value: row.id, label: row.name }))]}
          />
        </FormField>
        <FormField id="kiosk-terminal" label={t("kiosk.terminal")} description={t("kiosk.terminalHint")}>
          <Select
            aria-label={t("kiosk.terminal")}
            dir={i18n.dir()}
            value={terminal || "auto"}
            onValueChange={(value) => { touch(); setTerminal(value === "auto" ? "" : value); }}
            options={[{ value: "auto", label: t("kiosk.auto") }, ...posTerminals.map((row) => ({ value: row.id, label: row.name }))]}
          />
        </FormField>
        <FormField id="kiosk-provider" label={t("kiosk.provider")} description={t(`kiosk.providers.${provider}Hint`)}>
          <Select
            aria-label={t("kiosk.provider")}
            dir={i18n.dir()}
            value={provider}
            onValueChange={(value) => { touch(); setProvider(value as KioskCardProvider); }}
            options={(["disabled", "mock", "connector"] as const).map((value) => ({ value, label: t(`kiosk.providers.${value}`) }))}
          />
        </FormField>
        {provider === "connector" && (
          <FormField id="kiosk-connector" label={t("kiosk.connector")} description={t("kiosk.connectorHint")} error={problems.connector ? t(problems.connector) : undefined}>
            <Input id="kiosk-connector" dir="ltr" maxLength={100} value={connector} onChange={(event) => { touch(); setConnector(event.target.value); }} />
          </FormField>
        )}
      </div>
      <div className="space-y-3 rounded-card border border-border p-3">
        <div className="space-y-1">
          <p className="flex flex-wrap items-center gap-2 type-body-sm font-semibold text-fg">
            {t("kiosk.welcomeTitle")}
            {textsPending && <Badge variant="warning">{t("kiosk.textsNotConnected")}</Badge>}
          </p>
          <p className="type-caption text-fg-secondary">{t("kiosk.welcomeHint")}</p>
        </div>
        {textsPending && <InfoBanner tone="neutral" title={t("kiosk.textsPendingTitle")} description={t("kiosk.textsPendingHint")} />}
        <NamesFields
          id="kiosk-welcome"
          label={t("kiosk.welcome")}
          optional
          languages={languages}
          max={KIOSK_WELCOME_MAX}
          value={welcome}
          onChange={(next) => {
            touch();
            setTextsTouched(true);
            setWelcome(next);
          }}
        />
        <NamesFields
          id="kiosk-start-label"
          label={t("kiosk.startLabel")}
          optional
          languages={languages}
          max={KIOSK_START_MAX}
          value={startLabel}
          onChange={(next) => {
            touch();
            setTextsTouched(true);
            setStartLabel(next);
          }}
        />
      </div>
      <div className="flex justify-end">
        <Button
          disabled={!dirty || Object.keys(problems).length > 0 || save.isPending}
          onClick={() => {
            const base = {
              ...qrTableBody(data),
              kiosk_payments: payments,
              kiosk_idle_seconds: Number(idle),
              kiosk_user_id: user || null,
              kiosk_pos_terminal_id: terminal || null,
              kiosk_card_provider: provider,
              ...(provider === "connector" ? { kiosk_card_connector_code: connector.trim() } : {}),
            };
            // The texts aren't in Q1 yet: sent only when there is something to send and the server hasn't refused them.
            const withTexts = !textsPending && (textsTouched || hadTexts);
            const texts = withTexts ? { kiosk_welcome_text: kioskTexts(welcome, languages, KIOSK_WELCOME_MAX), kiosk_start_label: kioskTexts(startLabel, languages, KIOSK_START_MAX) } : {};
            const done = () => {
              setDirty(false);
              toast.success(t("kiosk.settingsSaved"));
            };

            // The table QR mode isn't on every server yet either: refused → saved without it.
            void saveDroppingUnknown((body) => save.mutateAsync({ branchId, body }), { ...base, ...texts }, [KIOSK_TEXT_FIELDS, TABLE_QR_FIELDS])
              .then((dropped) => {
                if (KIOSK_TEXT_FIELDS.some((field) => dropped.includes(field))) setTextsPending(true);
                done();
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
      <BrandingHint />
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
        <>
          <SettingsForm key={branchId} branchId={branchId} data={settings.data} staff={staff} />
          <KioskSettings key={`kiosk-${branchId}`} branchId={branchId} data={settings.data} staff={staff} />
        </>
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
