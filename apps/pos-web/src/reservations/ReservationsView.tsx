import {
  useState,
} from "react";

import {
  CalendarClock,
  Clock,
  StickyNote,
  Users,
} from "lucide-react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  ChoiceChip,
  EmptyState,
  Skeleton,
} from "@onsetway/ui";

import {
  BookingContact,
} from "@onsetway/self-service";

import {
  listReservations,
} from "../pos/pos-api";

import {
  usePos,
} from "../pos/pos-context";

import {
  useNow,
} from "../pos/use-now";

import {
  dayOf,
  groupOf,
  minutesUntil,
  readBookings,
  sortBookings,
  type BookingGroup,
  type PosBooking,
} from "./bookings-logic";

export const bookingsKey = (branchId: string, day: string) => ["pos", "bookings", branchId, day] as const;

/*
 * The day's bookings, every minute (the rail's
 * count and the screen share it). No access →
 * `denied`.
 */
export function useBookings(branchId: string, day: string) {
  const query = useQuery({
    queryKey: bookingsKey(branchId, day),
    queryFn: async () => readBookings(await listReservations(branchId, day)),
    enabled: Boolean(branchId),
    refetchInterval: 60_000,
    retry: false,
  });
  const status = query.isError ? toApiError(query.error).status : null;

  return { ...query, denied: status === 401 || status === 403 };
}

const TONE: Record<BookingGroup, "warning" | "info" | "neutral" | "success"> = { soon: "warning", now: "success", later: "info", past: "neutral" };

/*
 * ==========================================
 * TABLE BOOKINGS — the POS screen (host desk)
 * ==========================================
 *
 * Today (or tomorrow) at a glance: who is due in
 * the next hour first, with a countdown, how
 * many, which table, their note — and call /
 * WhatsApp to confirm, right from the till.
 */
export function ReservationsView() {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const now = useNow(true, 30_000);
  const [which, setWhich] = useState<"today" | "tomorrow">("today");
  const day = dayOf(new Date(now + (which === "tomorrow" ? 86_400_000 : 0)));
  const bookings = useBookings(pos.branchId, day);
  const rows = sortBookings(bookings.data ?? [], now);
  const people = rows.filter((row) => row.status === "booked").reduce((sum, row) => sum + row.partySize, 0);

  return (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="me-auto flex items-center gap-2 type-page-title text-fg">
          <CalendarClock aria-hidden="true" className="size-6 text-brand-primary" />
          {t("bookings.title")}
        </h1>
        {bookings.data && <p className="type-body-sm text-fg-secondary">{t("bookings.summary", { count: rows.filter((row) => row.status === "booked").length, people })}</p>}
      </div>

      <div className="flex gap-2">
        {(["today", "tomorrow"] as const).map((key) => (
          <ChoiceChip key={key} selected={which === key} onClick={() => setWhich(key)}>
            {t(`bookings.${key}`)}
          </ChoiceChip>
        ))}
      </div>

      {bookings.denied ? (
        <div className="rounded-2xl border border-border bg-surface py-10">
          <EmptyState icon={<CalendarClock aria-hidden="true" className="size-6" />} title={t("bookings.denied")} description={t("bookings.deniedHint")} />
        </div>
      ) : bookings.isLoading ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface py-10">
          <EmptyState icon={<CalendarClock aria-hidden="true" className="size-6" />} title={t("bookings.empty")} />
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((row) => (
            <li key={row.id}>
              <BookingCard booking={row} now={now} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BookingCard({ booking, now }: { booking: PosBooking; now: number }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const language = i18n.resolvedLanguage ?? "ar";
  const group = groupOf(booking, now);
  const until = minutesUntil(booking.startsAt, now);
  const time = new Date(booking.startsAt).toLocaleTimeString(language, { hour: "numeric", minute: "2-digit" });
  const when = booking.status !== "booked" ? null : until > 0 ? t("bookings.inMinutes", { count: until }) : until >= -15 ? t("bookings.dueNow") : null;

  return (
    <article className={`flex h-full flex-col gap-3 rounded-2xl border bg-surface p-4 shadow-sm ${group === "soon" ? "border-2 border-warning" : "border-border"} ${group === "past" ? "opacity-70" : ""}`}>
      <header className="flex flex-wrap items-center gap-2">
        <span className="type-section-title tabular-nums text-fg" dir="ltr">{time}</span>
        <Badge variant={TONE[group]}>{booking.status === "booked" ? t(`bookings.group.${group}`) : t(`bookings.status.${booking.status}`, { defaultValue: booking.status })}</Badge>
        {when && (
          <span className={`ms-auto flex items-center gap-1 type-caption ${group === "soon" ? "font-bold text-warning" : "text-fg-secondary"}`}>
            <Clock aria-hidden="true" className="size-3.5" />
            {when}
          </span>
        )}
      </header>

      <div className="space-y-1 type-body-sm">
        <p className="text-lg font-bold text-fg"><bdi>{booking.name || t("bookings.noName")}</bdi></p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-fg-secondary">
          <span className="inline-flex items-center gap-1">
            <Users aria-hidden="true" className="size-4" />
            {t("bookings.people", { count: booking.partySize })}
          </span>
          {booking.table && <bdi>{booking.table}</bdi>}
          <span>{t("bookings.code", { code: booking.code })}</span>
        </p>
        {/* the number itself dials */}
        {booking.phone && (
          <a href={`tel:${booking.phone.replace(/[^\d+]/g, "")}`} className="block font-semibold text-brand-primary underline-offset-2 hover:underline" dir="ltr">
            {booking.phone}
          </a>
        )}
        {booking.notes && (
          <p className="flex items-start gap-1.5 rounded-xl bg-surface-muted p-2 text-fg">
            <StickyNote aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <bdi>{booking.notes}</bdi>
          </p>
        )}
      </div>

      {booking.status === "booked" && (
        <div className="mt-auto">
          <BookingContact branchId={pos.branchId} booking={{ name: booking.name, phone: booking.phone, partySize: booking.partySize, startsAt: booking.startsAt, code: booking.code, table: booking.table }} />
        </div>
      )}
    </article>
  );
}
