import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  AlarmClock,
  ArrowRightLeft,
  ChefHat,
  RefreshCw,
  Zap,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  InfoBanner,
  Meter,
  Spinner,
} from "@onsetway/ui";

import {
  errorMessage,
} from "./errors";

import {
  getOverview,
  setStationRush,
  type StationLoad,
  type Suggestion,
} from "./kds-tickets";

import {
  markRushedHere,
  rushAllPlan,
} from "./rush-alarm";

import {
  RUSH_CHANGED,
} from "./use-rush-alarm";

const POLL_MS = 15_000;

const ALL = "__all__";

/*
 * ==========================================
 * STATIONS AT A GLANCE (K1 /kds/overview)
 * ==========================================
 *
 * The load of every station and the server's
 * suggestions for spreading the work (people
 * decide; nothing moves by itself). A manual
 * rush stays on until it is turned off.
 */
export function KitchenOverview({ branchId }: { branchId: string }) {
  const { t } = useTranslation("kds/kds");
  const canConfigure = useCan("kds.station.configure");
  const [data, setData] = useState<{ branchId: string; stations: StationLoad[]; suggestions: Suggestion[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(
    () =>
      getOverview(branchId)
        .then((next) => {
          setData({ branchId, ...next });
          setError(null);
        })
        .catch((failure: unknown) => setError(errorMessage(failure, "errors.load"))),
    [branchId],
  );

  useEffect(() => {
    void load();

    const timer = window.setInterval(() => void load(), POLL_MS);

    return () => window.clearInterval(timer);
  }, [load]);

  const toggleRush = async (station: StationLoad) => {
    setBusy(station.station_id);

    try {
      await setStationRush(station.station_id, !station.rush_mode);
      markRushedHere([station.station_id], !station.rush_mode);
      window.dispatchEvent(new Event(RUSH_CHANGED));
      await load();
    } catch (failure) {
      setError(errorMessage(failure, "errors.action"));
    } finally {
      setBusy(null);
    }
  };

  /* every station at once: on for the rest, or off for all when all are on */
  const rushAll = async (stations: StationLoad[]) => {
    const plan = rushAllPlan(stations);

    setBusy(ALL);

    try {
      const results = await Promise.allSettled(plan.ids.map((id) => setStationRush(id, plan.active)));
      const done = plan.ids.filter((_, index) => results[index].status === "fulfilled");
      const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected");

      markRushedHere(done, plan.active);
      window.dispatchEvent(new Event(RUSH_CHANGED));
      if (failed) setError(errorMessage(failed.reason, "errors.action"));
      await load();
    } finally {
      setBusy(null);
    }
  };

  const current = data?.branchId === branchId ? data : null;
  const allRushed = Boolean(current?.stations.length) && current!.stations.every((row) => row.rush_mode);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="type-section-title text-fg">{t("kds.overview.title")}</p>
        <div className="flex flex-wrap items-center gap-2">
          {canConfigure && current && current.stations.length > 1 && (
            <Button size="md" variant={allRushed ? "outline" : "destructive"} isLoading={busy === ALL} disabled={busy !== null && busy !== ALL} onClick={() => void rushAll(current.stations)}>
              <Zap aria-hidden="true" className="size-4" />
              {allRushed ? t("kds.overview.rushAllOff") : t("kds.overview.rushAllOn")}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => void load()}>
            <RefreshCw aria-hidden="true" className="size-4" />
            {t("refresh")}
          </Button>
        </div>
      </div>

      {error && <InfoBanner tone="danger" title={error} />}

      {!current ? (
        !error && (
          <div className="flex flex-1 items-center justify-center py-16">
            <Spinner label={t("loading")} />
          </div>
        )
      ) : current.stations.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-12">
          <EmptyState icon={<ChefHat aria-hidden="true" className="size-6" />} title={t("kds.overview.empty")} />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {current.stations.map((station) => {
            const ratio = Math.max(0, station.load_ratio);
            const tone = ratio >= 1 ? "danger" : ratio >= 0.7 ? "warning" : "success";

            return (
              <li key={station.station_id} className={`space-y-3 rounded-card border-2 bg-surface p-4 shadow-sm ${station.rush_mode ? "border-danger" : "border-border"}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="type-section-title text-fg">
                    <bdi>{station.name}</bdi>
                  </p>
                  {station.rush_mode && (
                    <Badge variant="danger">
                      <Zap aria-hidden="true" className="size-3.5" />
                      {t("kds.overview.rush")}
                    </Badge>
                  )}
                </div>
                <div className="flex flex-wrap gap-4 type-body text-fg">
                  <span className="inline-flex items-center gap-1.5">
                    <ChefHat aria-hidden="true" className="size-4 text-fg-secondary" />
                    {t("kds.overview.active", { count: station.active_tickets })}
                  </span>
                  <span className={`inline-flex items-center gap-1.5 ${station.overdue_tickets > 0 ? "text-danger" : ""}`}>
                    <AlarmClock aria-hidden="true" className="size-4" />
                    {t("kds.overview.overdue", { count: station.overdue_tickets })}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between type-caption text-fg-secondary">
                    <span>{t("kds.overview.load")}</span>
                    <span className="tabular-nums">
                      <bdi dir="ltr">{Math.round(ratio * 100)}%</bdi>
                    </span>
                  </div>
                  <Meter value={Math.min(ratio, 1)} max={1} tone={tone} label={t("kds.overview.load")} />
                </div>
                {canConfigure && (
                  <Button size="md" variant={station.rush_mode ? "outline" : "destructive"} isLoading={busy === station.station_id} onClick={() => void toggleRush(station)}>
                    <Zap aria-hidden="true" className="size-4" />
                    {station.rush_mode ? t("kds.overview.rushOff") : t("kds.overview.rushOn")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {current && current.suggestions.length > 0 && (
        <section className="space-y-2 rounded-card border border-info/30 bg-info/5 p-4">
          <h2 className="flex items-center gap-2 type-section-title text-fg">
            <ArrowRightLeft aria-hidden="true" className="size-5" />
            {t("kds.overview.suggestions")}
          </h2>
          <ul className="space-y-1 type-body text-fg">
            {current.suggestions.map((row) => (
              <li key={row.key}>
                <bdi>{row.message ?? (row.from && row.to ? t("kds.overview.suggestMove", { from: row.from, to: row.to, count: row.count ?? 1 }) : "")}</bdi>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
