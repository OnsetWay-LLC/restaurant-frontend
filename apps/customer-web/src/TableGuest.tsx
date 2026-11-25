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
  ChefHat,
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
  tableOrders,
  tableState,
  type SentTableOrder,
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
  tableQrAccess,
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

import {
  ReadyToast,
  StageBadge,
  TableOrders,
} from "./TablePager";

import {
  startReadyAlert,
  stopReadyAlert,
} from "./guest-alert";

import {
  batchesToAlert,
  batchStage,
  fastPollMs,
  loadAlerted,
  readyBatchIds,
  rememberSentItems,
  saveAlerted,
  sentItemsFor,
  serverTracksKitchen,
  tableBatches,
  withSentItems,
  type TableBatch,
} from "./table-pager-logic";

import {
  DEMO_TIMES,
  demoBatch,
  pagerDemoAllowed,
} from "./table-pager-demo";

type Screen = "home" | "call" | "bring" | "sent" | "menu" | "order";

interface PlacedTableOrder {
  trackerToken: string | null;
  orderNo: string | null;
}

/*
 * The pager's demo (?pager=demo): dev and
 * gateway builds only.
 */
const PAGER_DEMO = pagerDemoAllowed(typeof window === "undefined" ? "" : window.location.search, { DEV: import.meta.env.DEV, MODE: import.meta.env.MODE });

function Back({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-12 items-center gap-2 self-start rounded-full px-3 py-2 font-bold hover:bg-(--mr-primary-soft)">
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
  const [screen, setScreen] = useState<Screen>(PAGER_DEMO ? "order" : "home");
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
  const [placed, setPlaced] = useState<(PlacedTableOrder & { at: string }) | null>(null);

  /*
   * The table's sent orders from the server: the
   * stage without a tracker (with the waiter →
   * sent to the kitchen), and «follow my order»
   * for a guest who left and scanned again.
   */
  const [tableRows, setTableRows] = useState<SentTableOrder[]>([]);

  /*
   * The ring: once per order when it turns ready
   * (remembered for this tab, so a reload stays
   * quiet). Rung orders the guest hasn't looked
   * at yet show «your order is ready» over the
   * home / menu screen.
   */
  const alertedRef = useRef<{ session: string; ids: Set<string> } | null>(null);
  const screenRef = useRef<Screen>(screen);
  const [unseen, setUnseen] = useState<string[]>([]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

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

  const receiveRows = useCallback(
    (rows: SentTableOrder[]) => {
      setTableRows(rows);

      if (!sessionToken) return;

      if (alertedRef.current?.session !== sessionToken) alertedRef.current = { session: sessionToken, ids: PAGER_DEMO ? new Set() : loadAlerted(sessionToken) };

      const memory = alertedRef.current;
      const fresh = batchesToAlert(tableBatches(rows), memory.ids);

      if (fresh.length === 0) return;

      fresh.forEach((id) => memory.ids.add(id));
      if (!PAGER_DEMO) saveAlerted(sessionToken, memory.ids);
      // A pager: ring and buzz until the guest touches the screen.
      startReadyAlert();
      if (screenRef.current !== "order") setUnseen((current) => [...new Set([...current, ...fresh])]);
    },
    [sessionToken],
  );

  /*
   * The demo: one made-up order walks every
   * stage; the server isn't asked for orders.
   */
  const demoNames = useMemo<[string, string, string]>(() => [t("tracker.demo.item1"), t("tracker.demo.item2"), t("tracker.demo.item3")], [t]);
  const demoNamesRef = useRef(demoNames);

  useEffect(() => {
    demoNamesRef.current = demoNames;
  }, [demoNames]);

  useEffect(() => {
    if (!PAGER_DEMO || !sessionToken) return;

    const startedAt = Date.now();
    let timer = 0;
    const tick = () => {
      const elapsed = Date.now() - startedAt;

      receiveRows([demoBatch(elapsed, startedAt, demoNamesRef.current)]);
      if (elapsed > DEMO_TIMES.served) window.clearInterval(timer);
    };

    timer = window.setInterval(tick, 1_000);
    tick();

    return () => window.clearInterval(timer);
  }, [sessionToken, receiveRows]);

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
  /*
   * What the owner lets the table QR do: the
   * menu to look at only, ordering now, or
   * ordering once the waiter opens the table.
   */
  const access = tableQrAccess(session);
  const { canOrder, menuOnly } = access;

  // Asked again while ordering waits for the waiter, or is off (the owner may change it).
  const watchesAccess = access.waitsForWaiter || menuOnly;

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
      if (!PAGER_DEMO) {
        void tableOrders(sessionToken)
          .then((rows) => !stop && receiveRows(rows))
          .catch(() => undefined);
      }
      // C1 §8: what each call asked for (an older server has no such list).
      void serviceCalls(sessionToken)
        .then((rows) => !stop && setCalls(rows))
        .catch(() => undefined);
      // Q1 §1: the same session can order once the waiter opens the table.
      if (watchesAccess) {
        void tableState(sessionToken)
          .then((state) => {
            if (stop) return;

            setSession((current) =>
              current
                ? {
                    ...current,
                    ...(state.can_order !== undefined ? { can_order: state.can_order } : {}),
                    ...(state.table_qr_mode !== undefined ? { table_qr_mode: state.table_qr_mode } : {}),
                    ...(state.order_start !== undefined ? { order_start: state.order_start } : {}),
                  }
                : current,
            );
          })
          .catch(() => undefined);
      }
    };

    load();
    const timer = window.setInterval(load, 10_000);

    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [sessionToken, watchesAccess, receiveRows]);

  /*
   * Ask often while the guest watches the order
   * (4 s), or while an order is on its way and
   * the server tracks the kitchen (5 s, so the
   * ring comes on any screen).
   */
  const fastMs = fastPollMs(screen === "order", tableRows);

  useEffect(() => {
    if (PAGER_DEMO || !sessionToken || !fastMs) return;

    let stop = false;
    const load = () => void tableOrders(sessionToken).then((rows) => !stop && receiveRows(rows)).catch(() => undefined);

    load();
    const timer = window.setInterval(load, fastMs);

    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [sessionToken, fastMs, receiveRows]);

  const branding = useMemo(() => brandingOf(session?.branding ?? menuBranding), [session?.branding, menuBranding]);
  const name = session?.restaurant_name ?? "";

  /*
   * The table's orders to follow (newest first,
   * last 12 h). Just sent and not listed yet:
   * this visit's order, with the waiter.
   */
  const serverBatches = useMemo(() => tableBatches(tableRows), [tableRows]);
  const rawBatches: TableBatch[] = serverBatches.length > 0 || !placed ? serverBatches : [{ id: "just-sent", status: "submitted", submitted_at: placed.at, reject_reason: null, order_no: placed.orderNo }];
  // The server doesn't list a table order's items yet: show what this phone sent.
  const batches = PAGER_DEMO ? rawBatches : rawBatches.map((batch) => withSentItems(batch, sentItemsFor(sessionToken, batch.submitted_at)));
  const tracksKitchen = PAGER_DEMO || serverTracksKitchen(tableRows);
  const readyIds = readyBatchIds(batches);
  const readyUnseen = unseen.filter((id) => readyIds.includes(id));
  const toastBatch = batches.find((batch) => batch.id === readyUnseen[0]) ?? null;
  const titleReady = readyUnseen.length > 0 || (screen === "order" && readyIds.length > 0);
  const titleNumber = (toastBatch ?? batches.find((batch) => readyIds.includes(batch.id)))?.order_no ?? null;

  // The tab says it too, while an order is ready and not looked at.
  useEffect(() => {
    if (!titleReady) return;

    const before = document.title;

    document.title = titleNumber ? t("tracker.readyTab", { number: titleNumber }) : t("tracker.readyTabNoNumber");

    return () => {
      document.title = before;
    };
  }, [titleReady, titleNumber, t]);

  const viewOrders = () => {
    stopReadyAlert();
    setUnseen([]);
    setScreen("order");
  };

  const toast = toastBatch && screen !== "order" ? <ReadyToast branding={branding} orderNo={toastBatch.order_no ?? null} onView={viewOrders} onDismiss={() => {
    stopReadyAlert();
    setUnseen([]);
  }} /> : null;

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
        {menu ? (
          <OrderingMenu
            // back to the table's start screen, in the menu's own sticky bar
            onBack={() => setScreen("home")}
            mode={canOrder ? "table" : "browse"}
            branding={branding}
            menu={menu}
            restaurantName={name}
            checkout={{ kind: "table", table: session.table.code }}
            onPlaceOrder={async (order) => {
              let reply: PlacedTableOrder;

              try {
                reply = await withSession((current) => sendTableOrder(current, order.cart, order.note));
              } catch (error) {
                throw new Error(guestError(t, error), { cause: error });
              }

              rememberSentItems(sessionToken, order.cart.lines.map((line) => ({ name: line.name, quantity: line.qty })));
              // The pager takes over from the menu's own "sent" sheet.
              setPlaced({ ...reply, at: new Date().toISOString() });
              viewOrders();
              if (!PAGER_DEMO) void tableOrders(sessionToken).then(receiveRows).catch(() => undefined);

              return { number: reply.orderNo ?? "" };
            }}
          />
        ) : (
          <Loading />
        )}
        {menu && menuOnly && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div role="note" className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-(--mr-surface) p-3 shadow-lg ring-1 ring-(--mr-border)">
              <ScrollText aria-hidden="true" className="size-5 shrink-0 text-(--mr-primary)" />
              <p className="min-w-0 flex-1 text-sm font-semibold">{t("guest.menuOnlyNote")}</p>
              <button
                type="button"
                onClick={() => setScreen("call")}
                className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-(--mr-primary) px-4 text-sm font-bold text-(--mr-on-primary)"
              >
                <BellRing aria-hidden="true" className="size-4" />
                {t("guest.callWaiter")}
              </button>
            </div>
          </div>
        )}
        {toast}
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
    <GuestFrame branding={branding} name={name} reach>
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
                  className={`min-h-11 rounded-full px-4 py-1.5 text-sm font-bold ring-1 ring-(--mr-border) ${code === language ? "bg-(--mr-primary) text-(--mr-on-primary)" : "bg-(--mr-surface)"}`}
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
            hint={t(canOrder ? "guest.orderMenuHint" : menuOnly ? "guest.menuOnlyHint" : "guest.browseMenuHint")}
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
          {batches[0] && (
            <button
              type="button"
              onClick={viewOrders}
              className="flex min-h-12 w-full flex-wrap items-center justify-center gap-2 rounded-full bg-(--mr-surface) px-4 py-3 font-bold text-(--mr-primary) ring-1 ring-(--mr-border)"
            >
              <ChefHat aria-hidden="true" className="size-5" />
              {t("tracker.trackLink")}
              <StageBadge stage={batchStage(batches[0])} />
            </button>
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

      {screen === "order" && (
        <>
          <Back label={t("guest.back")} onClick={() => setScreen("home")} />
          {batches.length > 0 ? (
            <TableOrders batches={batches} tracksKitchen={tracksKitchen} demo={PAGER_DEMO}>
              <button type="button" onClick={() => void showMenu()} className="h-12 w-full rounded-full bg-(--mr-surface) px-8 font-bold text-(--mr-primary) ring-1 ring-(--mr-border)">
                {t("success.again")}
              </button>
            </TableOrders>
          ) : (
            <Loading />
          )}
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
      {toast}
    </GuestFrame>
  );
}
