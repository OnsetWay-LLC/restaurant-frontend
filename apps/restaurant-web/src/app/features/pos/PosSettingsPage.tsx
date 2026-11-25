import {
  useState,
  type ReactNode,
} from "react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useCan,
} from "@onsetway/access-control";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  useWarehouses,
} from "../inventory/warehouses/warehouses.queries";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  POS,
  useAckSettings,
  useBranchSettings,
  useSaveAckSettings,
  useSaveBranchSettings,
  useSaveWorkPolicy,
  useWorkPolicy,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  ACK_DEFAULT_SECONDS,
  ackSecondsProblem,
  branchSettingsBody,
  branchSettingsProblems,
  branchSettingsValues,
  policyBody,
  policyProblems,
  policyValues,
  type BranchSettingsValues,
  type PolicyValues,
} from "./pos-logic";

import type {
  AckSettings,
  BranchSettings,
  TipMode,
  WorkPolicy,
} from "./pos-types";

import {
  BranchSelect,
} from "./pos-ui";

import {
  RET,
} from "./returns-common";

import {
  ReturnSettingsCard,
} from "./ReturnSettingsCard";

function BranchSettingsCard({
  branchId,
  data,
  onDirty,
}: {
  branchId: string;
  data: BranchSettings;
  onDirty: (dirty: boolean) => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const save = useSaveBranchSettings();
  const warehouses = useWarehouses();
  const before = branchSettingsValues(data);
  const [values, setValues] = useState<BranchSettingsValues>(before);
  const [tried, setTried] = useState(false);
  const body = branchSettingsBody(before, values);
  const dirty = Object.keys(body).length > 0;
  const problems = branchSettingsProblems(values);
  const options = (warehouses.data ?? []).filter((row) => row.branchId === branchId && (row.isActive || row.id === values.warehouseId));
  const set = (patch: Partial<BranchSettingsValues>) => {
    const next = { ...values, ...patch };

    setValues(next);
    onDirty(Object.keys(branchSettingsBody(before, next)).length > 0);
  };

  return (
    <Card title={t("settings.branchTitle")} description={t("settings.branchHint")}>
      <FormField id="pos-warehouse" label={t("settings.warehouse")} description={t("settings.warehouseHint")}>
        <Select
          aria-label={t("settings.warehouse")}
          dir={i18n.dir()}
          value={values.warehouseId || "none"}
          onValueChange={(value) => set({ warehouseId: value === "none" ? "" : value })}
          options={[{ value: "none", label: t("settings.noWarehouse") }, ...options.map((row) => ({ value: row.id, label: row.name }))]}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="pos-cheque-threshold" label={t("settings.chequeThreshold")} description={t("settings.chequeThresholdHint")} error={tried && problems.chequeThreshold ? t(problems.chequeThreshold) : undefined}>
          <Input id="pos-cheque-threshold" inputMode="decimal" dir="ltr" value={values.chequeThreshold} onChange={(event) => set({ chequeThreshold: event.target.value })} />
        </FormField>
        <FormField id="pos-cheque-days" label={t("settings.chequeDays")} description={t("settings.chequeDaysHint")} error={tried && problems.chequeAlertDays ? t(problems.chequeAlertDays) : undefined}>
          <Input id="pos-cheque-days" inputMode="numeric" dir="ltr" value={values.chequeAlertDays} onChange={(event) => set({ chequeAlertDays: event.target.value.replace(/\D/g, "") })} />
        </FormField>
      </div>
      <FormField id="pos-tip-mode" label={t("settings.tipMode")} description={t(`settings.tipModes.${values.tipMode}Hint`)}>
        <SegmentedControl
          aria-label={t("settings.tipMode")}
          value={values.tipMode}
          onValueChange={(value) => set({ tipMode: value as TipMode })}
          options={[{ value: "individual", label: t("settings.tipModes.individual") }, { value: "shared_by_hours", label: t("settings.tipModes.shared_by_hours") }]}
        />
      </FormField>
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>
          {t("settings.qrSamePrice")}
          <span className="block type-caption text-fg-secondary">{t("settings.qrSamePriceHint")}</span>
        </span>
        <Switch checked={values.qrSamePrice} onCheckedChange={(checked) => set({ qrSamePrice: checked })} />
      </label>
      <div className="flex justify-end">
        <Button
          disabled={!dirty || save.isPending}
          onClick={() => {
            setTried(true);

            if (Object.keys(problems).length) return;

            void save
              .mutateAsync({ branchId, body })
              .then((next) => {
                const fresh = branchSettingsValues({ ...data, ...next });

                setValues(fresh);
                onDirty(false);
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

function CashPolicyCard({
  branchId,
  data,
  canEdit,
  onDirty,
}: {
  branchId: string;
  data: WorkPolicy;
  canEdit: boolean;
  onDirty: (dirty: boolean) => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const save = useSaveWorkPolicy();
  const [before, setBefore] = useState<PolicyValues>(policyValues(data));
  const [values, setValues] = useState<PolicyValues>(before);
  const [tried, setTried] = useState(false);
  const problems = policyProblems(values);
  const dirty = (Object.keys(values) as (keyof PolicyValues)[]).some((key) => values[key] !== before[key]);
  const field = (key: keyof PolicyValues) => (
    <FormField id={`policy-${key}`} label={t(`policy.${key}`)} description={t(`policy.${key}Hint`)} error={tried && problems[key] ? t(problems[key]) : undefined}>
      <Input
        id={`policy-${key}`}
        inputMode="decimal"
        dir="ltr"
        disabled={!canEdit}
        value={values[key]}
        onChange={(event) => {
          const next = { ...values, [key]: event.target.value };

          setValues(next);
          onDirty((Object.keys(next) as (keyof PolicyValues)[]).some((name) => next[name] !== before[name]));
        }}
      />
    </FormField>
  );

  return (
    <Card title={t("policy.title")} description={t("policy.description")} aside={data.is_default ? <Badge variant="neutral">{t("policy.isDefault")}</Badge> : undefined}>
      <div className="grid gap-4 sm:grid-cols-3">
        {field("threshold")}
        {field("payout")}
        {field("largeCashIn")}
      </div>
      {canEdit && (
        <div className="flex justify-end">
          <Button
            disabled={!dirty || save.isPending}
            onClick={() => {
              setTried(true);

              if (Object.keys(problems).length) return;

              void save
                .mutateAsync(policyBody(branchId, values))
                .then((next) => {
                  const fresh = policyValues(next);

                  setBefore(fresh);
                  setValues(fresh);
                  onDirty(false);
                  toast.success(t("policy.saved"));
                })
                .catch(showError);
            }}
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </Card>
  );
}

function KitchenAckCard({
  branchId,
  data,
  onDirty,
}: {
  branchId: string;
  data: AckSettings;
  onDirty: (dirty: boolean) => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const save = useSaveAckSettings();
  const [before, setBefore] = useState(String(data.ack_escalate_seconds ?? ACK_DEFAULT_SECONDS));
  const [value, setValue] = useState(before);
  const [tried, setTried] = useState(false);
  const problem = ackSecondsProblem(value);

  return (
    <Card title={t("settings.ackTitle")} description={t("settings.ackHint")}>
      <FormField id="pos-ack-seconds" label={t("settings.ackSeconds")} description={t("settings.ackSecondsHint")} error={tried && problem ? t(problem) : undefined}>
        <div className="sm:max-w-[12rem]">
          <Input
            id="pos-ack-seconds"
            inputMode="numeric"
            dir="ltr"
            value={value}
            onChange={(event) => {
              const next = event.target.value.replace(/\D/g, "");

              setValue(next);
              onDirty(next !== before);
            }}
          />
        </div>
      </FormField>
      <div className="flex justify-end">
        <Button
          disabled={value === before || save.isPending}
          onClick={() => {
            setTried(true);

            if (problem) return;

            void save
              .mutateAsync({ branchId, seconds: Number(value) })
              .then((next) => {
                const fresh = String(next?.ack_escalate_seconds ?? value);

                setBefore(fresh);
                setValue(fresh);
                onDirty(false);
                toast.success(t("settings.ackSaved"));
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
 * ==========================================
 * POS SETTINGS — /pos/settings
 * ==========================================
 *
 * Per branch: the stock the POS sells from,
 * cheque approval, tips, QR prices (§5.4 +
 * addendum §7), the kitchen's time to confirm
 * a change (W2 §5), the cash drawer limits
 * (§2.2) and the return rules (N4 RET).
 */
export function PosSettingsPage() {
  const { t } = useTranslation("restaurant/pos");
  const [branchId, setBranchId] = usePageBranch();
  const canSettings = useCan(POS.settingsManage);
  const canViewPolicy = useCan(POS.shiftView);
  const canEditPolicy = useCan(POS.policyManage);
  const canReturns = useCan(["pos.invoice.view", RET.settingsManage]);
  const settings = useBranchSettings(branchId, canSettings);
  const ack = useAckSettings(branchId, canSettings);
  const policy = useWorkPolicy(branchId, canViewPolicy || canEditPolicy);
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const anyDirty = Object.values(dirty).some(Boolean);

  const block = (query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }, content: () => ReactNode) =>
    query.isPending ? <Skeleton className="h-56 w-full" /> : query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : content();

  return (
    <section className="space-y-5">
      <LeavePageGuard when={anyDirty} />
      <PageHeader title={t("settings.title")} description={t("settings.description")} />
      <BranchSelect
        value={branchId}
        onChange={(id) => {
          setBranchId(id);
          setDirty({});
        }}
      />
      {canSettings && block(settings, () => settings.data && !settings.isPlaceholderData && <BranchSettingsCard key={`branch:${branchId}`} branchId={branchId} data={settings.data} onDirty={(value) => setDirty((current) => ({ ...current, branch: value }))} />)}
      {canSettings && block(ack, () => ack.data && !ack.isPlaceholderData && <KitchenAckCard key={`ack:${branchId}`} branchId={branchId} data={ack.data} onDirty={(value) => setDirty((current) => ({ ...current, ack: value }))} />)}
      {canReturns && <ReturnSettingsCard key={`ret-${branchId}`} branchId={branchId} onDirty={(value) => setDirty((current) => ({ ...current, returns: value }))} />}
      {(canViewPolicy || canEditPolicy) && block(policy, () => policy.data && !policy.isPlaceholderData && <CashPolicyCard key={`policy:${branchId}`} branchId={branchId} data={policy.data} canEdit={canEditPolicy} onDirty={(value) => setDirty((current) => ({ ...current, policy: value }))} />)}
    </section>
  );
}
