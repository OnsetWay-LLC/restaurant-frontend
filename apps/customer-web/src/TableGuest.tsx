import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ArrowLeft,
  BellRing,
  Droplets,
  Footprints,
  HandPlatter,
  MessageSquareText,
  Receipt,
  ScrollText,
  UtensilsCrossed,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  DigitalMenu,
  type BranchMenuDto,
} from "@onsetway/menu-renderer";

import {
  brandingOf,
  cancelRequest,
  errorCode,
  guestError,
  myRequests,
  openTable,
  sendRequest,
  sendTableOrder,
  tableMenu,
  type RequestType,
  type ServiceKind,
  type ServiceRequest,
  type TableSession,
} from "./guest-api";

import {
  MEDIA_BASE,
  useGuestText,
} from "./guest-text";

import {
  BigButton,
  GuestFrame,
  Loading,
  Message,
} from "./guest-ui";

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
  const [failure, setFailure] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>("home");
  const [menu, setMenu] = useState<BranchMenuDto | null>(null);
  const [menuBranding, setMenuBranding] = useState<unknown>(null);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [sent, setSent] = useState<ServiceRequest | null>(null);
  const [kind, setKind] = useState<ServiceKind>("water");
  const [note, setNote] = useState("");

  const open = useCallback(async () => {
    try {
      setFailure(null);
      setSession(await openTable(token));
    } catch (error) {
      setFailure(guestError(t, error));
    }
  }, [token, t]);

  useEffect(() => {
    let stop = false;

    openTable(token)
      .then((next) => !stop && setSession(next))
      .catch((error) => !stop && setFailure(guestError(t, error)));

    return () => {
      stop = true;
    };
  }, [token, t]);

  const sessionToken = session?.session_token ?? "";

  /*
   * The table's calls, kept fresh while the
   * guest waits.
   */
  useEffect(() => {
    if (!sessionToken) return;

    let stop = false;

    const load = () =>
      myRequests(sessionToken)
        .then((rows) => !stop && setRequests(rows))
        .catch(() => undefined);

    void load();
    const timer = window.setInterval(load, 10_000);

    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [sessionToken]);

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

  if (failure) return <Message title={t("guest.cantOpen")} body={failure} action={<button type="button" onClick={() => void open()} className="mt-2 rounded-full bg-neutral-900 px-6 py-3 font-bold text-white">{t("guest.retry")}</button>} />;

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
          <DigitalMenu
            branding={canOrder ? branding : { ...branding, digital: { ...branding.digital, orderingEnabled: false } }}
            menu={menu}
            language={language}
            restaurantName={name}
            mediaBase={MEDIA_BASE}
            checkout={{ kind: "table", table: session.table.code }}
            onPlaceOrder={async (order) => {
              try {
                await withSession((current) => sendTableOrder(current, order.cart, order.note));
              } catch (error) {
                throw new Error(guestError(t, error), { cause: error });
              }

              return { number: "" };
            }}
            className="h-full"
          />
        ) : (
          <Loading />
        )}
      </div>
    );
  }

  const open_ = requests.filter((row) => row.status === "pending" || row.status === "acknowledged");

  return (
    <GuestFrame branding={branding} name={name}>
      <p className="rounded-full bg-(--mr-primary-soft) px-5 py-2 text-lg font-bold text-(--mr-primary-text)">{t("guest.table", { code: session.table.code })}</p>

      {notice && <p role="alert" className="w-full rounded-2xl bg-(--mr-surface) p-3 text-center font-semibold ring-1 ring-(--mr-border)">{notice}</p>}

      {screen === "home" && (
        <>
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
                    <span className="block font-bold">{t(`guest.requests.${row.sub_type ?? row.type}`)}</span>
                    <span className="text-sm text-(--mr-muted)">{t(row.status === "acknowledged" ? "guest.onTheWay" : "guest.waiting")}</span>
                  </span>
                  {row.status === "pending" && (
                    <button
                      type="button"
                      className="rounded-full px-3 py-1.5 text-sm font-bold ring-1 ring-(--mr-border)"
                      onClick={() => {
                        void withSession((current) => cancelRequest(current, row.id))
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
        </>
      )}

      {screen === "call" && (
        <>
          <Back label={t("guest.back")} onClick={() => setScreen("home")} />
          <h1 className="text-center text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("guest.callTitle")}</h1>
          <BigButton icon={<Footprints aria-hidden="true" className="size-7" />} label={t("guest.justCome")} hint={t("guest.justComeHint")} onClick={() => void call("call_waiter")} />
          <BigButton tone="soft" icon={<HandPlatter aria-hidden="true" className="size-7" />} label={t("guest.bring")} hint={t("guest.bringHint")} onClick={() => setScreen("bring")} />
          <BigButton tone="soft" icon={<Receipt aria-hidden="true" className="size-7" />} label={t("guest.bill")} onClick={() => void call("bill")} />
          {busy && <Loading />}
        </>
      )}

      {screen === "bring" && (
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
