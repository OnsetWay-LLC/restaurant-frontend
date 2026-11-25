import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

import {
  CalendarCheck,
  Minus,
  Plus,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  availability,
  book,
  brandingOf,
  cancelBooking,
  directSession,
  errorCode,
  guestError,
  publicMenu,
  type PublicMenu,
  type Reservation,
} from "./guest-api";

import {
  bookingDays,
  PHONE_OK,
  readBookingRules,
  type BookingRules,
  type Slot,
} from "./guest-logic";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useGuestText,
} from "./guest-text";

import {
  GuestFrame,
  Loading,
} from "./guest-ui";

// until the restaurant's own limits are known
const MAX_PARTY = 30;
const DAYS = 14;

/*
 * ==========================================
 * BOOK A TABLE — /r/:branchCode (C1 DRC §9)
 * ==========================================
 *
 * How many, which day, a free time, then a name
 * and a phone. Seats are held, not a given
 * table. The booking code shows at the end, with
 * a way to cancel it.
 */
export function Booking() {
  const { branchCode = "" } = useParams();
  const { t, language } = useGuestText();
  // the owner's limits (booking settings), as the server tells them
  const [rules, setRules] = useState<BookingRules>({ maxParty: null, advanceDays: null });
  const maxParty = rules.maxParty ?? MAX_PARTY;
  const days = useMemo(() => bookingDays(new Date(), rules.advanceDays === null ? DAYS : rules.advanceDays + 1), [rules.advanceDays]);
  const [info, setInfo] = useState<PublicMenu | null>(null);
  const [party, setParty] = useState(2);
  const [day, setDay] = useState(days[0] ?? "");
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[] } | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const searchKey = `${day}|${party}`;
  // Times for the picked day and party; null while they load.
  const slots = loaded?.key === searchKey ? loaded.slots : null;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  const [booked, setBooked] = useState<Reservation | null>(null);
  const [cancelled, setCancelled] = useState(false);
  // A signed-in customer is known: no name or phone to type (C1 §9).
  const signedIn = useSyncExternalStore(directSession.subscribe, directSession.isCustomer);

  // The restaurant's look and name; the default look if it can't be read.
  useEffect(() => {
    let stop = false;

    publicMenu(branchCode, null)
      .then((next) => !stop && setInfo(next))
      .catch(() => undefined);

    return () => {
      stop = true;
    };
  }, [branchCode]);

  useEffect(() => {
    let stop = false;

    availability(branchCode, day, party)
      .then((next) => {
        if (stop) return;
        setLoaded({ key: `${day}|${party}`, slots: next.slots });
        setRules((current) => ({ maxParty: next.rules.maxParty ?? current.maxParty, advanceDays: next.rules.advanceDays ?? current.advanceDays }));
      })
      .catch((error) => {
        if (stop) return;

        // too many people: the error says the most; the guest is brought back to it
        if (errorCode(error) === "DRC_PARTY_TOO_LARGE") {
          const most = readBookingRules(toApiError(error).data).maxParty;

          if (most) {
            setRules((current) => ({ ...current, maxParty: most }));
            setParty((value) => Math.min(value, most));

            return;
          }
        }

        if (errorCode(error) === "DRC_RESERVATIONS_DISABLED" || errorCode(error) === "BRANCH_NOT_FOUND") setClosed(guestError(t, error));
        else setNotice(guestError(t, error));
        setLoaded({ key: `${day}|${party}`, slots: [] });
      });

    return () => {
      stop = true;
    };
  }, [branchCode, day, party, t]);

  const branding = useMemo(() => brandingOf(info?.branding), [info?.branding]);
  const restaurant = info?.restaurant_name ?? "";
  const timeOf = (iso: string) => new Date(iso).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
  const dayLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString(language, { weekday: "short", day: "numeric", month: "short" });
  const phoneOk = signedIn || PHONE_OK.test(phone.trim());
  const nameOk = signedIn || Boolean(name.trim());
  const field = "h-12 w-full rounded-2xl bg-(--mr-surface) px-4 ring-1 ring-(--mr-border) outline-none focus:ring-2 focus:ring-(--mr-primary)";

  const submit = async () => {
    if (!slot || !nameOk || !phoneOk) return;

    setBusy(true);
    setNotice(null);

    try {
      const who = signedIn ? {} : { name: name.trim(), phone: phone.trim() };

      setBooked(await book({ branch_code: branchCode, starts_at: slot.starts_at, party_size: party, ...who, ...(notes.trim() ? { notes: notes.trim() } : {}) }));
    } catch (error) {
      setNotice(guestError(t, error));
      if (errorCode(error) === "DRC_SLOT_FULL") void availability(branchCode, day, party).then((next) => setLoaded({ key: searchKey, slots: next.slots })).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!booked) return;

    setBusy(true);
    setNotice(null);

    try {
      await cancelBooking(booked.code, signedIn ? "" : phone.trim());
      setCancelled(true);
    } catch (error) {
      setNotice(guestError(t, error));
    } finally {
      setBusy(false);
    }
  };

  if (closed) {
    return (
      <GuestFrame branding={branding} name={restaurant}>
        <p className="text-center text-lg font-semibold">{closed}</p>
      </GuestFrame>
    );
  }

  if (booked) {
    return (
      <GuestFrame branding={branding} name={restaurant}>
        <CalendarCheck aria-hidden="true" className="size-16 text-(--mr-primary)" />
        <h1 className="text-center text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t(cancelled ? "booking.cancelledTitle" : "booking.doneTitle")}</h1>
        {!cancelled && (
          <>
            <p className="text-center">{t("booking.doneBody", { count: booked.party_size, day: new Date(booked.starts_at).toLocaleDateString(language, { weekday: "short", day: "numeric", month: "short" }), time: timeOf(booked.starts_at) })}</p>
            <p className="rounded-full bg-(--mr-primary-soft) px-6 py-2 text-xl font-bold text-(--mr-primary-text)">
              {t("booking.code")} <bdi dir="ltr">{booked.code}</bdi>
            </p>
            <p className="text-center text-sm text-(--mr-muted)">{t("booking.keepCode")}</p>
            {notice && <p role="alert" className="w-full rounded-2xl bg-(--mr-surface) p-3 text-center font-semibold ring-1 ring-(--mr-border)">{notice}</p>}
            <button type="button" disabled={busy} onClick={() => void cancel()} className="h-12 rounded-full px-6 font-bold ring-1 ring-(--mr-border) disabled:opacity-60">
              {t("booking.cancel")}
            </button>
          </>
        )}
      </GuestFrame>
    );
  }

  return (
    <GuestFrame branding={branding} name={restaurant}>
      <h1 className="text-center text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("booking.title")}</h1>

      <div className="flex w-full items-center justify-between gap-3 rounded-2xl bg-(--mr-surface) p-3 ring-1 ring-(--mr-border)">
        <span className="font-bold">{t("booking.party")}</span>
        <span className="flex items-center gap-3">
          <button type="button" aria-label={t("booking.fewer")} disabled={party <= 1} onClick={() => { setSlot(null); setParty((value) => Math.max(1, value - 1)); }} className="flex size-10 items-center justify-center rounded-full ring-1 ring-(--mr-border) disabled:opacity-40">
            <Minus aria-hidden="true" className="size-4" />
          </button>
          <span className="w-8 text-center text-xl font-bold" aria-live="polite">{party}</span>
          <button type="button" aria-label={t("booking.more")} disabled={party >= maxParty} onClick={() => { setSlot(null); setParty((value) => Math.min(maxParty, value + 1)); }} className="flex size-10 items-center justify-center rounded-full bg-(--mr-primary) text-(--mr-on-primary) disabled:opacity-40">
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </span>
      </div>

      <div className="w-full space-y-2">
        <p className="font-bold">{t("booking.day")}</p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {days.map((value) => (
            <button key={value} type="button" aria-pressed={day === value} onClick={() => { setSlot(null); setDay(value); }} className={`shrink-0 rounded-2xl px-4 py-2 text-sm font-bold ${day === value ? "bg-(--mr-primary) text-(--mr-on-primary)" : "bg-(--mr-surface) ring-1 ring-(--mr-border)"}`}>
              {dayLabel(value)}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full space-y-2">
        <p className="font-bold">{t("booking.time")}</p>
        {slots === null ? (
          <Loading />
        ) : slots.length === 0 || slots.every((row) => !row.available) ? (
          <p className="rounded-2xl bg-(--mr-surface) p-3 text-center text-(--mr-muted) ring-1 ring-(--mr-border)">{t("booking.noTimes")}</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((row) => (
              <button
                key={row.starts_at}
                type="button"
                disabled={!row.available}
                aria-pressed={slot?.starts_at === row.starts_at}
                onClick={() => setSlot(row)}
                className={`rounded-2xl py-2.5 font-bold tabular-nums disabled:opacity-35 ${slot?.starts_at === row.starts_at ? "bg-(--mr-primary) text-(--mr-on-primary)" : "bg-(--mr-surface) ring-1 ring-(--mr-border)"}`}
              >
                {timeOf(row.starts_at)}
              </button>
            ))}
          </div>
        )}
      </div>

      {slot && (
        <div className="w-full space-y-3">
          {!signedIn && (
            <>
              <label className="block space-y-1.5">
                <span className="font-bold">{t("booking.name")}</span>
                <input value={name} maxLength={100} autoComplete="name" onChange={(event) => setName(event.target.value)} className={field} />
              </label>
              <label className="block space-y-1.5">
                <span className="font-bold">{t("booking.phone")}</span>
                <input value={phone} dir="ltr" inputMode="tel" autoComplete="tel" maxLength={20} onChange={(event) => setPhone(event.target.value)} className={field} />
              </label>
            </>
          )}
          <label className="block space-y-1.5">
            <span className="font-bold">{t("guest.noteOptional")}</span>
            <textarea value={notes} maxLength={300} rows={2} onChange={(event) => setNotes(event.target.value)} className="w-full rounded-2xl bg-(--mr-surface) p-3 ring-1 ring-(--mr-border) outline-none focus:ring-2 focus:ring-(--mr-primary)" />
          </label>
        </div>
      )}

      {notice && <p role="alert" className="w-full rounded-2xl bg-(--mr-surface) p-3 text-center font-semibold ring-1 ring-(--mr-border)">{notice}</p>}

      <button
        type="button"
        disabled={busy || !slot || !nameOk || !phoneOk}
        onClick={() => void submit()}
        className="h-14 w-full rounded-full bg-(--mr-primary) text-lg font-bold text-(--mr-on-primary) shadow-md disabled:opacity-60"
      >
        {slot ? t("booking.confirm", { time: timeOf(slot.starts_at) }) : t("booking.pickTime")}
      </button>
    </GuestFrame>
  );
}
