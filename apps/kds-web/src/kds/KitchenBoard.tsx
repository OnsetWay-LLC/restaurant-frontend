import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ChefHat,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  InfoBanner,
  Spinner,
} from "@onsetway/ui";

import {
  playChime,
} from "./chime";

import {
  errorMessage,
} from "./errors";

import {
  AcksPanel,
} from "./AcksPanel";

import {
  groupByOrder,
  isHeldLine,
  listHeld,
  markLine,
  withHeld,
  type Station,
  type Ticket,
  type TicketQuery,
} from "./kds-api";

import {
  watchKitchen,
  type FeedMode,
  type KitchenFeed,
} from "./kitchen-stream";

import {
  TicketCard,
} from "./TicketCard";

/*
 * ==========================================
 * LIVE BOARD
 * ==========================================
 *
 * Tickets for the chosen branch/station, live
 * from the stream (or polled when it's down).
 * A new line in the kitchen rings the chime.
 */
const HELD_POLL_MS = 15_000;

export function KitchenBoard({
  query,
  stations,
  sound,
}: {
  query: TicketQuery;
  stations: readonly Station[];
  sound: boolean;
}) {
  const { t } = useTranslation("kds/kds");
  const key = `${query.branchId}|${query.stationId}|${query.status}`;
  const [snapshot, setSnapshot] = useState<{ key: string; rows: Ticket[] } | null>(null);
  const [mode, setMode] = useState<FeedMode>("connecting");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
  const [now, setNow] = useState(() => Date.now());
  const [held, setHeld] = useState<{ branchId: string; rows: Ticket[] } | null>(null);
  const feed = useRef<KitchenFeed | null>(null);
  const seen = useRef<{ key: string; ids: Set<string> } | null>(null);
  const soundRef = useRef(sound);

  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const watcher = watchKitchen({
      query: { branchId: query.branchId, stationId: query.stationId, status: query.status },
      onSnapshot: (rows) => {
        /*
         * Chime when a line arrives that this
         * screen hasn't seen yet (not on the
         * first snapshot after opening).
         */
        const fresh = rows.filter((row) => row.kitchen_status === "sent" && row.status !== "voided").map((row) => row.line_id);

        if (seen.current?.key === key) {
          const known = seen.current.ids;

          if (fresh.some((id) => !known.has(id)) && soundRef.current) playChime();
          fresh.forEach((id) => known.add(id));
        } else {
          seen.current = { key, ids: new Set(fresh) };
        }

        setSnapshot({ key, rows });
        setNow(Date.now());
      },
      onMode: setMode,
      onError: (error) => setLoadError(error ? errorMessage(error, "errors.load") : null),
    });

    feed.current = watcher;

    return () => {
      watcher.stop();
      feed.current = null;
    };
  }, [key, query.branchId, query.stationId, query.status]);

  /*
   * W2 §6: held lines (not to cook yet) join
   * their order's ticket. Polled every 15 s —
   * the server fires them on the same beat.
   * Quietly empty when not allowed.
   */
  const showHeld = query.status !== "ready";

  useEffect(() => {
    if (!showHeld) return;

    let stop = false;
    const load = () =>
      listHeld(query.branchId)
        .then((rows) => !stop && setHeld({ branchId: query.branchId, rows }))
        .catch(() => !stop && setHeld({ branchId: query.branchId, rows: [] }));

    void load();

    const timer = window.setInterval(() => void load(), HELD_POLL_MS);

    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [query.branchId, showHeld]);

  const rows = useMemo(() => {
    if (snapshot?.key !== key) return null;

    const extra = showHeld && held?.branchId === query.branchId ? held.rows : [];

    return withHeld(snapshot.rows, extra, query.stationId);
  }, [snapshot, key, held, showHeld, query.branchId, query.stationId]);
  const tickets = useMemo(() => groupByOrder(rows ?? []), [rows]);

  const names = useMemo(() => new Map(stations.map((station) => [station.id, station.name])), [stations]);
  const stationName = query.stationId ? undefined : (id: string | null) => (id ? (names.get(id) ?? null) : t("noStation"));

  /*
   * One line or a whole ticket. The server takes
   * one line per call, so a ticket goes line by
   * line; the screen updates at once and the next
   * snapshot confirms it.
   */
  const mark = async (lines: Ticket[], step: "ready" | "served") => {
    const ids = lines.map((line) => line.line_id);

    setBusy((current) => new Set([...current, ...ids]));
    setActionError(null);

    const done: string[] = [];
    let failure: unknown = null;

    for (const line of lines) {
      try {
        await markLine(line.line_id, step);
        done.push(line.line_id);
      } catch (error) {
        failure = failure ?? error;
      }
    }

    setSnapshot((current) => {
      if (!current || current.key !== key) return current;

      const changed = new Set(done);
      const next = current.rows
        .map((row) => (changed.has(row.line_id) ? { ...row, kitchen_status: step } : row))
        .filter((row) => row.kitchen_status !== "served" && !(query.status === "sent" && row.kitchen_status === "ready"));

      return { key: current.key, rows: next };
    });

    setBusy((current) => {
      const next = new Set(current);

      ids.forEach((id) => next.delete(id));

      return next;
    });

    if (failure) setActionError(errorMessage(failure, "errors.action"));
    feed.current?.refresh();
  };

  const lineCount = (rows ?? []).filter((row) => row.status !== "voided" && !isHeldLine(row)).length;

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-section-title text-fg">
          {t("summary", { count: tickets.length })}
          <span className="ms-2 type-body text-fg-secondary">{t("lines", { count: lineCount })}</span>
        </p>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-control px-2.5 py-1 type-label ${mode === "live" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>
            {mode === "live" ? <Wifi aria-hidden="true" className="size-4" /> : <WifiOff aria-hidden="true" className="size-4" />}
            {t(`feed.${mode}`)}
          </span>
          <Button size="sm" variant="ghost" onClick={() => feed.current?.refresh()}>
            <RefreshCw aria-hidden="true" className="size-4" />
            {t("refresh")}
          </Button>
        </div>
      </div>

      <AcksPanel branchId={query.branchId} stationId={query.stationId} sound={sound} />

      {loadError && <InfoBanner tone="danger" icon={<WifiOff />} title={loadError} description={rows ? t("staleHint") : undefined} />}
      {actionError && (
        <div role="alert">
          <InfoBanner tone="danger" title={actionError} action={<Button size="sm" variant="ghost" onClick={() => setActionError(null)}>{t("dismiss")}</Button>} />
        </div>
      )}

      {rows === null ? (
        <div className="flex flex-1 items-center justify-center py-16">
          {!loadError && <Spinner label={t("loading")} />}
        </div>
      ) : tickets.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-card border border-border bg-surface py-16">
          <EmptyState icon={<ChefHat aria-hidden="true" className="size-6" />} title={t("empty.title")} description={t(`empty.${query.status}`)} />
        </div>
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {tickets.map((ticket) => (
            <TicketCard key={ticket.orderId} ticket={ticket} now={now} stationName={stationName} busy={busy} onMark={(lines, step) => void mark(lines, step)} />
          ))}
        </div>
      )}
    </div>
  );
}
