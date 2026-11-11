import {
  useState,
} from "react";

import {
  Cable,
  RefreshCw,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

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
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useBranchCostCenters,
  useCostCenterOptions,
  useGlueSettings,
  useGlueStatus,
  useResyncCostCenters,
  useSaveGlueSettings,
  useSetBranchCostCenter,
  type GlueStatus,
} from "../../reports/centre/centre.api";

import {
  Panel,
} from "../../reports/centre/centre-ui";

import {
  BLACKLIST_MODES,
  GLUE,
  GLUE_SWITCHES,
  HOLD_MAX,
  HOLD_MIN,
  TABLE_HOLD_MODES,
  TIMEOUT_MAX,
  TIMEOUT_MIN,
  counterValue,
  holdMinutesProblem,
  timeoutProblem,
  wiredCount,
  type GlueSettings,
  type GlueSwitch,
} from "../../reports/centre/numbering-glue-logic";

/*
 * ==========================================
 * MODULE LINKS — /settings/integration
 * (Z1_GLUE §1–3 + X1 §6, §17)
 * ==========================================
 *
 * Central numbering, posting rules, cost-center
 * tagging and sync, platform ratings, unpaid
 * online orders, table holds and blocked
 * customers — plus the health counters and the
 * default cost center of each branch.
 */
function SwitchRow({ field, checked, disabled, onChange }: { field: GlueSwitch; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  const { t } = useTranslation("restaurant/settings");

  return (
    <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
      <span>
        {t(`glue.switches.${field}.label`)}
        <span className="block type-caption text-fg-secondary">{t(`glue.switches.${field}.hint`)}</span>
      </span>
      <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </label>
  );
}

function SettingsPanel({ settings, canManage }: { settings: GlueSettings; canManage: boolean }) {
  const { t } = useTranslation("restaurant/settings");
  const save = useSaveGlueSettings();
  const showError = useErrorToast();
  const [timeoutDraft, setTimeoutValue] = useState<string | null>(null);
  const [holdDraft, setHold] = useState<string | null>(null);
  const timeout = timeoutDraft ?? String(settings.drc_unpaid_timeout_minutes ?? 30);
  const hold = holdDraft ?? String(settings.pos_table_hold_minutes ?? 30);

  const patch = (body: Partial<GlueSettings>) => {
    void save
      .mutateAsync(body)
      .then(() => toast.success(t("glue.saved")))
      .catch(showError);
  };

  const disabled = !canManage || save.isPending;
  const timeoutBad = timeoutProblem(timeout);
  const holdBad = holdMinutesProblem(hold);

  return (
    <>
      <Panel title={t("glue.sections.switches")} description={t("glue.sections.switchesHint")}>
        <div className="grid gap-3 lg:grid-cols-2">
          {GLUE_SWITCHES.map((field) => (
            <SwitchRow key={field} field={field} checked={Boolean(settings[field])} disabled={disabled} onChange={(checked) => patch({ [field]: checked })} />
          ))}
        </div>
        {settings.numbering_central !== false && <InfoBanner tone="info" title={t("glue.numberingNotice")} description={t("glue.numberingNoticeHint")} />}
      </Panel>

      <Panel title={t("glue.sections.orders")} description={t("glue.sections.ordersHint")}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <FormField id="glue-timeout" label={t("glue.timeout")} description={t("glue.timeoutHint", { min: TIMEOUT_MIN, max: TIMEOUT_MAX })} error={timeoutBad ? t("glue.timeoutError", { min: TIMEOUT_MIN, max: TIMEOUT_MAX }) : undefined}>
                <Input id="glue-timeout" type="number" dir="ltr" min={TIMEOUT_MIN} max={TIMEOUT_MAX} value={timeout} disabled={!canManage} onChange={(event) => setTimeoutValue(event.target.value)} />
              </FormField>
            </div>
            <Button variant="outline" disabled={disabled || timeoutBad || Number(timeout) === settings.drc_unpaid_timeout_minutes} onClick={() => patch({ drc_unpaid_timeout_minutes: Number(timeout) })}>{t("glue.apply")}</Button>
          </div>
          <FormField id="glue-hold-mode" label={t("glue.holdMode")} description={t("glue.holdModeHint")}>
            <Select
              aria-label={t("glue.holdMode")}
              dir={i18n.dir()}
              disabled={disabled}
              value={settings.pos_table_hold_mode ?? "warn"}
              onValueChange={(value) => patch({ pos_table_hold_mode: value as GlueSettings["pos_table_hold_mode"] })}
              options={TABLE_HOLD_MODES.map((value) => ({ value, label: t(`glue.holdModes.${value}`) }))}
            />
          </FormField>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <FormField id="glue-hold" label={t("glue.holdMinutes")} description={t("glue.holdMinutesHint", { min: HOLD_MIN, max: HOLD_MAX })} error={holdBad ? t("glue.holdMinutesError", { min: HOLD_MIN, max: HOLD_MAX }) : undefined}>
                <Input id="glue-hold" type="number" dir="ltr" min={HOLD_MIN} max={HOLD_MAX} value={hold} disabled={!canManage} onChange={(event) => setHold(event.target.value)} />
              </FormField>
            </div>
            <Button variant="outline" disabled={disabled || holdBad || Number(hold) === settings.pos_table_hold_minutes} onClick={() => patch({ pos_table_hold_minutes: Number(hold) })}>{t("glue.apply")}</Button>
          </div>
          <FormField id="glue-blacklist" label={t("glue.blacklistMode")} description={t("glue.blacklistModeHint")}>
            <Select
              aria-label={t("glue.blacklistMode")}
              dir={i18n.dir()}
              disabled={disabled}
              value={settings.crm_blacklist_mode ?? "block"}
              onValueChange={(value) => patch({ crm_blacklist_mode: value as GlueSettings["crm_blacklist_mode"] })}
              options={BLACKLIST_MODES.map((value) => ({ value, label: t(`glue.blacklistModes.${value}`) }))}
            />
          </FormField>
        </div>
      </Panel>
    </>
  );
}

const COUNTERS = ["ratings_pending_sync", "cost_center_drift", "unpaid_drc_orders", "reservations_without_table", "kiosk_refunds_open", "tables_with_booking_next_4h"] as const;

function StatusPanel({ status }: { status: GlueStatus }) {
  const { t } = useTranslation("restaurant/settings");
  const locale = i18n.resolvedLanguage ?? "en";
  const wired = wiredCount(status.numbering?.wired_types);

  return (
    <Panel title={t("glue.sections.status")} description={t("glue.sections.statusHint")}>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-card border border-border p-3">
          <dt className="type-caption text-fg-secondary">{t("glue.status.numbering")}</dt>
          <dd className="type-body font-semibold text-fg tabular-nums">{t("glue.status.wiredOf", { wired: wired.wired, total: status.numbering?.expected ?? wired.total })}</dd>
        </div>
        <div className="rounded-card border border-border p-3">
          <dt className="type-caption text-fg-secondary">{t("glue.status.enforceActivation")}</dt>
          <dd className="type-body font-semibold text-fg">{status.enforce_activation ? t("glue.status.on") : t("glue.status.off")}</dd>
        </div>
        {COUNTERS.map((key) => {
          const value = counterValue(status[key]);

          if (value === null) return null;

          return (
            <div key={key} className="rounded-card border border-border p-3">
              <dt className="type-caption text-fg-secondary">{t(`glue.status.${key}`)}</dt>
              <dd className={`type-body font-semibold tabular-nums ${value > 0 ? "text-warning" : "text-fg"}`}>{new Intl.NumberFormat(locale).format(value)}</dd>
            </div>
          );
        })}
      </dl>
    </Panel>
  );
}

function BranchCostCentersPanel({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation("restaurant/settings");
  const language = i18n.resolvedLanguage ?? "en";
  const { branches } = useBranchContext();
  const rows = useBranchCostCenters();
  const options = useCostCenterOptions(canManage);
  const assign = useSetBranchCostCenter();
  const resync = useResyncCostCenters();
  const showError = useErrorToast();
  const nameOf = (ar?: string | null, en?: string | null) => (language.startsWith("ar") ? ar || en : en || ar) || "—";

  return (
    <Panel
      title={t("glue.sections.costCenters")}
      description={t("glue.sections.costCentersHint")}
      aside={
        canManage ? (
          <Button
            variant="outline"
            disabled={resync.isPending}
            onClick={() => {
              void resync
                .mutateAsync()
                .then((result) => toast.success(t("glue.resynced", { count: Number(result?.repaired ?? 0) })))
                .catch(showError);
            }}
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            {t("glue.resync")}
          </Button>
        ) : undefined
      }
    >
      {rows.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : rows.isError ? (
        <QueryErrorState error={rows.error} onRetry={() => void rows.refetch()} />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("glue.branch")}</TableHead>
                <TableHead>{t("glue.costCenter")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {branches.map((branch) => {
                const row = (rows.data ?? []).find((entry) => entry.branch_id === branch.id);
                const mine = (options.data ?? []).filter((option) => !option.branch_id || option.branch_id === branch.id);

                return (
                  <TableRow key={branch.id}>
                    <TableCell className="font-medium">{branch.name}</TableCell>
                    <TableCell className="min-w-56">
                      {canManage ? (
                        <Select
                          aria-label={t("glue.costCenter")}
                          dir={i18n.dir()}
                          disabled={assign.isPending}
                          value={row?.cost_center_id ?? "none"}
                          onValueChange={(value) => {
                            void assign
                              .mutateAsync({ branchId: branch.id, costCenterId: value === "none" ? null : value })
                              .then(() => toast.success(t("glue.saved")))
                              .catch((failure: unknown) => {
                                showError(failure);
                                /*
                                 * P3 §2: 404 BRANCH_NOT_FOUND /
                                 * COST_CENTER_NOT_FOUND — the lists
                                 * are stale, reload them.
                                 */
                                if (toApiError(failure).status === 404) {
                                  void rows.refetch();
                                  void options.refetch();
                                }
                              });
                          }}
                          options={[
                            { value: "none", label: t("glue.noCostCenter") },
                            ...(row?.cost_center_id && !mine.some((option) => option.id === row.cost_center_id) ? [{ value: row.cost_center_id, label: nameOf(row.cost_center_name_ar, row.cost_center_name_en) }] : []),
                            ...mine.map((option) => ({ value: option.id, label: nameOf(option.name_ar, option.name_en) })),
                          ]}
                        />
                      ) : (
                        <bdi>{row?.cost_center_id ? nameOf(row.cost_center_name_ar, row.cost_center_name_en) : t("glue.noCostCenter")}</bdi>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </Panel>
  );
}

export function GlueSettingsPage() {
  const { t } = useTranslation("restaurant/settings");
  const canManage = useCan(GLUE.manage);
  const settings = useGlueSettings();
  const status = useGlueStatus();

  return (
    <section className="space-y-5">
      <PageHeader title={t("glue.title")} description={t("glue.description")} />
      {settings.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : settings.isError ? (
        <QueryErrorState error={settings.error} onRetry={() => void settings.refetch()} />
      ) : (
        <SettingsPanel settings={settings.data} canManage={canManage} />
      )}
      {status.data && <StatusPanel status={status.data} />}
      <BranchCostCentersPanel canManage={canManage} />
      {!canManage && (
        <p className="inline-flex items-center gap-2 type-caption text-fg-secondary">
          <Cable aria-hidden="true" className="size-4" />
          {t("glue.readOnly")}
        </p>
      )}
    </section>
  );
}
