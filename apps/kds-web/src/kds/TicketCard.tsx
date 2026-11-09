import {
  AlarmClock,
  AlertTriangle,
  Ban,
  Check,
  CheckCheck,
  Clock,
  Flame,
  HandPlatter,
  PauseCircle,
  StickyNote,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
} from "@onsetway/ui";

import {
  clock,
  holdView,
  isHeldLine,
  workLines,
  paceOf,
  quantityText,
  secondsSince,
  waitingSince,
  allReady,
  type OrderTicket,
  type Ticket,
} from "./kds-api";

const PACE_BORDER = {
  ok: "border-border",
  warn: "border-warning",
  late: "border-danger",
} as const;

const PACE_CLOCK = {
  ok: "bg-surface-muted text-fg",
  warn: "bg-warning/15 text-warning",
  late: "bg-danger text-action-danger-fg animate-pulse",
} as const;

/*
 * ==========================================
 * ONE ORDER ON THE KITCHEN SCREEN
 * ==========================================
 *
 * Big order number and table, a running clock
 * that turns amber then red, each line with its
 * extras and notes, and buttons for one line or
 * the whole ticket.
 */
export function TicketCard({
  ticket,
  now,
  stationName,
  busy,
  onMark,
}: {
  ticket: OrderTicket;
  now: number;
  /* set when the screen shows every station */
  stationName?: (stationId: string | null) => string | null;
  busy: ReadonlySet<string>;
  onMark: (lines: Ticket[], step: "ready" | "served") => void;
}) {
  const { t } = useTranslation("kds/kds");
  const age = secondsSince(waitingSince(ticket), now);
  const done = allReady(ticket);
  const pace = done ? "ok" : paceOf(age);
  const live = workLines(ticket.lines);
  const cooking = live.filter((line) => line.kitchen_status === "sent");
  const onlyHeld = live.length === 0 && ticket.lines.some(isHeldLine);
  const ticketBusy = ticket.lines.some((line) => busy.has(line.line_id));
  const type = ticket.orderType ?? "";
  const place = ticket.tableCode ? t("table", { code: ticket.tableCode }) : t(`orderTypes.${type}`, { defaultValue: t("orderTypes.other") });

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-card border-4 bg-surface shadow-sm ${onlyHeld ? "border-dashed border-border-strong opacity-80" : done ? "border-success" : PACE_BORDER[pace]}`}
      aria-label={t("ticketLabel", { number: ticket.dailyNo ?? "—" })}
    >
      <header className={`flex items-start justify-between gap-3 border-b border-border p-4 ${done ? "bg-success/10" : ""}`}>
        <div className="min-w-0">
          <p className="type-display font-bold leading-none text-fg">
            <bdi>#{ticket.dailyNo ?? "—"}</bdi>
          </p>
          <p className="mt-1 truncate type-section-title text-fg-secondary">
            <bdi>{place}</bdi>
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 type-section-title font-bold tabular-nums ${done ? "bg-success/15 text-success" : PACE_CLOCK[pace]}`}>
            {done ? <Check aria-hidden="true" className="size-5" /> : <Clock aria-hidden="true" className="size-5" />}
            <bdi dir="ltr">{clock(age)}</bdi>
          </span>
          {done ? (
            <span className="type-label text-success">{t("ticketReady")}</span>
          ) : (
            pace !== "ok" && <span className={`type-label ${pace === "late" ? "text-danger" : "text-warning"}`}>{t(`pace.${pace}`)}</span>
          )}
          {onlyHeld && <span className="type-label text-fg-secondary">{t("held.ticket")}</span>}
          {ticket.orderType && ticket.tableCode && <Badge variant="neutral">{t(`orderTypes.${type}`, { defaultValue: t("orderTypes.other") })}</Badge>}
        </div>
      </header>

      {/* W6 §4: the customer's allergies */}
      {ticket.allergyWarnings.length > 0 && (
        <div role="alert" className="flex items-start gap-2 bg-danger p-3 text-action-danger-fg">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
          <div className="min-w-0">
            <p className="type-section-title font-bold">{t("allergy.title")}</p>
            <p className="type-body font-semibold">
              {ticket.allergyWarnings.map((row, index) => (
                <span key={`${row.value}-${index}`} className="me-3 inline-block">
                  <bdi>{row.value}</bdi>
                  {row.severity && <span className="ms-1 opacity-90">({t(`allergy.severity.${row.severity}`, { defaultValue: row.severity })})</span>}
                </span>
              ))}
            </p>
          </div>
        </div>
      )}

      <ul className="flex-1 divide-y divide-border">
        {ticket.lines.map((line) => {
          const voided = line.status === "voided";
          const held = !voided && isHeldLine(line);
          const ready = line.kitchen_status === "ready";
          const lineBusy = busy.has(line.line_id);
          const station = stationName?.(line.station_id);

          return (
            <li key={line.line_id} className={`space-y-2 p-4 ${ready ? "bg-success/5" : ""} ${voided ? "bg-danger/5" : ""} ${held ? "bg-surface-muted" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <p className={`min-w-0 type-section-title ${voided ? "text-fg-muted line-through decoration-2" : held ? "text-fg-secondary" : "text-fg"}`}>
                  <span className="me-2 inline-block min-w-8 rounded-control bg-surface-muted px-2 text-center font-bold tabular-nums">
                    <bdi>{quantityText(line.quantity)}</bdi>
                  </span>
                  <bdi>{line.name}</bdi>
                </p>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                  {voided && (
                    <Badge variant="danger">
                      <Ban aria-hidden="true" className="size-3.5" />
                      {t("voided")}
                    </Badge>
                  )}
                  {held && <HeldBadge line={line} now={now} />}
                  {!voided && ready && (
                    <Badge variant="success">
                      <Check aria-hidden="true" className="size-3.5" />
                      {t("status.ready")}
                    </Badge>
                  )}
                  {line.course !== null && line.course !== "" && <Badge variant="info">{t("course", { course: line.course })}</Badge>}
                  {station && <Badge variant="neutral">{station}</Badge>}
                </div>
              </div>

              {line.modifiers.length > 0 && (
                <ul className={`space-y-0.5 ps-12 type-body ${voided ? "text-fg-muted line-through" : "text-fg-secondary"}`}>
                  {line.modifiers.map((modifier, index) => (
                    <li key={`${modifier}-${index}`}>
                      <bdi>+ {modifier}</bdi>
                    </li>
                  ))}
                </ul>
              )}

              {line.notes && (
                <p className={`ms-12 flex items-start gap-2 rounded-control border border-warning/40 bg-warning/10 p-2 type-body font-semibold text-fg ${voided ? "line-through opacity-60" : ""}`}>
                  <StickyNote aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
                  <bdi>{line.notes}</bdi>
                </p>
              )}

              {held && line.fire_error && (
                <p className="ms-12 rounded-control border border-danger/40 bg-danger/10 p-2 type-body-sm font-semibold text-danger">
                  <bdi>{line.fire_error}</bdi>
                </p>
              )}

              {!voided && !held && (
                <div className="flex flex-wrap gap-2 ps-12">
                  {line.kitchen_status === "sent" && (
                    <Button size="lg" disabled={lineBusy} onClick={() => onMark([line], "ready")}>
                      <Check aria-hidden="true" className="size-5" />
                      {t("markReady")}
                    </Button>
                  )}
                  <Button size="lg" variant="outline" disabled={lineBusy} onClick={() => onMark([line], "served")}>
                    <HandPlatter aria-hidden="true" className="size-5" />
                    {t("markServed")}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {live.length > 1 && (
        <footer className="flex flex-wrap gap-2 border-t border-border bg-surface-muted p-3">
          {cooking.length > 0 && (
            <Button size="lg" variant="secondary" className="flex-1" disabled={ticketBusy} onClick={() => onMark(cooking, "ready")}>
              <CheckCheck aria-hidden="true" className="size-5" />
              {t("allReady", { count: cooking.length })}
            </Button>
          )}
          <Button size="lg" variant="outline" className="flex-1" disabled={ticketBusy} onClick={() => onMark(live, "served")}>
            <HandPlatter aria-hidden="true" className="size-5" />
            {t("allServed", { count: live.length })}
          </Button>
        </footer>
      )}
    </article>
  );
}

/*
 * W2 §6: a line held back — not to cook yet.
 * "Fires at 19:30 · 4:12", "Fire by hand",
 * "Coming now", or "Couldn't fire".
 */
function HeldBadge({ line, now }: { line: Ticket; now: number }) {
  const { t } = useTranslation("kds/kds");
  const view = holdView(line, now);

  switch (view.kind) {
    case "timed":
      return (
        <Badge variant="warning">
          <AlarmClock aria-hidden="true" className="size-3.5" />
          {t("held.firesAt", { time: new Date(view.at).toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" }) })}
          <bdi dir="ltr" className="tabular-nums">
            {clock(view.secondsLeft)}
          </bdi>
        </Badge>
      );
    case "due":
      return (
        <Badge variant="info">
          <Flame aria-hidden="true" className="size-3.5" />
          {t("held.firing")}
        </Badge>
      );
    case "error":
      return (
        <Badge variant="danger">
          <PauseCircle aria-hidden="true" className="size-3.5" />
          {t("held.failed")}
        </Badge>
      );
    default:
      return (
        <Badge variant="neutral">
          <PauseCircle aria-hidden="true" className="size-3.5" />
          {t("held.manual")}
        </Badge>
      );
  }
}
