import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Bike,
  CheckCircle2,
  Clock,
  MapPin,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  useGuestText,
} from "./guest-text";

import {
  Loading,
  Message,
} from "./guest-ui";

import {
  loadTracking,
  mergeTrackEvent,
  osmLink,
  relativePoints,
  streamUrl,
  trackProblem,
  type TrackProblem,
  type TrackView,
} from "./track-api";

/*
 * ==========================================
 * ORDER TRACKING — /track/:token (D2_MAP §5)
 * ==========================================
 *
 * The customer follows their delivery: status,
 * the driver's first name and vehicle, the
 * estimated arrival and a simple picture of
 * where the driver is relative to them (no map
 * library in this app). Live via the public
 * SSE stream (no token needed, so plain
 * EventSource), polling as a fallback.
 */
const STEPS = ["confirmed", "preparing", "out_for_delivery", "delivered"] as const;

const STEP_OF: Record<string, number> = {
  new: 0,
  confirmed: 0,
  preparing: 1,
  ready_for_dispatch: 1,
  assigned: 1,
  picked_up: 2,
  out_for_delivery: 2,
  delivered: 3,
};

function Picture({ view }: { view: TrackView }) {
  const { t } = useGuestText();
  const where = view.driver?.location ?? null;
  const spots = relativePoints(where, view.destination);

  if (!spots.driver && !spots.destination) return null;

  return (
    <figure className="w-full space-y-2">
      <svg viewBox="0 0 100 100" role="img" aria-label={t("track.pictureLabel")} className="mx-auto aspect-square w-full max-w-xs rounded-3xl bg-neutral-100 dark:bg-neutral-800">
        {spots.driver && spots.destination && <line x1={spots.driver[0]} y1={spots.driver[1]} x2={spots.destination[0]} y2={spots.destination[1]} strokeDasharray="3 3" className="stroke-neutral-400" strokeWidth={1} />}
        {spots.destination && <circle cx={spots.destination[0]} cy={spots.destination[1]} r={5} className="fill-emerald-600" />}
        {spots.driver && <circle cx={spots.driver[0]} cy={spots.driver[1]} r={5} className={where?.stale ? "fill-neutral-400" : "fill-blue-600"} />}
      </svg>
      <figcaption className="flex justify-center gap-4 text-xs text-neutral-600 dark:text-neutral-300">
        {spots.driver && <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-blue-600" />{t("track.driverDot")}</span>}
        {spots.destination && <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-emerald-600" />{t("track.youDot")}</span>}
      </figcaption>
      {where?.stale && <p className="text-center text-xs text-neutral-500">{t("track.stale")}</p>}
    </figure>
  );
}

export function Track() {
  const { token = "" } = useParams();
  const { t, dir, language, ready } = useGuestText();
  const [view, setView] = useState<TrackView | null>(null);
  const [problem, setProblem] = useState<TrackProblem | null>(null);
  const viewRef = useRef<TrackView | null>(null);

  useEffect(() => {
    let stopped = false;
    let source: EventSource | null = null;
    let timer: number | null = null;

    const apply = (next: TrackView | "expired") => {
      if (stopped) return;

      if (next === "expired") {
        setProblem("expired");
        source?.close();

        return;
      }

      viewRef.current = next;
      setView(next);

      if (next.finished) source?.close();
    };

    const poll = () =>
      loadTracking(token)
        .then(apply)
        .catch((error: unknown) => {
          if (stopped) return;

          const kind = trackProblem(error);

          if (kind !== "busy" || !viewRef.current) setProblem(kind);
        });

    void poll().then(() => {
      if (stopped || viewRef.current?.finished) return;

      if (typeof window.EventSource === "function") {
        source = new EventSource(streamUrl(token));
        source.addEventListener("tracking", (event) => {
          try {
            apply(mergeTrackEvent(viewRef.current, JSON.parse((event as MessageEvent<string>).data)));
          } catch {
            // broken event: wait for the next one
          }
        });
        source.onerror = () => {
          source?.close();
          source = null;

          if (!stopped && timer === null && !viewRef.current?.finished) timer = window.setInterval(() => void poll(), 15_000);
        };
      } else {
        timer = window.setInterval(() => void poll(), 15_000);
      }
    });

    return () => {
      stopped = true;
      source?.close();

      if (timer !== null) window.clearInterval(timer);
    };
  }, [token]);

  if (!ready) return <Loading />;
  if (problem && problem !== "busy") return <Message title={t(`track.problem.${problem}.title`)} body={t(`track.problem.${problem}.body`)} />;
  if (!view) return <Loading />;

  const step = STEP_OF[view.status];
  const failed = view.finished && view.status !== "delivered";
  const statusText = t(`track.status.${view.status}`, { defaultValue: view.statusLabel || view.status });

  return (
    <div dir={dir} lang={language} className="flex min-h-full flex-col items-center bg-white px-6 py-10 text-neutral-900 dark:bg-neutral-900 dark:text-neutral-50">
      <main className="flex w-full max-w-md flex-col items-center gap-6">
        <header className="space-y-1 text-center">
          <p className="text-sm text-neutral-500 dark:text-neutral-400">{t("track.order", { ref: view.orderRef })}</p>
          <h1 className="flex items-center justify-center gap-2 text-2xl font-bold">
            {view.status === "delivered" && <CheckCircle2 aria-hidden="true" className="size-7 text-emerald-600" />}
            {statusText}
          </h1>
        </header>

        {!failed && step !== undefined && (
          <ol className="grid w-full grid-cols-4 gap-2" aria-label={t("track.progress")}>
            {STEPS.map((key, index) => (
              <li key={key} className="space-y-1 text-center">
                <span className={`block h-1.5 rounded-full ${index <= step ? "bg-emerald-600" : "bg-neutral-200 dark:bg-neutral-700"}`} />
                <span className={`block text-xs ${index <= step ? "font-semibold" : "text-neutral-500 dark:text-neutral-400"}`}>{t(`track.steps.${key}`)}</span>
              </li>
            ))}
          </ol>
        )}

        {view.eta && !view.finished && (
          <div className="flex w-full items-center gap-3 rounded-3xl bg-neutral-100 p-4 dark:bg-neutral-800">
            <Clock aria-hidden="true" className="size-6 shrink-0" />
            <div>
              <p className="text-lg font-bold">{t("track.eta", { count: Math.max(1, Math.round(view.eta.minutes)) })}</p>
              {view.eta.distanceKm !== null && <p className="text-sm text-neutral-600 dark:text-neutral-300">{t("track.distance", { value: view.eta.distanceKm.toFixed(1) })}</p>}
            </div>
          </div>
        )}

        {view.driver && !view.finished && (
          <div className="flex w-full items-center gap-3 rounded-3xl border border-neutral-200 p-4 dark:border-neutral-700">
            <Bike aria-hidden="true" className="size-6 shrink-0" />
            <p className="text-base">
              {t("track.driver", { name: view.driver.firstName })}
              {view.driver.vehicleType && <span className="block text-sm text-neutral-500 dark:text-neutral-400">{t(`track.vehicle.${view.driver.vehicleType}`, { defaultValue: "" })}</span>}
            </p>
          </div>
        )}

        {!view.finished && <Picture view={view} />}

        {view.destination && (
          <a href={osmLink(view.destination.lat, view.destination.lng)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm underline">
            <MapPin aria-hidden="true" className="size-4" />
            {t("track.openDestination")}
          </a>
        )}
      </main>
    </div>
  );
}
