import {
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Activity,
  AlertTriangle,
  Archive,
  Camera,
  Database,
  PlugZap,
  Radar,
  ShieldCheck,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatusBadge,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  DLV,
  MAP,
} from "../delivery-permissions";

import {
  useDrivers,
} from "../delivery.queries";

import {
  changedScalars,
  configBody,
  configProblems,
  configValues,
  MAP_PROVIDERS,
  POD_POLICIES,
  scalarEntries,
  SETTINGS_NUMBERS,
  settingsProblems,
  type ConfigValues,
  type PodPolicy,
  type ProviderConfig,
  type Scalar,
  type SettingsNumberKey,
  type TrackingSettings,
} from "./maps-logic";

import {
  useConsents,
  useFallbackStatus,
  useGrantConsent,
  usePodPolicy,
  useProviderConfig,
  useProviderHealth,
  useResetHealth,
  useRetentionPolicy,
  useRevokeConsent,
  useRunRetention,
  useSaveMapSettings,
  useSavePodPolicy,
  useSaveProviderConfig,
  useSaveRetention,
  useTestConnection,
  useMapSettings,
} from "./maps.api";

/*
 * ==========================================
 * MAPS & TRACKING SETTINGS — /delivery/maps
 * ==========================================
 *
 * D2_MAP §1, §4, §6: the map provider (mock
 * works offline), its health, tracking pings
 * and customer links, data retention, driver
 * consent and the proof-of-delivery policy
 * per branch.
 */
const TABS = ["provider", "tracking", "retention", "consents", "proof"] as const;
type TabKey = (typeof TABS)[number];

const TAB_ICON: Record<TabKey, ReactNode> = {
  provider: <PlugZap className="size-4" />,
  tracking: <Radar className="size-4" />,
  retention: <Database className="size-4" />,
  consents: <ShieldCheck className="size-4" />,
  proof: <Camera className="size-4" />,
};

const card = "space-y-4 rounded-card border border-border bg-surface p-4";

function Loading({ query, children }: { query: { isPending: boolean; isError: boolean; refetch: () => unknown }; children: () => ReactNode }) {
  const { t } = useTranslation("restaurant/delivery");

  if (query.isPending) return <Skeleton className="h-48 w-full" />;
  if (query.isError) return <ErrorState title={t("maps.loadError")} onRetry={() => void query.refetch()} retryLabel={t("common.retry")} />;

  return <>{children()}</>;
}

function MapLessBanner() {
  const { t } = useTranslation("restaurant/delivery");
  const mapLess = useFallbackStatus();

  return mapLess.data ? <InfoBanner tone="warning" icon={<AlertTriangle />} title={t("maps.mapLess.title")} description={t("maps.mapLess.hint")} /> : null;
}

// ---------- provider ----------
function ProviderForm({ config, canManage }: { config: ProviderConfig; canManage: boolean }) {
  const { t } = useTranslation("restaurant/delivery");
  const [values, setValues] = useState<ConfigValues>(() => configValues(config));
  const [tried, setTried] = useState(false);
  const save = useSaveProviderConfig();
  const test = useTestConnection();
  const errorToast = useErrorToast();
  const problems = configProblems(values);
  const body = configBody(values, config);
  const dirty = Object.keys(body).length > 0;
  const providers = [...new Set([...MAP_PROVIDERS, config.primary_provider, ...(config.fallback_provider ? [config.fallback_provider] : [])])];
  const providerLabel = (code: string) => ((MAP_PROVIDERS as readonly string[]).includes(code) ? t(`maps.providers.${code}`) : t("maps.providers.other"));
  const number = (key: Exclude<keyof ConfigValues, "primary_provider" | "fallback_provider" | "country_default">, hint?: string) => (
    <FormField id={`map-${key}`} label={t(`maps.config.${key}`)} description={hint} error={tried && problems[key] ? t(problems[key]!) : undefined}>
      <Input id={`map-${key}`} dir="ltr" inputMode="decimal" disabled={!canManage} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
    </FormField>
  );

  return (
    <form
      className={card}
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);

        if (Object.keys(problems).length || !dirty) return;

        save
          .mutateAsync(body)
          .then(() => toast.success(t("maps.saved")))
          .catch(errorToast);
      }}
    >
      <h2 className="type-title-sm text-fg">{t("maps.config.title")}</h2>
      <p className="type-body-sm text-fg-secondary">{t("maps.config.mockHint")}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField id="map-primary" label={t("maps.config.primary_provider")}>
          <Select aria-label={t("maps.config.primary_provider")} dir={i18n.dir()} disabled={!canManage} value={values.primary_provider} onValueChange={(value) => setValues({ ...values, primary_provider: value })} options={providers.map((code) => ({ value: code, label: providerLabel(code) }))} />
        </FormField>
        <FormField id="map-fallback" label={t("maps.config.fallback_provider")} error={tried && problems.fallback_provider ? t(problems.fallback_provider) : undefined}>
          <Select
            aria-label={t("maps.config.fallback_provider")}
            dir={i18n.dir()}
            disabled={!canManage}
            value={values.fallback_provider || "none"}
            onValueChange={(value) => setValues({ ...values, fallback_provider: value === "none" ? "" : value })}
            options={[{ value: "none", label: t("maps.config.noFallback") }, ...providers.map((code) => ({ value: code, label: providerLabel(code) }))]}
          />
        </FormField>
        {number("geocode_daily_quota", t("maps.config.quotaHint"))}
        {number("routing_daily_quota", t("maps.config.quotaHint"))}
        {number("geocode_cache_days")}
        <FormField id="map-country" label={t("maps.config.country_default")} description={t("maps.config.countryHint")} error={tried && problems.country_default ? t(problems.country_default) : undefined}>
          <Input id="map-country" dir="ltr" maxLength={2} disabled={!canManage} value={values.country_default} onChange={(event) => setValues({ ...values, country_default: event.target.value.toUpperCase() })} />
        </FormField>
        {number("detour_factor", t("maps.config.detourHint"))}
        {number("avg_speed_kmh")}
      </div>
      {canManage && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={test.isPending}
            onClick={() =>
              test
                .mutateAsync(values.primary_provider)
                .then((result) => (result.ok === false ? toast.error(t("maps.config.testFailed")) : toast.success(t("maps.config.testOk"))))
                .catch(errorToast)
            }
          >
            <Activity aria-hidden="true" className="size-4" />
            {test.isPending ? t("maps.config.testing") : t("maps.config.test")}
          </Button>
          <Button type="submit" disabled={!dirty || save.isPending}>{save.isPending ? t("common.saving") : t("common.save")}</Button>
        </div>
      )}
    </form>
  );
}

function HealthCard({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const health = useProviderHealth();
  const reset = useResetHealth();
  const errorToast = useErrorToast();

  return (
    <section className={card}>
      <h2 className="type-title-sm text-fg">{t("maps.health.title")}</h2>
      <Loading query={health}>
        {() =>
          (health.data ?? []).length === 0 ? (
            <EmptyState title={t("maps.health.empty")} />
          ) : (
            <ul className="divide-y divide-border">
              {(health.data ?? []).map((row) => (
                <li key={row.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="flex items-center gap-2 font-medium text-fg">
                      {(MAP_PROVIDERS as readonly string[]).includes(row.code) ? t(`maps.providers.${row.code}`) : t("maps.providers.other")}
                      <StatusBadge status={row.healthy ? "active" : "error"}>{row.healthy ? t("maps.health.ok") : t("maps.health.down")}</StatusBadge>
                    </p>
                    {row.failures > 0 && <p className="type-caption text-fg-muted">{t("maps.health.failures", { count: row.failures })}</p>}
                    {row.lastFailureAt && <p className="type-caption text-fg-muted">{t("maps.health.lastFailure")} <bdi>{formatDateTime(row.lastFailureAt, locale)}</bdi></p>}
                  </div>
                  {canManage && !row.healthy && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        reset
                          .mutateAsync(row.code)
                          .then(() => toast.success(t("maps.health.resetDone")))
                          .catch(errorToast)
                      }
                    >
                      {t("maps.health.reset")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Loading>
    </section>
  );
}

function ProviderTab() {
  const canManage = useCan(MAP.providerManage);
  const config = useProviderConfig();

  return (
    <div className="space-y-4">
      <MapLessBanner />
      <Loading query={config}>{() => <ProviderForm config={config.data!} canManage={canManage} />}</Loading>
      <HealthCard canManage={canManage} />
    </div>
  );
}

// ---------- tracking settings ----------
function TrackingForm({ settings, canManage }: { settings: TrackingSettings; canManage: boolean }) {
  const { t } = useTranslation("restaurant/delivery");
  const [numbers, setNumbers] = useState<Record<SettingsNumberKey, string>>(() => Object.fromEntries(SETTINGS_NUMBERS.map((key) => [key, String(settings[key])])) as Record<SettingsNumberKey, string>);
  const [consent, setConsent] = useState(settings.require_driver_consent);
  const [policy, setPolicy] = useState<PodPolicy>(settings.pod_default_policy);
  const [tried, setTried] = useState(false);
  const save = useSaveMapSettings();
  const errorToast = useErrorToast();
  const problems = settingsProblems(numbers);
  const body: Partial<TrackingSettings> = {};

  for (const key of SETTINGS_NUMBERS) if (Number(numbers[key]) !== settings[key]) body[key] = Number(numbers[key]);
  if (consent !== settings.require_driver_consent) body.require_driver_consent = consent;
  if (policy !== settings.pod_default_policy) body.pod_default_policy = policy;

  const dirty = Object.keys(body).length > 0;

  return (
    <form
      className={card}
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);

        if (Object.keys(problems).length || !dirty) return;

        save
          .mutateAsync(body)
          .then(() => toast.success(t("maps.saved")))
          .catch(errorToast);
      }}
    >
      <h2 className="type-title-sm text-fg">{t("maps.tracking.title")}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {SETTINGS_NUMBERS.map((key) => {
          const range = problems[key];

          return (
            <FormField key={key} id={`map-set-${key}`} label={t(`maps.tracking.${key}`)} error={tried && range ? t("maps.errors.range", { min: range[0], max: range[1] }) : undefined}>
              <Input id={`map-set-${key}`} dir="ltr" inputMode="numeric" disabled={!canManage} value={numbers[key]} onChange={(event) => setNumbers({ ...numbers, [key]: event.target.value })} />
            </FormField>
          );
        })}
        <FormField id="map-set-pod" label={t("maps.tracking.pod_default_policy")}>
          <Select aria-label={t("maps.tracking.pod_default_policy")} dir={i18n.dir()} disabled={!canManage} value={policy} onValueChange={(value) => setPolicy(value as PodPolicy)} options={POD_POLICIES.map((value) => ({ value, label: t(`maps.pod.${value}`) }))} />
        </FormField>
      </div>
      <label className="flex items-center justify-between gap-3 type-body-sm text-fg">
        <span>
          {t("maps.tracking.require_driver_consent")}
          <span className="block type-caption text-fg-secondary">{t("maps.tracking.consentHint")}</span>
        </span>
        <Switch checked={consent} disabled={!canManage} onCheckedChange={setConsent} />
      </label>
      {canManage && (
        <div className="flex justify-end">
          <Button type="submit" disabled={!dirty || save.isPending}>{save.isPending ? t("common.saving") : t("common.save")}</Button>
        </div>
      )}
    </form>
  );
}

function TrackingTab() {
  const settings = useMapSettings();
  const canManage = useCan(MAP.providerManage);

  return <Loading query={settings}>{() => <TrackingForm settings={settings.data!} canManage={canManage} />}</Loading>;
}

// ---------- retention ----------
function RetentionForm({ data, canManage }: { data: unknown; canManage: boolean }) {
  const { t } = useTranslation("restaurant/delivery");
  const entries = scalarEntries(data);
  const [values, setValues] = useState<Record<string, Scalar>>(() => Object.fromEntries(entries));
  const [confirmRun, setConfirmRun] = useState(false);
  const save = useSaveRetention();
  const run = useRunRetention();
  const errorToast = useErrorToast();
  const body = changedScalars(entries, values);
  const label = (key: string) => t(`maps.retention.fields.${key}`, { defaultValue: key.replace(/_/g, " ") });

  return (
    <div className={card}>
      <h2 className="type-title-sm text-fg">{t("maps.retention.title")}</h2>
      <p className="type-body-sm text-fg-secondary">{t("maps.retention.hint")}</p>
      {entries.length === 0 ? (
        <EmptyState title={t("maps.retention.empty")} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {entries.map(([key, old]) =>
            typeof old === "boolean" ? (
              <label key={key} className="flex h-full items-center justify-between gap-3 type-body-sm text-fg">
                {label(key)}
                <Switch checked={values[key] === true} disabled={!canManage} onCheckedChange={(on) => setValues({ ...values, [key]: on })} />
              </label>
            ) : (
              <FormField key={key} id={`map-ret-${key}`} label={label(key)}>
                <Input id={`map-ret-${key}`} dir={typeof old === "number" ? "ltr" : undefined} inputMode={typeof old === "number" ? "numeric" : undefined} disabled={!canManage} value={String(values[key] ?? "")} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
              </FormField>
            ),
          )}
        </div>
      )}
      {canManage && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setConfirmRun(true)}>
            <Archive aria-hidden="true" className="size-4" />
            {t("maps.retention.run")}
          </Button>
          <Button
            type="button"
            disabled={Object.keys(body).length === 0 || save.isPending}
            onClick={() =>
              save
                .mutateAsync(body)
                .then(() => toast.success(t("maps.saved")))
                .catch(errorToast)
            }
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
      {confirmRun && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setConfirmRun(false)}
          title={t("maps.retention.runTitle")}
          description={t("maps.retention.runHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("maps.retention.run")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await run.mutateAsync(undefined);
            toast.success(t("maps.retention.runDone"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}

function RetentionTab() {
  const policy = useRetentionPolicy();
  const canManage = useCan(MAP.retentionManage);

  return <Loading query={policy}>{() => <RetentionForm data={policy.data} canManage={canManage} />}</Loading>;
}

// ---------- consents ----------
function ConsentsTab() {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const consents = useConsents();
  const drivers = useDrivers({ archived: "active", page: 1, limit: 100 });
  const grant = useGrantConsent();
  const revoke = useRevokeConsent();
  const errorToast = useErrorToast();
  const canDrivers = useCan(DLV.driverView);
  const [driverId, setDriverId] = useState("");
  const [revoking, setRevoking] = useState<{ id: string; name: string } | null>(null);
  const nameOf = (id: string) => drivers.data?.items.find((driver) => driver.id === id)?.name ?? "";
  const active = (consents.data ?? []).filter((row) => !row.revokedAt).map((row) => row.driverId);

  return (
    <div className={card}>
      <h2 className="type-title-sm text-fg">{t("maps.consents.title")}</h2>
      <p className="type-body-sm text-fg-secondary">{t("maps.consents.hint")}</p>
      {canDrivers && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <FormField id="map-consent-driver" label={t("maps.consents.driver")} className="gap-1 sm:w-72">
            <Select
              aria-label={t("maps.consents.driver")}
              dir={i18n.dir()}
              value={driverId}
              onValueChange={setDriverId}
              placeholder={t("maps.consents.pickDriver")}
              options={(drivers.data?.items ?? []).filter((driver) => !active.includes(driver.id)).map((driver) => ({ value: driver.id, label: driver.name }))}
            />
          </FormField>
          <Button
            disabled={!driverId || grant.isPending}
            onClick={() =>
              grant
                .mutateAsync(driverId)
                .then(() => {
                  setDriverId("");
                  toast.success(t("maps.consents.granted"));
                })
                .catch(errorToast)
            }
          >
            {t("maps.consents.grant")}
          </Button>
        </div>
      )}
      <Loading query={consents}>
        {() =>
          (consents.data ?? []).length === 0 ? (
            <EmptyState title={t("maps.consents.empty")} />
          ) : (
            <ul className="divide-y divide-border">
              {(consents.data ?? []).map((row) => {
                const name = row.driverName || nameOf(row.driverId) || t("maps.consents.unknownDriver");

                return (
                  <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="flex items-center gap-2 font-medium text-fg">
                        {name}
                        {row.revokedAt ? <Badge variant="neutral">{t("maps.consents.revoked")}</Badge> : <Badge variant="success">{t("maps.consents.active")}</Badge>}
                      </p>
                      <p className="type-caption text-fg-muted">
                        {row.grantedAt && <bdi>{formatDateTime(row.grantedAt, locale)}</bdi>}
                        {row.revokedAt && (
                          <>
                            {i18n.dir() === "rtl" ? " ← " : " → "}
                            <bdi>{formatDateTime(row.revokedAt, locale)}</bdi>
                          </>
                        )}
                      </p>
                    </div>
                    {!row.revokedAt && (
                      <Button size="sm" variant="secondary" onClick={() => setRevoking({ id: row.id, name })}>
                        {t("maps.consents.revoke")}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )
        }
      </Loading>
      {revoking && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRevoking(null)}
          title={t("maps.consents.revokeTitle", { name: revoking.name })}
          description={t("maps.consents.revokeHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("maps.consents.revoke")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await revoke.mutateAsync(revoking.id);
            toast.success(t("maps.consents.revokedDone"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}

// ---------- proof of delivery ----------
function PodRow({ branchId, name, canManage }: { branchId: string; name: string; canManage: boolean }) {
  const { t } = useTranslation("restaurant/delivery");
  const policy = usePodPolicy(branchId);
  const save = useSavePodPolicy();
  const errorToast = useErrorToast();

  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <span className="font-medium text-fg">{name}</span>
      {policy.isPending ? (
        <Skeleton className="h-10 w-56" />
      ) : (
        <div className="sm:w-64">
          <Select
            aria-label={t("maps.pod.policyFor", { name })}
            dir={i18n.dir()}
            disabled={!canManage || save.isPending}
            value={policy.data ?? "any"}
            onValueChange={(value) =>
              save
                .mutateAsync({ branchId, policy: value as PodPolicy })
                .then(() => toast.success(t("maps.pod.saved", { name })))
                .catch(errorToast)
            }
            options={POD_POLICIES.map((value) => ({ value, label: t(`maps.pod.${value}`) }))}
          />
        </div>
      )}
    </li>
  );
}

function ProofTab() {
  const { t } = useTranslation("restaurant/delivery");
  const { branches } = useBranchContext();
  const canManage = useCan(MAP.podManage);

  return (
    <div className={card}>
      <h2 className="type-title-sm text-fg">{t("maps.pod.title")}</h2>
      <p className="type-body-sm text-fg-secondary">{t("maps.pod.hint")}</p>
      {branches.length === 0 ? (
        <EmptyState title={t("maps.pod.noBranches")} />
      ) : (
        <ul className="divide-y divide-border">
          {branches.map((branch) => (
            <PodRow key={branch.id} branchId={branch.id} name={branch.name} canManage={canManage} />
          ))}
        </ul>
      )}
    </div>
  );
}

const TAB_BODY: Record<TabKey, () => ReactNode> = {
  provider: () => <ProviderTab />,
  tracking: () => <TrackingTab />,
  retention: () => <RetentionTab />,
  consents: () => <ConsentsTab />,
  proof: () => <ProofTab />,
};

export function MapSettingsPage() {
  const { t } = useTranslation("restaurant/delivery");
  const [params, setParams] = useSearchParams();
  const providerView = useCan(MAP.providerView);
  const consentManage = useCan(MAP.consentManage);
  const podView = useCan(MAP.podView);
  const allowed: Record<TabKey, boolean> = { provider: providerView, tracking: providerView, retention: providerView, consents: consentManage, proof: podView };
  const visible = TABS.filter((key) => allowed[key]);
  const wanted = params.get("tab") as TabKey | null;
  const tab = wanted && visible.includes(wanted) ? wanted : visible[0];

  return (
    <section className="space-y-5">
      <PageHeader title={t("maps.title")} description={t("maps.description")} />
      {!tab ? (
        <EmptyState title={t("maps.noAccess")} />
      ) : (
        <Tabs
          dir={i18n.dir()}
          value={tab}
          onValueChange={(value) =>
            setParams(
              (current) => {
                const next = new URLSearchParams(current);

                next.set("tab", value);

                return next;
              },
              { replace: true },
            )
          }
        >
          <TabsList aria-label={t("maps.title")}>
            {visible.map((key) => (
              <TabsTrigger key={key} value={key}>
                {TAB_ICON[key]}
                {t(`maps.tabs.${key}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          {visible.map((key) => (
            <TabsContent key={key} value={key} className="pt-4">
              {key === tab && TAB_BODY[key]()}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </section>
  );
}
