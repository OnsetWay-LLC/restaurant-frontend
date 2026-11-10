import {
  lazy,
  Suspense,
  useEffect,
  useState,
} from "react";

import {
  AlertTriangle,
  Bike,
  History,
  Radio,
} from "lucide-react";

import {
  getAccessToken,
} from "@onsetway/auth";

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
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  StatusBadge,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  MAP,
} from "../delivery-permissions";

import {
  useMapPalette,
} from "../zones/use-map-palette";

import {
  locationRowsOf,
  openLiveStream,
} from "./live-stream";

import {
  ageParts,
  historyRangeProblem,
  mapLocations,
  mergeLocations,
  OSM_TILES,
  type DriverLocation,
} from "./maps-logic";

import {
  latestLocations,
  liveUrl,
  useFallbackStatus,
  useLocationHistory,
  useMapSettings,
  useTileConfig,
} from "./maps.api";

/*
 * ==========================================
 * LIVE DRIVERS — /delivery/live
 * ==========================================
 *
 * D2_MAP §4. Where each on-shift driver is
 * right now (SSE over fetch, polling while the
 * stream is down) and a driver's route over a
 * period (max 7 days). Driver phones and ids
 * are never shown.
 */
const LiveMap = lazy(() => import("./LiveMap"));

const localInput = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

function Age({ row }: { row: DriverLocation }) {
  const { t } = useTranslation("restaurant/delivery");
  const parts = ageParts(row.ageSeconds);

  return parts ? <span>{t(`maps.live.age.${parts.unit}`, { count: parts.value })}</span> : null;
}

export function LiveDriversPage() {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const { selectedBranchId } = useBranchContext();
  const branchId = selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : undefined;
  const canSettings = useCan(MAP.providerView);
  const settings = useMapSettings(canSettings);
  const tiles = useTileConfig();
  const mapLess = useFallbackStatus();
  const palette = useMapPalette();
  const feedKey = branchId ?? "";
  const [feed, setFeed] = useState<{ key: string; rows: DriverLocation[]; loaded: boolean }>({ key: feedKey, rows: [], loaded: false });
  const drivers = feed.key === feedKey ? feed.rows : [];
  const loaded = feed.key === feedKey && feed.loaded;
  const [live, setLive] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showTrail, setShowTrail] = useState(false);
  const [from, setFrom] = useState(() => localInput(new Date(Date.now() - 8 * 3600_000)));
  const [to, setTo] = useState(() => localInput(new Date()));
  const rangeProblem = historyRangeProblem(from, to);
  const history = useLocationHistory(selectedId ?? "", from, to, showTrail && !rangeProblem);
  const pollMs = (settings.data?.ping_interval_seconds ?? 15) * 1000;

  useEffect(() => {
    return openLiveStream({
      url: liveUrl(branchId),
      token: getAccessToken,
      pollMs,
      poll: () => latestLocations(branchId),
      onLive: setLive,
      onLocations: (payload, snapshot) => {
        const rows = Array.isArray(payload) && payload.length && "driverId" in (payload[0] as object) ? (payload as DriverLocation[]) : mapLocations(locationRowsOf(payload));

        setFeed((current) => ({ key: feedKey, loaded: true, rows: snapshot || current.key !== feedKey ? mergeLocations([], rows) : mergeLocations(current.rows, rows) }));
      },
    });
  }, [branchId, feedKey, pollMs]);

  const selected = drivers.find((row) => row.driverId === selectedId) ?? null;

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("maps.live.title")}
        description={t("maps.live.description")}
        actions={
          <Badge variant={live ? "success" : "neutral"}>
            <Radio aria-hidden="true" className="size-3.5" />
            {live ? t("maps.live.streaming") : t("maps.live.polling")}
          </Badge>
        }
      />
      {mapLess.data && <InfoBanner tone="warning" icon={<AlertTriangle />} title={t("maps.mapLess.title")} description={t("maps.mapLess.liveHint")} />}
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          {mapLess.data ? null : (
            <Suspense fallback={<Skeleton className="h-96 w-full" />}>
              <LiveMap
                tiles={tiles.data ?? OSM_TILES}
                drivers={drivers}
                selectedId={selectedId}
                onSelect={setSelectedId}
                trail={showTrail ? (history.data?.points ?? []) : []}
                colors={{ live: palette.point, stale: palette.zones[5] ?? palette.point, ring: palette.ring, trail: palette.branch }}
                staleLabel={t("maps.live.stale")}
              />
            </Suspense>
          )}
        </div>
        <aside className="space-y-3">
          <div className="rounded-card border border-border bg-surface">
            <h2 className="border-b border-border px-4 py-3 type-title-sm text-fg">{t("maps.live.drivers", { count: drivers.length })}</h2>
            {!loaded ? (
              <Skeleton className="m-4 h-24" />
            ) : drivers.length === 0 ? (
              <EmptyState icon={<Bike aria-hidden="true" className="size-6" />} title={t("maps.live.empty")} description={t("maps.live.emptyHint")} />
            ) : (
              <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                {drivers.map((row) => (
                  <li key={row.driverId}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(row.driverId === selectedId ? null : row.driverId)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-surface-hover ${row.driverId === selectedId ? "bg-surface-hover" : ""}`}
                    >
                      <span className="min-w-0">
                        <span className="block font-medium text-fg">{row.driverName || t("maps.consents.unknownDriver")}</span>
                        <span className="block type-caption text-fg-muted">
                          <Age row={row} />
                          {row.speedKmh !== null && <> · {t("maps.live.speed", { value: Math.round(row.speedKmh) })}</>}
                        </span>
                      </span>
                      <StatusBadge status={row.stale ? "warning" : "active"}>{row.stale ? t("maps.live.stale") : t("maps.live.fresh")}</StatusBadge>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {selected && (
            <div className="space-y-3 rounded-card border border-border bg-surface p-4">
              <h3 className="flex items-center gap-2 type-title-sm text-fg">
                <History aria-hidden="true" className="size-4" />
                {t("maps.live.historyTitle", { name: selected.driverName })}
              </h3>
              {selected.recordedAt && <p className="type-caption text-fg-muted">{t("maps.live.lastSeen")} <bdi>{formatDateTime(selected.recordedAt, locale)}</bdi></p>}
              <FormField id="live-from" label={t("maps.live.from")}>
                <Input id="live-from" type="datetime-local" value={from} onChange={(event) => setFrom(event.target.value)} />
              </FormField>
              <FormField id="live-to" label={t("maps.live.to")} error={rangeProblem ? t(`maps.live.range.${rangeProblem}`) : undefined}>
                <Input id="live-to" type="datetime-local" value={to} onChange={(event) => setTo(event.target.value)} />
              </FormField>
              <Button variant="secondary" className="w-full" disabled={Boolean(rangeProblem)} onClick={() => setShowTrail((on) => !on)}>
                {showTrail ? t("maps.live.hideRoute") : t("maps.live.showRoute")}
              </Button>
              {showTrail && history.data && (
                <div className="space-y-1 type-caption text-fg-secondary">
                  {history.data.points.length < 2 ? <p>{t("maps.live.noRoute")}</p> : history.data.distanceKm !== null && <p>{t("maps.live.distance", { value: history.data.distanceKm.toFixed(1) })}</p>}
                  {history.data.summarizedDays.length > 0 && <p>{t("maps.live.summarized")}</p>}
                </div>
              )}
              {showTrail && history.isError && <p className="type-caption text-danger">{t("maps.loadError")}</p>}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
