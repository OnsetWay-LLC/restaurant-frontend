import {
  useEffect,
  useState,
} from "react";

import {
  Gauge,
  History,
  LayoutGrid,
  Maximize,
  Minimize,
  Printer,
  Settings2,
  Volume2,
  VolumeX,
  BookOpen,
} from "lucide-react";

import {
  RecipeBook,
} from "./RecipeSheet";

import {
  KitchenBranchContext,
} from "./kitchen-branch";

import {
  AccessScopeProvider,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  SegmentedControl,
  Select,
  Spinner,
} from "@onsetway/ui";

import {
  playChime,
  unlockChime,
} from "./chime";

import {
  errorMessage,
} from "./errors";

import {
  BRANCH_KEY,
  FILTER_KEY,
  STATION_KEY,
  listBranches,
  listStations,
  readSaved,
  save,
  type Branch,
  type Station,
} from "./kds-api";

import type {
  BoardFilter,
} from "./kds-tickets";

import {
  KitchenArchive,
} from "./KitchenArchive";

import {
  KitchenBoard,
} from "./KitchenBoard";

import {
  KitchenOverview,
} from "./KitchenOverview";

import {
  KitchenPrinting,
} from "./KitchenPrinting";

import {
  KitchenSettings,
} from "./KitchenSettings";

import {
  KdsGuideButton,
} from "./KdsGuideButton";

import {
  RushAlarmBanner,
} from "./RushAlarm";

import {
  useRushAlarm,
} from "./use-rush-alarm";

const ALL_STATIONS = "__all__";

const FILTERS: BoardFilter[] = ["active", "sent", "ready"];

function readFilter(): BoardFilter {
  const saved = readSaved(FILTER_KEY);

  return (FILTERS as string[]).includes(saved) ? (saved as BoardFilter) : "active";
}

/*
 * ==========================================
 * KITCHEN SCREEN
 * ==========================================
 *
 * Pick the branch and station once (this device
 * remembers them), then the live board or the
 * archive. Sound needs one tap on the screen
 * before the browser lets it play.
 */
type View = "live" | "recipes" | "overview" | "printing" | "settings" | "archive";

const VIEWS: View[] = ["live", "recipes", "overview", "printing", "settings", "archive"];

export function KitchenScreen() {
  const { t } = useTranslation("kds/kds");
  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [branchId, setBranchId] = useState(() => readSaved(BRANCH_KEY));
  const [stationState, setStationState] = useState<{ branchId: string; rows: Station[] } | null>(null);
  const [stationId, setStationId] = useState(() => readSaved(STATION_KEY));
  const [filter, setFilter] = useState<BoardFilter>(readFilter);
  const [view, setView] = useState<View>("live");
  const [sound, setSound] = useState(false);
  const [fullscreen, setFullscreen] = useState(() => typeof document !== "undefined" && Boolean(document.fullscreenElement));
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;

    listBranches()
      .then((rows) => {
        if (stop) return;

        setBranches(rows);
        setBranchId((current) => (rows.some((row) => row.id === current) ? current : (rows[0]?.id ?? "")));
      })
      .catch((error: unknown) => !stop && setFailure(errorMessage(error, "errors.load")));

    return () => {
      stop = true;
    };
  }, []);

  useEffect(() => {
    if (!branchId) return;

    save(BRANCH_KEY, branchId);

    let stop = false;

    listStations(branchId)
      .then((rows) => !stop && setStationState({ branchId, rows }))
      .catch(() => !stop && setStationState({ branchId, rows: [] }));

    return () => {
      stop = true;
    };
  }, [branchId]);

  /*
   * The first tap anywhere turns the sound on.
   */
  useEffect(() => {
    if (sound) return;

    const unlock = () => setSound(unlockChime());

    window.addEventListener("pointerdown", unlock, { once: true });

    return () => window.removeEventListener("pointerdown", unlock);
  }, [sound]);

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));

    document.addEventListener("fullscreenchange", sync);

    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const stations = stationState?.branchId === branchId ? stationState.rows : null;
  /* a remembered station that no longer exists falls back to all */
  const activeStation = stations?.some((row) => row.id === stationId) ? stationId : "";
  const dir = i18n.dir() === "rtl" ? "rtl" : "ltr";
  const rush = useRushAlarm(branchId, activeStation, sound);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  if (failure && !branches) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <InfoBanner tone="danger" title={failure} action={<Button size="sm" variant="outline" onClick={() => window.location.reload()}>{t("retry")}</Button>} />
      </div>
    );
  }

  if (!branches) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <Spinner label={t("loading")} />
      </div>
    );
  }

  if (!branchId) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <InfoBanner tone="warning" title={t("noBranch")} description={t("noBranchHint")} />
      </div>
    );
  }

  return (
    <AccessScopeProvider scope={{ type: "branch", branchId }}>
      {rush.alarm.length > 0 && <RushAlarmBanner alarm={rush.alarm} sound={sound} onAcknowledge={rush.acknowledge} />}
      <div className={`flex flex-1 flex-col gap-4 px-3 py-4 sm:px-5 ${rush.alarm.length > 0 ? "kds-rush-shake" : ""}`}>
        <div className="flex flex-wrap items-center gap-3">
          {branches.length > 1 && (
            <div className="w-56">
              <Select
                aria-label={t("branch")}
                dir={dir}
                value={branchId}
                onValueChange={(next) => {
                  setBranchId(next);
                  setStationId("");
                  save(STATION_KEY, "");
                }}
                options={branches.map((row) => ({ value: row.id, label: row.name }))}
              />
            </div>
          )}
          <div className="w-56">
            <Select
              aria-label={t("station")}
              dir={dir}
              disabled={!stations}
              value={activeStation || ALL_STATIONS}
              onValueChange={(next) => {
                const value = next === ALL_STATIONS ? "" : next;

                setStationId(value);
                save(STATION_KEY, value);
              }}
              options={[{ value: ALL_STATIONS, label: t("allStations") }, ...(stations ?? []).map((row) => ({ value: row.id, label: row.name }))]}
            />
          </div>

          <SegmentedControl
            aria-label={t("view")}
            dir={dir}
            tone="primary"
            value={view}
            onValueChange={(next) => setView((VIEWS as string[]).includes(next) ? (next as View) : "live")}
            options={[
              { value: "live", label: t("views.live"), icon: <LayoutGrid /> },
              { value: "recipes", label: t("views.recipes"), icon: <BookOpen /> },
              { value: "overview", label: t("kds.views.overview"), icon: <Gauge /> },
              { value: "printing", label: t("kds.views.printing"), icon: <Printer /> },
              { value: "settings", label: t("kds.views.settings"), icon: <Settings2 /> },
              { value: "archive", label: t("views.archive"), icon: <History /> },
            ]}
          />

          <KdsGuideButton view={view} />

          {view === "live" && (
            <SegmentedControl
              aria-label={t("filter")}
              dir={dir}
              value={filter}
              onValueChange={(next) => {
                const value = (FILTERS as string[]).includes(next) ? (next as BoardFilter) : "active";

                setFilter(value);
                save(FILTER_KEY, value);
              }}
              options={FILTERS.map((value) => ({ value, label: t(`filters.${value}`) }))}
            />
          )}

          <div className="ms-auto flex flex-wrap items-center gap-2">
            <Button
              variant={sound ? "outline" : "primary"}
              onClick={() => {
                setSound(unlockChime());
                playChime();
              }}
            >
              {sound ? <Volume2 aria-hidden="true" className="size-4" /> : <VolumeX aria-hidden="true" className="size-4" />}
              {sound ? t("soundOn") : t("turnOnSound")}
            </Button>
            <Button variant="outline" onClick={toggleFullscreen}>
              {fullscreen ? <Minimize aria-hidden="true" className="size-4" /> : <Maximize aria-hidden="true" className="size-4" />}
              {fullscreen ? t("exitFullscreen") : t("fullscreen")}
            </Button>
          </div>
        </div>

        {!sound && view === "live" && <InfoBanner tone="warning" icon={<VolumeX />} title={t("soundHint")} />}

        {stations === null ? (
          <div className="flex flex-1 items-center justify-center py-16">
            <Spinner label={t("loading")} />
          </div>
        ) : view === "live" ? (
          <KitchenBranchContext.Provider value={branchId}>
            <KitchenBoard query={{ branchId, stationId: activeStation }} filter={filter} stations={stations} sound={sound} />
          </KitchenBranchContext.Provider>
        ) : view === "recipes" ? (
          <RecipeBook
            key={branchId}
            branchId={branchId}
          />
        ) : view === "overview" ? (
          <KitchenOverview branchId={branchId} />
        ) : view === "printing" ? (
          <KitchenPrinting branchId={branchId} stationId={activeStation || undefined} />
        ) : view === "settings" ? (
          <KitchenSettings branchId={branchId} />
        ) : (
          <KitchenArchive branchId={branchId} stationId={activeStation} stations={stations} />
        )}
      </div>
    </AccessScopeProvider>
  );
}
