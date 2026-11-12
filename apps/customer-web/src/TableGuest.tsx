import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ArrowLeft,
  BellRing,
  CalendarClock,
  Minus,
  Plus,
  Droplets,
  Footprints,
  HandPlatter,
  MessageSquareText,
  Receipt,
  ScrollText,
  UtensilsCrossed,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import type {
  BranchMenuDto,
} from "@onsetway/menu-renderer";

import {
  brandingOf,
  cancelRequest,
  cancelServiceCall,
  errorCode,
  guestError,
  myRequests,
  openTable,
  sendRequest,
  sendServiceCall,
  sendTableOrder,
  serviceCalls,
  serviceCatalog,
  tableMenu,
  tableState,
  type RequestType,
  type ServiceCall,
  type ServiceKind,
  type ServiceRequest,
  type TableSession,
} from "./guest-api";

import {
  i18n,
  SUPPORTED_LANGUAGES,
} from "@onsetway/i18n";

import {
  pickNames,
  tableLabel,
  serviceLines,
  type ServiceCatalog,
} from "./guest-logic";

import {
  useGuestText,
} from "./guest-text";

import {
  loadRatingForm,
} from "./rating-api";

import {
  OrderingMenu,
} from "./ordering/OrderingMenu";

import {
  BigButton,
  GuestFrame,
  Loading,
  Message,
} from "./guest-ui";

import {
  TableGeoOffers,
} from "./GeoSignup";

type Screen = "home" | "call" | "bring" | "sent" | "menu";

function Back({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-2 self-start rounded-full px-3 py-2 font-bold hover:bg-(--mr-primary-soft)">
      <ArrowLeft aria-hidden="true" className="size-5 rtl:rotate-180" />
      {label}
    </button>
  );
}

/*
 * ==========================================
 * GUEST AT A TABLE — /qr/t/:token
 * ==========================================
 *
 * The QR on the table opens two choices: call
 * the waiter (just come, or bring something),
 * or the menu to order. All in the
 * restaurant's own design.
 */
export function TableGuest() {
  const { token = "" } = useParams();
  const { t, language } = useGuestText();
  const [session, setSession] = useState<TableSession | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [screen, setScreen] = useState<Screen>("home");
  const [menu, setMenu] = useState<BranchMenuDto | null>(null);
  const [menuBranding, setMenuBranding] = useState<unknown>(null);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [sent, setSent] = useState<ServiceRequest | null>(null);
  const [kind, setKind] = useState<ServiceKind>("water");
  const [note, setNote] = useState("");
  const [catalog, setCatalog] = useState<ServiceCatalog | null>(null);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [calls, setCalls] = useState<ServiceCall[]>([]);

  const open = useCallback(async () => {
    try {
      setFailure(null);
      setSession(await openTable(token));
    } catch (error) {
      setFailure(error ?? new Error("failed"));
    }
  }, [token]);

  useEffect(() => {
    let stop = false;

    openTable(token)
      .then((next) => !stop && setSession(next))
      .catch((error) => !stop && setFailure(error ?? new Error("failed")));

    return () => {
      stop = true;
    };
  }, [token]);

  const sessionToken = session?.session_token ?? "";

  /*
   * The table opens in the menu's main language
   * (like the kiosk), not the phone's: the menu
   * is loaded as soon as the table opens, and
   * the guest can switch from the home screen.
   */
  const defaulted = useRef(false);
  const languages = menu?.menu_languages ?? [];

  useEffect(() => {
    if (!sessionToken || menu) return;

    let stop = false;

    tableMenu(sessionToken)
      .then((reply) => {
        if (stop) return;

        setMenu(reply.menu);
        setMenuBranding(reply.branding);
      })
      .catch(() => undefined);

    return () => {
      stop = true;
    };
  }, [sessionToken, menu]);

  useEffect(() => {
    const first = menu?.menu_languages?.[0];

    if (!first || defaulted.current) return;

    defaulted.current = true;
    if (i18n.resolvedLanguage !== first) void i18n.changeLanguage(first);
  }, [menu]);
  const waitsForOrder = session?.can_order === false;

  /*
   * "Rate your visit" only once the server
   * takes a rating (the bill is paid and the
   * order closed, not rated yet): asked now and
   * every half minute.
   */
  const [canRate, setCanRate] = useState(false);

  useEffect(() => {
    if (!sessionToken) return;

    let stop = false;

    const check = () =>
      loadRatingForm({ kind: "qr", session: sessionToken })
        .then(() => !stop && setCanRate(true))
        .catch(() => !stop && setCanRate(false));

    void check();
    const timer = window.setInterval(check, 30_000);

    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [sessionToken]);

  /*
   * The table's calls, kept fresh while the
   * guest waits.
   */
  useEffect(() => {
    if (!sessionToken) return;

    let stop = false;

    const load = () => {
      void myRequests(sessionToken)
        .then((rows) => !stop && setRequests(rows))
        .catch(() => undefined);
      // C1 §8: what each call asked for (an older server has no such list).
      void serviceCalls(sessionToken)
        .then((rows) => !stop && setCalls(rows))
        .catch(() => undefined);
      // Q1 §1: the same session can order once the waiter opens the table.
      if (waitsForOrder) {
        void tableState(sessionToken)
          .then((state) => !stop && state.can_order !== undefined && setSession((current) => (current ? { ...current, can_order: state.can_order } : current)))
          .catch(() => undefined);
      }
    };

    load();
    const timer = window.setInterval(load, 10_000);

    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [sessionToken, waitsForOrder]);

  const branding = useMemo(() => brandingOf(session?.branding ?? menuBranding), [session?.branding, menuBranding]);
  const name = session?.restaurant_name ?? "";
  const canOrder = session?.can_order !== false;

  /*
   * A session ends with the table's order: open
   * a fresh one and try again once.
   */
  const withSession = async <T,>(run: (session: string) => Promise<T>): Promise<T> => {
    try {
      return await run(sessionToken);
    } catch (error) {
      if (errorCode(error) !== "QR_SESSION_EXPIRED") throw error;

      const next = await openTable(token);

      setSession(next);

      return run(next.session_token);
    }
  };

  const call = async (type: RequestType, sub?: ServiceKind, text?: string) => {
    setBusy(true);
    setNotice(null);

    try {
      const row = await withSession((current) => sendRequest(current, { type, ...(sub ? { sub_type: sub } : {}), ...(text?.trim() ? { note: text.trim() } : {}) }));

      setSent(row);
      setRequests((current) => [row, ...current.filter((other) => other.id !== row.id)]);
      setScreen("sent");
    } catch (error) {
      setNotice(guestError(t, error));
    } finally {
      setBusy(false);
    }
  };

  /*
   * The "bring something" panel (C1 §8): the
   * branch's own list when it has one, else
   * water / napkins / something else.
   */
  const showBring = async () => {
    setScreen("bring");

    if (catalog) return;

    try {
      setCatalog(await withSession(serviceCatalog));
    } catch {
      setCatalog({ allow_note: true, items: [] });
    }
  };

  const sendBring = async () => {
    const items = serviceLines(picked, catalog?.items ?? []);

    if (items.length === 0) return;

    setBusy(true);
    setNotice(null);

    try {
      const reply = await withSession((current) => sendServiceCall(current, { items, ...(note.trim() && catalog?.allow_note ? { note: note.trim() } : {}) }));
      const first = reply.created?.[0];

      setSent({ id: first?.request_id ?? "", type: "need_service", sub_type: null, note: null, status: "pending", press_count: 1, repeated: Boolean(first?.repeated) });
      setPicked({});
      setScreen("sent");
      void withSession(myRequests).then(setRequests).catch(() => undefined);
      void withSession(serviceCalls).then(setCalls).catch(() => undefined);
    } catch (error) {
      setNotice(guestError(t, error));
    } finally {
      setBusy(false);
    }
  };

  const showMenu = async () => {
    setScreen("menu");

    if (menu) return;

    try {
      const reply = await withSession(tableMenu);

      setMenu(reply.menu);
      setMenuBranding(reply.branding);
      if (reply.restaurant_name && !session?.restaurant_name) setSession((current) => (current ? { ...current, restaurant_name: reply.restaurant_name } : current));
    } catch (error) {
      setScreen("home");
      setNotice(guestError(t, error));
    }
  };

  if (failure) return <Message title={t("guest.cantOpen")} body={guestError(t, failure)} action={<button type="button" onClick={() => void open()} className="mt-2 rounded-full bg-neutral-900 px-6 py-3 font-bold text-white">{t("guest.retry")}</button>} />;

  if (!session) return <Loading />;

  if (screen === "menu") {
    return (
      <div className="relative h-full">
        <button
          type="button"
          onClick={() => setScreen("home")}
          aria-label={t("guest.back")}
          className="fixed start-3 top-3 z-50 flex size-11 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow-md"
        >
          <ArrowLeft aria-hidden="true" className="size-5 rtl:rotate-180" />
        </button>
        {menu ? (
          <OrderingMenu
            mode={canOrder ? "table" : "browse"}
            branding={branding}
            menu={menu}
            restaurantName={name}
            checkout={{ kind: "table", table: session.table.code }}
            onPlaceOrder={async (order) => {
              try {
                await withSession((current) => sendTableOrder(current, order.cart, order.note));
              } catch (error) {
                throw new Error(guestError(t, error), { cause: error });
              }

              return { number: "" };
            }}
          />
        ) : (
          <Loading />
        )}
      </div>
    );
  }

  const open_ = requests.filter((row) => row.status === "pending" || row.status === "acknowledged");

  /*
   * A call from the service panel says what it
   * asked for ("2 × Napkins, Water").
   */
  const callLabel = (row: ServiceRequest) => {
    const lines = calls.find((call) => call.id === row.id)?.lines ?? [];

    return lines.length ? lines.map((line) => `${line.quantity > 1 ? `${line.quantity} × ` : ""}${pickNames(line.names, language)}`).join(language === "ar" ? "، " : ", ") : t(`guest.requests.${row.sub_type ?? row.type}`);
  };
  const catalogItems = catalog?.items ?? [];

  return (
    <GuestFrame branding={branding} name={name}>
      <p className="rounded-full bg-(--mr-primary-soft) px-5 py-2 text-lg font-bold text-(--mr-primary-text)">{tableLabel(session.table.code, t)}</p>

      {session.reserved_soon && (
        <p className="flex w-full items-center gap-2 rounded-2xl bg-(--mr-surface) p-3 text-sm font-semibold ring-1 ring-(--mr-border)">
          <CalendarClock aria-hidden="true" className="size-5 shrink-0 text-(--mr-primary)" />
          {session.reserved_from ? t("guest.reservedFrom", { time: new Date(session.reserved_from).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }) }) : t("guest.reservedSoon")}
        </p>
      )}

      {notice && <p role="alert" className="w-full rounded-2xl bg-(--mr-surface) p-3 text-center font-semibold ring-1 ring-(--mr-border)">{notice}</p>}

      {screen === "home" && (
        <>
          {languages.length > 1 && (
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={t("header.language")}>
              {languages.map((code) => (
                <button
                  key={code}
                  type="button"
                  lang={code}
                  aria-pressed={code === language}
                  onClick={() => void i18n.changeLanguage(code)}
                  className={`rounded-full px-4 py-1.5 text-sm font-bold ring-1 ring-(--mr-border) ${code === language ? "bg-(--mr-primary) text-(--mr-on-primary)" : "bg-(--mr-surface)"}`}
                >
                  {SUPPORTED_LANGUAGES.find((entry) => entry.code === code)?.nativeName ?? code}
                </button>
              ))}
            </div>
          )}
          <h1 className="text-center text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("guest.welcome")}</h1>
          <BigButton icon={<BellRing aria-hidden="true" className="size-7" />} label={t("guest.callWaiter")} hint={t("guest.callWaiterHint")} onClick={() => setScreen("call")} />
          <BigButton
            tone="soft"
            icon={<ScrollText aria-hidden="true" className="size-7" />}
            label={t(canOrder ? "guest.orderMenu" : "guest.browseMenu")}
            hint={t(canOrder ? "guest.orderMenuHint" : "guest.browseMenuHint")}
            onClick={() => void showMenu()}
          />
          {open_.length > 0 && (
            <ul className="w-full space-y-2">
              {open_.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 rounded-2xl bg-(--mr-surface) p-3 ring-1 ring-(--mr-border)">
                  <span>
                    <span className="block font-bold">{callLabel(row)}</span>
                    <span className="text-sm text-(--mr-muted)">{t(row.status === "acknowledged" ? "guest.onTheWay" : "guest.waiting")}</span>
                  </span>
                  {row.status === "pending" && (
                    <button
                      type="button"
                      className="rounded-full px-3 py-1.5 text-sm font-bold ring-1 ring-(--mr-border)"
                      onClick={() => {
                        void withSession((current) => (calls.some((call) => call.id === row.id && call.lines.length > 0) ? cancelServiceCall(current, row.id) : cancelRequest(current, row.id)))
                          .then(() => setRequests((current) => current.filter((other) => other.id !== row.id)))
                          .catch((error) => setNotice(guestError(t, error)));
                      }}
                    >
                      {t("guest.cancel")}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <TableGeoOffers session={sessionToken} />
          {sessionToken && canRate && (
            <Link
              to={`/rate/qr/${encodeURIComponent(sessionToken)}`}
              className="w-full rounded-full py-3 text-center text-sm font-bold text-(--mr-primary) ring-1 ring-(--mr-border)"
            >
              {t("rating.rateVisit")}
            </Link>
          )}
        </>
      )}

      {screen === "call" && (
        <>
          <Back label={t("guest.back")} onClick={() => setScreen("home")} />
          <h1 className="text-center text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("guest.callTitle")}</h1>
          <BigButton icon={<Footprints aria-hidden="true" className="size-7" />} label={t("guest.justCome")} hint={t("guest.justComeHint")} onClick={() => void call("call_waiter")} />
          <BigButton tone="soft" icon={<HandPlatter aria-hidden="true" className="size-7" />} label={t("guest.bring")} hint={t("guest.bringHint")} onClick={() => void showBring()} />
          <BigButton tone="soft" icon={<Receipt aria-hidden="true" className="size-7" />} label={t("guest.bill")} onClick={() => void call("bill")} />
          {busy && <Loading />}
        </>
      )}

      {screen === "bring" && !catalog && <Loading />}

      {screen === "bring" && catalog && catalogItems.length > 0 && (
        <>
          <Back label={t("guest.back")} onClick={() => setScreen("call")} />
          <h1 className="text-center text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("guest.bringTitle")}</h1>
          <ul className="w-full space-y-2">
            {catalogItems.map((item) => {
              const count = picked[item.id] ?? 0;
              const label = pickNames(item.names, language);

              return (
                <li key={item.id} className={`flex items-center justify-between gap-3 rounded-2xl p-3 ${count > 0 ? "bg-(--mr-primary-soft) ring-2 ring-(--mr-primary)" : "bg-(--mr-surface) ring-1 ring-(--mr-border)"}`}>
                  <button type="button" className="min-w-0 flex-1 text-start text-lg font-bold" onClick={() => setPicked((current) => ({ ...current, [item.id]: count > 0 ? count : item.default_qty }))}>
                    {label}
                  </button>
                  <span className="flex items-center gap-2">
                    <button type="button" aria-label={t("guest.less", { name: label })} disabled={count === 0} onClick={() => setPicked((current) => ({ ...current, [item.id]: Math.max(0, count - 1) }))} className="flex size-10 items-center justify-center rounded-full ring-1 ring-(--mr-border) disabled:opacity-40">
                      <Minus aria-hidden="true" className="size-4" />
                    </button>
                    <span className="w-6 text-center text-lg font-bold" aria-live="polite">{count}</span>
                    <button type="button" aria-label={t("guest.more", { name: label })} disabled={count >= item.max_qty} onClick={() => setPicked((current) => ({ ...current, [item.id]: Math.min(item.max_qty, count + 1) }))} className="flex size-10 items-center justify-center rounded-full bg-(--mr-primary) text-(--mr-on-primary) disabled:opacity-40">
                      <Plus aria-hidden="true" className="size-4" />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
          {catalog.allow_note && (
            <label className="block w-full space-y-1.5">
              <span className="font-bold">{t("guest.noteOptional")}</span>
              <textarea value={note} maxLength={200} rows={2} onChange={(event) => setNote(event.target.value)} className="w-full rounded-2xl bg-(--mr-surface) p-3 ring-1 ring-(--mr-border) outline-none focus:ring-2 focus:ring-(--mr-primary)" />
            </label>
          )}
          <button
            type="button"
            disabled={busy || serviceLines(picked, catalogItems).length === 0}
            onClick={() => void sendBring()}
            className="h-14 w-full rounded-full bg-(--mr-primary) text-lg font-bold text-(--mr-on-primary) shadow-md disabled:opacity-60"
          >
            {t("guest.send")}
          </button>
        </>
      )}

      {screen === "bring" && catalog && catalogItems.length === 0 && (
        <>
          <Back label={t("guest.back")} onClick={() => setScreen("call")} />
          <h1 className="text-center text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("guest.bringTitle")}</h1>
          <div className="grid w-full grid-cols-3 gap-2">
            {([
              ["water", <Droplets key="w" aria-hidden="true" className="size-6" />],
              ["napkins", <UtensilsCrossed key="n" aria-hidden="true" className="size-6" />],
              ["other", <MessageSquareText key="o" aria-hidden="true" className="size-6" />],
            ] as const).map(([code, icon]) => (
              <button
                key={code}
                type="button"
                aria-pressed={kind === code}
                onClick={() => setKind(code)}
                className={`flex flex-col items-center gap-2 rounded-2xl p-4 font-bold ${kind === code ? "bg-(--mr-primary) text-(--mr-on-primary)" : "bg-(--mr-surface) ring-1 ring-(--mr-border)"}`}
              >
                {icon}
                {t(`guest.requests.${code}`)}
              </button>
            ))}
          </div>
          <label className="block w-full space-y-1.5">
            <span className="font-bold">{t(kind === "other" ? "guest.whatToBring" : "guest.noteOptional")}</span>
            <textarea value={note} maxLength={200} rows={3} onChange={(event) => setNote(event.target.value)} className="w-full rounded-2xl bg-(--mr-surface) p-3 ring-1 ring-(--mr-border) outline-none focus:ring-2 focus:ring-(--mr-primary)" />
          </label>
          <button
            type="button"
            disabled={busy || (kind === "other" && !note.trim())}
            onClick={() => void call("need_service", kind, note)}
            className="h-14 w-full rounded-full bg-(--mr-primary) text-lg font-bold text-(--mr-on-primary) shadow-md disabled:opacity-60"
          >
            {t("guest.send")}
          </button>
        </>
      )}

      {screen === "sent" && sent && (
        <>
          <BellRing aria-hidden="true" className="size-16 text-(--mr-primary)" />
          <h1 className="text-center text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t(sent.repeated ? "guest.reminded" : "guest.sentTitle")}</h1>
          <p className="text-center text-(--mr-muted)">{t("guest.sentBody")}</p>
          <button
            type="button"
            onClick={() => {
              setNote("");
              setScreen("home");
            }}
            className="h-12 rounded-full bg-(--mr-primary) px-8 font-bold text-(--mr-on-primary) shadow-md"
          >
            {t("guest.done")}
          </button>
        </>
      )}
    </GuestFrame>
  );
}
