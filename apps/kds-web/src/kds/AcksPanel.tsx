import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertTriangle,
  Ban,
  CheckCheck,
  Check,
  Repeat2,
  SlidersHorizontal,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
} from "@onsetway/ui";

import {
  playChime,
} from "./chime";

import {
  errorMessage,
} from "./errors";

import {
  acknowledgeAck,
  acknowledgeAcks,
  ackWaiting,
  clock,
  isEscalated,
  newAckIds,
  openAcks,
  type AckSnapshot,
  type KitchenAck,
} from "./kds-api";

import {
  watchAcks,
  type KitchenFeed,
} from "./kitchen-stream";
import {
  tableLabel,
} from "./table-label";

const CHANGE_ICONS: Record<string, typeof Ban> = {
  void: Ban,
  modifiers: SlidersHorizontal,
  swap: Repeat2,
};

/*
 * ==========================================
 * CHANGES THE KITCHEN MUST CONFIRM (W2 §5)
 * ==========================================
 *
 * A void, options change or swap of a line the
 * kitchen already has. Live from the stream
 * (polled when it's down); a new one rings the
 * chime. Not confirmed in time → red, with the
 * seconds waiting (a manager has been told).
 */
export function AcksPanel({ branchId, stationId, sound }: { branchId: string; stationId: string; sound: boolean }) {
  const { t } = useTranslation("kds/kds");
  const key = `${branchId}|${stationId}`;
  const [snapshot, setSnapshot] = useState<{ key: string; data: AckSnapshot; at: number } | null>(null);
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
  const [failure, setFailure] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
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
    const watcher = watchAcks({
      branchId,
      stationId,
      onSnapshot: (data) => {
        const previous = seen.current?.key === key ? seen.current.ids : null;

        if (newAckIds(previous, data.items).length > 0 && soundRef.current) playChime();
        seen.current = { key, ids: new Set(openAcks(data.items).map((row) => row.id)) };

        setSnapshot({ key, data, at: Date.now() });
        setGone(new Set());
      },
      onMode: () => undefined,
      onError: () => undefined,
    });

    feed.current = watcher;

    return () => {
      watcher.stop();
      feed.current = null;
    };
  }, [key, branchId, stationId]);

  const data = snapshot?.key === key ? snapshot : null;
  const open = useMemo(() => (data ? openAcks(data.data.items).filter((row) => !gone.has(row.id)) : []), [data, gone]);

  if (!data || open.length === 0) {
    return null;
  }

  const acknowledge = async (rows: KitchenAck[]) => {
    const ids = rows.map((row) => row.id);

    setBusy((current) => new Set([...current, ...ids]));
    setFailure(null);

    try {
      if (ids.length === 1) {
        await acknowledgeAck(ids[0]!);
      } else {
        await acknowledgeAcks(ids);
      }

      setGone((current) => new Set([...current, ...ids]));
    } catch (error) {
      /*
       * Someone already confirmed it.
       */
      if (toApiError(error).code === "POS_ACK_ALREADY") {
        setGone((current) => new Set([...current, ...ids]));
      } else {
        setFailure(errorMessage(error, "errors.action"));
      }
    } finally {
      setBusy((current) => {
        const next = new Set(current);

        ids.forEach((id) => next.delete(id));

        return next;
      });
      feed.current?.refresh();
    }
  };

  const anyEscalated = open.some((row) => isEscalated(row, ackWaiting(row, data.at, now), data.data.escalateAfter));

  return (
    <section
      role="alert"
      aria-label={t("acks.title")}
      className={`space-y-3 rounded-card border-4 p-4 shadow-sm ${anyEscalated ? "border-danger bg-danger/10" : "border-warning bg-warning/10"}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <AlertTriangle aria-hidden="true" className={`size-7 ${anyEscalated ? "text-danger" : "text-warning"}`} />
        <div className="me-auto">
          <h2 className="type-section-title font-bold text-fg">{t("acks.count", { count: open.length })}</h2>
          <p className="type-body-sm text-fg-secondary">{t("acks.hint")}</p>
        </div>
        {open.length > 1 && (
          <Button size="lg" disabled={busy.size > 0} onClick={() => void acknowledge(open)}>
            <CheckCheck aria-hidden="true" className="size-5" />
            {t("acks.all", { count: open.length })}
          </Button>
        )}
      </div>

      {failure && <p className="type-body-sm font-semibold text-danger">{failure}</p>}

      <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {open.map((row) => {
          const waiting = ackWaiting(row, data.at, now);
          const escalated = isEscalated(row, waiting, data.data.escalateAfter);
          const Icon = CHANGE_ICONS[row.change_type] ?? AlertTriangle;
          const place = row.table_code ? tableLabel(row.table_code, t) : null;

          return (
            <li key={row.id} className={`flex flex-col gap-3 rounded-card border-2 bg-surface p-4 ${escalated ? "border-danger" : "border-warning/60"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="type-section-title font-bold text-fg">
                    <bdi>#{row.daily_no ?? "—"}</bdi>
                    {place && <span className="ms-2 type-body text-fg-secondary"><bdi>{place}</bdi></span>}
                  </p>
                  <p className="mt-1 flex items-center gap-2 type-body font-semibold text-fg">
                    <Icon aria-hidden="true" className={`size-5 shrink-0 ${row.change_type === "void" ? "text-danger" : "text-warning"}`} />
                    <bdi>{row.line_name}</bdi>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge variant={row.change_type === "void" ? "danger" : "warning"}>{t(`acks.types.${row.change_type}`, { defaultValue: t("acks.types.other") })}</Badge>
                  <span className={`rounded-control px-2 py-0.5 type-label font-bold tabular-nums ${escalated ? "animate-pulse bg-danger text-action-danger-fg" : "bg-surface-muted text-fg"}`}>
                    <bdi dir="ltr">{clock(waiting)}</bdi>
                  </span>
                </div>
              </div>
              {row.summary && (
                <p className="rounded-control bg-surface-muted p-2 type-body text-fg">
                  <bdi>{row.summary}</bdi>
                </p>
              )}
              {escalated && <p className="type-label font-semibold text-danger">{t("acks.escalated", { count: waiting })}</p>}
              <Button size="lg" variant={escalated ? "destructive" : "primary"} disabled={busy.has(row.id)} onClick={() => void acknowledge([row])}>
                <Check aria-hidden="true" className="size-5" />
                {t("acks.ack")}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
