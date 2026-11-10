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
  Zap,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  InfoBanner,
  Spinner,
  toast,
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

import type {
  Station,
} from "./kds-api";

import {
  filterTickets,
  getSettings,
  itemAction,
  listStationSettings,
  newRushStations,
  patchItem,
  replaceTicket,
  rushStations,
  sortTickets,
  thresholdsFor,
  type BoardFilter,
  type ItemAction,
  type ItemResult,
  type KdsQuery,
  type KdsSettings,
  type KdsTicket,
  type StationSettings,
} from "./kds-tickets";

import {
  watchKds,
  type FeedMode,
  type KitchenFeed,
} from "./kitchen-stream";

import {
  TicketCard,
  type TicketCommand,
} from "./TicketCard";

import {
  TicketSheets,
  type OpenSheet,
} from "./TicketSheets";

/*
 * ==========================================
 * LIVE BOARD (K1 — /kds/tickets + /kds/stream)
 * ==========================================
 *
 * Tickets for the chosen branch/station, live
 * from the stream (polled while it's down). A
 * new ticket rings the chime; a station going
 * into rush rings it twice.
 */
export function KitchenBoard({
  query,
  filter,
  stations,
  sound,
}: {
  query: KdsQuery;
  filter: BoardFilter;
  stations: readonly Station[];
  sound: boolean;
}) {
  const { t } = useTranslation("kds/kds");
  const key = `${query.branchId}|${query.stationId}`;
  const [snapshot, setSnapshot] = useState<{ key: string; rows: KdsTicket[]; offsetMs: number } | null>(null);
  const [mode, setMode] = useState<FeedMode>("connecting");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
  const [now, setNow] = useState(() => Date.now());
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const [config, setConfig] = useState<{ branchId: string; settings: KdsSettings | null; stations: StationSettings[] | null } | null>(null);
  const feed = useRef<KitchenFeed | null>(null);
  const seen = useRef<{ key: string; ids: Set<string>; rush: Set<string> } | null>(null);
  const soundRef = useRef(sound);

  const can = {
    prioritize: useCan("kds.ticket.prioritize"),
    reprint: useCan("kds.print.reprint"),
    recallLate: useCan("kds.ticket.recall"),
    voidConfirm: useCan("kds.ticket.void-confirm"),
    fireCourse: useCan("kds.course.fire"),
    report: useCan(["kds.item.report-86", "kds.item.report-waste"]),
  };

  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);

    return () => window.clearInterval(timer);
  }, []);

  /*
   * The thresholds that colour the timers
   * (branch defaults + each station's own).
   */
  useEffect(() => {
    let stop = false;

    getSettings(query.branchId)
      .catch(() => null)
      .then(async (settings) => {
        const rows = await listStationSettings(query.branchId, settings ?? undefined).catch(() => null);

        if (!stop) setConfig({ branchId: query.branchId, settings, stations: rows });
      });

    return () => {
      stop = true;
    };
  }, [query.branchId]);

  useEffect(() => {
    const watcher = watchKds({
      query: { branchId: query.branchId, stationId: query.stationId },
      onSnapshot: ({ items, offsetMs }) => {
        const fresh = items.filter((row) => row.items.some((item) => item.status === "queued")).map((row) => row.id);
        const rush = rushStations(items);

        if (seen.current?.key === key) {
          const known = seen.current.ids;
          const rang = fresh.some((id) => !known.has(id));
          const newRush = newRushStations(seen.current.rush, items);

          if (soundRef.current && (rang || newRush.length > 0)) playChime();
          if (soundRef.current && newRush.length > 0) window.setTimeout(playChime, 800);
          fresh.forEach((id) => known.add(id));
          seen.current.rush = rush;
        } else {
          seen.current = { key, ids: new Set(fresh), rush };
        }

        setSnapshot({ key, rows: sortTickets(items), offsetMs });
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
  }, [key, query.branchId, query.stationId]);

  const rows = snapshot?.key === key ? snapshot.rows : null;
  const shown = useMemo(() => filterTickets(rows ?? [], filter), [rows, filter]);
  const rushing = useMemo(() => [...rushStations(rows ?? [])], [rows]);
  const names = useMemo(() => new Map(stations.map((station) => [station.id, station.name])), [stations]);
  const settings = config?.branchId === query.branchId ? config : null;

  const updateRows = (change: (rows: KdsTicket[]) => KdsTicket[]) =>
    setSnapshot((current) => (current && current.key === key ? { ...current, rows: change(current.rows) } : current));

  const applyItem = (ticketId: string, result: ItemResult) => {
    if (result.item.id) updateRows((current) => patchItem(current, ticketId, result.item, result.ticketClosed));
    if (result.posActionRequired) toast.info(t("kds.posActionRequired"));
    feed.current?.refresh();
  };

  const runItem = async (ticket: KdsTicket, itemId: string, action: ItemAction) => {
    setBusy((current) => new Set([...current, itemId]));
    setActionError(null);

    try {
      applyItem(ticket.id, await itemAction(ticket.id, itemId, action));
    } catch (error) {
      setActionError(errorMessage(error, "errors.action"));
      feed.current?.refresh();
    } finally {
      setBusy((current) => {
        const next = new Set(current);

        next.delete(itemId);

        return next;
      });
    }
  };

  const command = (ticket: KdsTicket, next: TicketCommand) => {
    if (next.kind === "item") {
      if (next.action === "void-request") setSheet({ kind: "void", ticket, item: next.item });
      else void runItem(ticket, next.item.id, next.action);
      return;
    }

    if (next.kind === "item-more") {
      setSheet({ kind: "item-more", ticket, item: next.item });
      return;
    }

    setSheet({ kind: next.kind, ticket });
  };

  const itemCount = shown.reduce((sum, row) => sum + row.items.filter((item) => item.status !== "bumped" && item.status !== "voided").length, 0);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-section-title text-fg">
          {t("summary", { count: shown.length })}
          <span className="ms-2 type-body text-fg-secondary">{t("lines", { count: itemCount })}</span>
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

      {rushing.length > 0 && (
        <InfoBanner
          tone="danger"
          icon={<Zap />}
          title={t("kds.rushOn", { stations: rushing.map((id) => names.get(id) ?? rows?.find((row) => row.station_id === id)?.station_name ?? "").filter(Boolean).join("، ") })}
          description={t("kds.rushHint")}
        />
      )}

      <AcksPanel branchId={query.branchId} stationId={query.stationId} sound={sound} />

      {loadError && <InfoBanner tone="danger" icon={<WifiOff />} title={loadError} description={rows ? t("staleHint") : undefined} />}
      {actionError && (
        <div role="alert">
          <InfoBanner tone="danger" title={actionError} action={<Button size="sm" variant="ghost" onClick={() => setActionError(null)}>{t("dismiss")}</Button>} />
        </div>
      )}

      {rows === null ? (
        <div className="flex flex-1 items-center justify-center py-16">{!loadError && <Spinner label={t("loading")} />}</div>
      ) : shown.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-card border border-border bg-surface py-16">
          <EmptyState icon={<ChefHat aria-hidden="true" className="size-6" />} title={t("empty.title")} description={t(`empty.${filter}`)} />
        </div>
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((ticket) => (
            <TicketCard
              key={ticket.id}
              ticket={ticket}
              now={now}
              offsetMs={snapshot?.offsetMs ?? 0}
              thresholds={thresholdsFor(ticket.station_id, settings?.stations ?? null, settings?.settings ?? null)}
              showStation={!query.stationId}
              busy={busy}
              can={can}
              onCommand={command}
            />
          ))}
        </div>
      )}

      <TicketSheets
        sheet={sheet}
        branchId={query.branchId}
        stations={stations}
        canFireCourse={can.fireCourse}
        onClose={() => setSheet(null)}
        onTicket={(ticket) => updateRows((current) => replaceTicket(current, ticket))}
        onItem={applyItem}
        onRefresh={() => feed.current?.refresh()}
      />
    </div>
  );
}
