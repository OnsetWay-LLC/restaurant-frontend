import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ArrowDown,
  Banknote,
  BellRing,
  ChefHat,
  CircleAlert,
  CreditCard,
  Hand,
  KeyRound,
  Loader2,
  PartyPopper,
  Printer,
  Smartphone,
  Timer,
} from "lucide-react";

import {
  MenuThemeRoot,
  QrCode,
  mediaUrl,
  pickText,
  type CartLine,
  type MenuBranding,
  type OrderRequest,
} from "@onsetway/menu-renderer";

import {
  brandingOf,
  errorCode,
  guestError,
  keepKioskToken,
  keptKioskToken,
  kioskCancel,
  kioskOrder,
  kioskOrderStatus,
  kioskRetry,
  kioskSetup,
  type KioskOrder,
  type KioskSetup,
} from "./guest-api";

import {
  draftLines,
  formatMoney,
  kioskPollDelay,
  kioskSettled,
  tokenFromHash,
  type KioskPayment,
  type ReceiptPrintStatus,
} from "./guest-logic";

import {
  i18n,
  SUPPORTED_LANGUAGES,
} from "@onsetway/i18n";

import {
  MEDIA_BASE,
  useGuestText,
} from "./guest-text";

import {
  OrderingMenu,
} from "./ordering/OrderingMenu";

import {
  Loading,
  Message,
} from "./guest-ui";

import {
  countdownMayStart,
  KIOSK_RETURN_SECONDS,
  kioskPaymentOptions,
  kioskTicket,
  pollsForReceipt,
  publicOrigin,
  RECEIPT_LINE_KEYS,
  RECEIPT_POLL_MS,
  RECEIPT_WAIT_MS,
  receiptKey,
  receiptStatus,
  ticketPrintKey,
  trackerUrl,
} from "./kiosk-logic";

import {
  useReturnCountdown,
} from "./kiosk-countdown";

import {
  KioskTicketPrint,
} from "./kiosk-ticket";

const PRINT_DELAY_MS = 1200;
const PRINT_SAFETY_MS = 60_000;

const newKey = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).slice(0, 64);

/*
 * The device token: from the pairing link's
 * #device=… (saved, then wiped from the address
 * bar), else the one kept on this kiosk.
 */
function startToken(): string | null {
  const fromLink = tokenFromHash(window.location.hash);

  if (fromLink) {
    keepKioskToken(fromLink);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    return fromLink;
  }

  return keptKioskToken();
}

/*
 * First start on a new kiosk: the staff type
 * the kiosk code once (from Public QR and kiosk
 * in the admin app).
 */
function Pairing({
  problem,
  onSave,
}: {
  problem: string | null;
  onSave: (token: string) => void;
}) {
  const { t, dir, language } = useGuestText();
  const [value, setValue] = useState("");

  return (
    <div dir={dir} lang={language} className="flex min-h-full flex-col items-center justify-center gap-4 bg-white px-8 text-center text-neutral-900">
      <KeyRound aria-hidden="true" className="size-12 text-neutral-500" />
      <h1 className="text-2xl font-bold">{t("kiosk.pairTitle")}</h1>
      <p className="max-w-md text-neutral-600">{t("kiosk.pairHint")}</p>
      {problem && <p role="alert" className="max-w-md rounded-2xl bg-red-50 p-3 font-semibold text-red-800">{problem}</p>}
      <form
        className="flex w-full max-w-md flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();

          if (value.trim()) onSave(value.trim());
        }}
      >
        <label className="sr-only" htmlFor="kiosk-code">{t("kiosk.pairCode")}</label>
        <input
          id="kiosk-code"
          dir="ltr"
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={t("kiosk.pairCode")}
          className="h-14 w-full rounded-2xl px-4 font-mono ring-1 ring-neutral-300 outline-none focus:ring-2 focus:ring-neutral-900"
        />
        <button type="submit" disabled={!value.trim()} className="h-14 rounded-full bg-neutral-900 text-lg font-bold text-white disabled:opacity-50">
          {t("kiosk.pairSave")}
        </button>
      </form>
    </div>
  );
}

/*
 * Counts down on screen, then back to the start
 * (keyed by the screen, so it starts over when
 * the screen changes).
 */
function ReturnCountdown({ onEnd }: { onEnd: () => void }) {
  const { t } = useGuestText();
  const left = useReturnCountdown(true, KIOSK_RETURN_SECONDS, onEnd);

  return (
    <p className="flex items-center gap-2 text-lg text-(--mr-muted)" aria-live="off">
      <Timer aria-hidden="true" className="size-5" />
      {t("kiosk.autoReturn", { seconds: left })}
    </p>
  );
}

/*
 * The tracker QR, big and framed so a guest
 * scans it from arm's length: «scan to track
 * your order» and «your phone rings when it's
 * ready» (the same pager as the table's QR).
 */
function TrackQr({ url }: { url: string | null }) {
  const { t } = useGuestText();

  if (!url) return null;

  return (
    <section className="flex w-full max-w-md flex-col items-center gap-3 rounded-[2rem] bg-(--mr-primary-soft) p-5 text-(--mr-primary-text) ring-2 ring-(--mr-primary)" aria-label={t("kiosk.trackScan")}>
      <h2 className="flex items-center gap-2 text-[clamp(1.5rem,3.6vmin,2.25rem)] font-extrabold leading-tight text-balance" style={{ fontFamily: "var(--mr-font-heading)" }}>
        <Smartphone aria-hidden="true" className="size-8 shrink-0" />
        {t("kiosk.trackScan")}
      </h2>
      <div className="w-[min(20rem,42vmin)] rounded-3xl bg-white p-4 shadow-lg">
        <QrCode value={url} label={t("kiosk.trackScan")} className="w-full" />
      </div>
      <p className="flex items-center gap-2 text-lg font-semibold">
        <BellRing aria-hidden="true" className="size-6 shrink-0" />
        {t("kiosk.trackRing")}
      </p>
    </section>
  );
}

/*
 * The server prints the receipt on the kiosk's
 * printer (receipt mode "server"): how it went,
 * big, with an arrow down to the printer's slot.
 */
function ReceiptLine({ status }: { status: ReceiptPrintStatus }) {
  const { t } = useGuestText();
  const failed = status === "failed";

  return (
    <p role="status" className={`flex w-full max-w-md items-center justify-center gap-3 rounded-3xl px-5 py-3 text-xl font-bold text-balance ring-2 ${failed ? "bg-(--mr-surface) ring-(--mr-border)" : "bg-(--mr-primary-soft) text-(--mr-primary-text) ring-(--mr-primary)"}`}>
      {failed ? <CircleAlert aria-hidden="true" className="size-8 shrink-0" /> : status === "queued" ? <Loader2 aria-hidden="true" className="size-7 shrink-0 animate-spin" /> : null}
      <span>{t(RECEIPT_LINE_KEYS[status])}</span>
      {!failed && <ArrowDown aria-hidden="true" className="size-8 shrink-0 motion-safe:animate-bounce" />}
    </p>
  );
}

/*
 * After "Confirm": pay on the reader (card) or
 * at the counter, the real total from the
 * server, the order number, the tracker QR and
 * the printed ticket; then back to the start.
 */
function PaymentScreen({
  order,
  setup,
  busy,
  problem,
  canCount,
  receiptLine,
  onRetry,
  onCancel,
  onPrint,
  onFinish,
}: {
  order: KioskOrder;
  setup: KioskSetup;
  busy: boolean;
  problem: string | null;

  // the print is over (browser or server), so the countdown may run
  canCount: boolean;

  // server printing: what to tell the guest (null = the kiosk prints itself)
  receiptLine: ReceiptPrintStatus | null;
  onRetry: (payment: KioskPayment) => void;
  onCancel: () => void;
  onPrint: () => void;
  onFinish: () => void;
}) {
  const { t, language } = useGuestText();
  const total = formatMoney(order.total, order.currency_code || setup.currency_code, language);
  const trackUrl = trackerUrl(publicOrigin(), order.tracker_token, setup.branch_code);
  const counterOk = setup.payments.includes("counter");
  const button = "min-h-16 w-full rounded-full px-6 py-3 text-xl font-bold shadow-md disabled:opacity-60";
  const heading = "text-[clamp(2rem,5vmin,3.25rem)] font-bold leading-tight text-balance";
  const number = "rounded-[2rem] bg-(--mr-primary-soft) px-10 py-3 text-[clamp(3.5rem,12vmin,8rem)] font-extrabold leading-none text-(--mr-primary-text) tabular-nums";
  const typeLabel = t(order.order_type === "takeaway" ? "checkout.takeaway" : "checkout.dineIn");
  const server = setup.receipt?.mode === "server";

  // the server prints: no browser print, so no "print again"
  const reprint = server ? null : (
    <button type="button" onClick={onPrint} className={`${button} flex items-center justify-center gap-2 bg-(--mr-surface) ring-1 ring-(--mr-border)`}>
      <Printer aria-hidden="true" className="size-6" />
      {t("kiosk.printAgain")}
    </button>
  );

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-(--mr-bg) text-(--mr-text)" role="dialog" aria-modal="true" aria-live="polite">
      <div className="flex min-h-full flex-col items-center justify-center gap-[3vmin] px-6 py-8 text-center">
        {order.status === "awaiting_payment" && order.payment === "card" && (
          <>
            <CreditCard aria-hidden="true" className="size-24 animate-pulse text-(--mr-primary)" />
            <h1 className={heading} style={{ fontFamily: "var(--mr-font-heading)" }}>{t("kiosk.payOnReader")}</h1>
            <p className="text-4xl font-bold tabular-nums">{total}</p>
            <p className="max-w-md text-lg text-(--mr-muted)">{t("kiosk.payOnReaderHint")}</p>
            <button type="button" disabled={busy} onClick={onCancel} className={`${button} max-w-sm bg-(--mr-surface) ring-1 ring-(--mr-border)`}>{t("kiosk.cancelOrder")}</button>
          </>
        )}

        {order.status === "awaiting_payment" && order.payment === "counter" && (
          <div className="flex w-full max-w-5xl flex-col items-center gap-[3vmin] landscape:grid landscape:grid-cols-2 landscape:items-center">
            <div className="flex flex-col items-center gap-[2.5vmin]">
              <Banknote aria-hidden="true" className="size-20 text-(--mr-primary)" />
              <p className="text-2xl font-semibold text-(--mr-muted)">{t("kiosk.ticketOrder")}</p>
              <p className={number} dir="ltr">{order.order_no}</p>
              <p className="rounded-full bg-(--mr-surface) px-5 py-1.5 text-xl font-bold ring-1 ring-(--mr-border)">{typeLabel}</p>
              <p className="text-4xl font-bold tabular-nums">{total}</p>
              <h1 className={heading} style={{ fontFamily: "var(--mr-font-heading)" }}>{t("kiosk.takeTicket")}</h1>
              <p className="max-w-md text-lg text-(--mr-muted)">{t("kiosk.payAtCounterHint")}</p>
            </div>
            <div className="flex flex-col items-center gap-[2.5vmin]">
              <TrackQr url={trackUrl} />
              {receiptLine && <ReceiptLine status={receiptLine} />}
              <div className="flex w-full max-w-sm flex-col gap-3">
                <button type="button" onClick={onFinish} className={`${button} bg-(--mr-primary) text-(--mr-on-primary)`}>{t("kiosk.done")}</button>
                {reprint}
              </div>
            </div>
          </div>
        )}

        {order.status === "payment_declined" && (
          <>
            <CircleAlert aria-hidden="true" className="size-24 text-(--mr-primary)" />
            <h1 className={heading} style={{ fontFamily: "var(--mr-font-heading)" }}>{t("kiosk.payDeclinedTitle")}</h1>
            <p className="max-w-md text-lg text-(--mr-muted)">{t("kiosk.payDeclined")}</p>
            <div className="flex w-full max-w-sm flex-col gap-3">
              {order.can_retry && <button type="button" disabled={busy} onClick={() => onRetry("card")} className={`${button} bg-(--mr-primary) text-(--mr-on-primary)`}>{t("kiosk.tryAgain")}</button>}
              {order.can_retry && counterOk && <button type="button" disabled={busy} onClick={() => onRetry("counter")} className={`${button} bg-(--mr-surface) ring-1 ring-(--mr-border)`}>{t("kiosk.switchToCounter")}</button>}
              <button type="button" disabled={busy} onClick={onCancel} className={`${button} bg-(--mr-surface) ring-1 ring-(--mr-border)`}>{t("kiosk.cancelOrder")}</button>
            </div>
          </>
        )}

        {order.status === "confirmed" && (
          <div className="flex w-full max-w-5xl flex-col items-center gap-[3vmin] landscape:grid landscape:grid-cols-2 landscape:items-center">
            <div className="flex flex-col items-center gap-[2.5vmin]">
              <PartyPopper aria-hidden="true" className="size-20 text-(--mr-primary)" />
              <h1 className={heading} style={{ fontFamily: "var(--mr-font-heading)" }}>{t("kiosk.paidTitle")}</h1>
              <p className="text-2xl font-semibold text-(--mr-muted)">{t("kiosk.ticketOrder")}</p>
              <p className={number} dir="ltr">{order.order_no}</p>
              <p className="rounded-full bg-(--mr-surface) px-5 py-1.5 text-xl font-bold ring-1 ring-(--mr-border)">{typeLabel}</p>
              <p className="flex items-center gap-2 text-2xl font-bold">
                <ChefHat aria-hidden="true" className="size-7 text-(--mr-primary)" />
                {t("kiosk.preparing")}
              </p>
              <p className="max-w-md text-lg text-(--mr-muted)">{t("kiosk.paidHint")}</p>
            </div>
            <div className="flex flex-col items-center gap-[2.5vmin]">
              <TrackQr url={trackUrl} />
              {receiptLine ? <ReceiptLine status={receiptLine} /> : !server && <p className="text-lg text-(--mr-muted)">{t("kiosk.ticketPrinted")}</p>}
              <div className="flex w-full max-w-sm flex-col gap-3">
                <button type="button" onClick={onFinish} className={`${button} bg-(--mr-primary) text-(--mr-on-primary)`}>{t("kiosk.done")}</button>
                {reprint}
              </div>
            </div>
          </div>
        )}

        {order.status === "cancelled" && (
          <>
            <CircleAlert aria-hidden="true" className="size-24 text-(--mr-muted)" />
            <h1 className={heading} style={{ fontFamily: "var(--mr-font-heading)" }}>{t("kiosk.cancelledTitle")}</h1>
            <button type="button" onClick={onFinish} className={`${button} max-w-sm bg-(--mr-primary) text-(--mr-on-primary)`}>{t("kiosk.backToStart")}</button>
          </>
        )}

        {/* the countdown starts once the ticket is printed (and again after "print again"; server printing: once printed / failed) */}
        {canCount && <ReturnCountdown key={`${order.id}:${order.status}`} onEnd={onFinish} />}
        {problem && <p role="alert" className="max-w-md rounded-2xl bg-(--mr-surface) p-3 text-lg font-semibold ring-1 ring-(--mr-border)">{problem}</p>}
        {busy && <Loader2 aria-hidden="true" className="size-8 animate-spin text-(--mr-muted)" />}
      </div>
    </div>
  );
}

/*
 * ==========================================
 * KIOSK — /kiosk/:any (Q1 §4)
 * ==========================================
 *
 * A touch screen in the restaurant, known by
 * its device token (X-Device-Token): the logo
 * and "start your order", then the menu, then
 * checkout in big steps (take away / eat here,
 * how to pay, a name, confirm), then pay (card
 * on the reader, or at the counter with the
 * printed ticket) and take the order number and
 * the tracker QR (screen and paper). Nobody
 * touching it for a while → back to the start.
 */
export function Kiosk() {
  const { t, language, dir } = useGuestText();
  const [token, setToken] = useState<string | null>(startToken);
  const [setup, setSetup] = useState<KioskSetup | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [pairProblem, setPairProblem] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(0);
  const [order, setOrder] = useState<KioskOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const settle = useRef<((number: string) => void) | null>(null);
  const [printing, setPrinting] = useState(false);

  // what the guest ordered (the reply has no lines), for the ticket
  const [ordered, setOrdered] = useState<CartLine[]>([]);
  const printed = useRef(new Set<string>());

  useEffect(() => {
    if (!token) return;

    let stop = false;

    kioskSetup(token)
      .then((next) => !stop && setSetup(next))
      .catch((error) => {
        if (stop) return;

        if (errorCode(error) === "KIOSK_DEVICE_INVALID") {
          keepKioskToken(null);
          setPairProblem(guestError(t, error));
          setToken(null);
        } else {
          setFailure(guestError(t, error));
        }
      });

    return () => {
      stop = true;
    };
  }, [token, t]);

  const reset = useCallback(() => {
    settle.current?.("");
    settle.current = null;
    setOrder(null);
    setProblem(null);
    setOrdered([]);
    setStarted(false);
    setRound((value) => value + 1);
  }, []);

  /*
   * Back to the start screen when nobody has
   * touched it for `idle_seconds` (not while an
   * order waits for its payment).
   */
  useEffect(() => {
    if (!started || !setup || order) return;

    let last = Date.now();
    const touch = () => {
      last = Date.now();
    };
    const timer = window.setInterval(() => {
      if (Date.now() - last > setup.idle_seconds * 1000) reset();
    }, 2000);

    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", touch);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
    };
  }, [started, setup, order, reset]);

  /*
   * Server printing (printer-setup §6): the
   * paper this screen waits for, and whether
   * the wait (30 s) is up — then the guest is
   * told to photograph the code and the
   * countdown runs.
   */
  const receipt = setup?.receipt ?? null;
  const paperKey = receiptKey(order, receipt);
  const [timedOutKey, setTimedOutKey] = useState<string | null>(null);
  const timedOut = paperKey !== null && timedOutKey === paperKey;

  useEffect(() => {
    if (!paperKey) return;

    const timer = window.setTimeout(() => setTimedOutKey(paperKey), RECEIPT_WAIT_MS);

    return () => window.clearTimeout(timer);
  }, [paperKey]);

  /*
   * While the order waits for its payment, ask
   * the server how it went (Q1 §4.2); and while
   * the server's receipt is queued, how the
   * print went (every 1.5 s, the order may be
   * settled already).
   */
  const orderId = order?.id;
  const waiting = order?.status === "awaiting_payment";
  const receiptQueued = pollsForReceipt(order, receipt, timedOut);

  useEffect(() => {
    if (!token || !orderId || (!waiting && !receiptQueued)) return;

    let stop = false;
    let timer = 0;
    const began = Date.now();

    // asks again until this effect stops (paid / printed / the wait is up)
    const ask = () => {
      timer = window.setTimeout(() => {
        kioskOrderStatus(token, orderId)
          .then((next) => {
            if (stop) return;

            setOrder(next);
            ask();
          })
          .catch(() => !stop && ask());
      }, waiting ? kioskPollDelay(Date.now() - began) : RECEIPT_POLL_MS);
    };

    ask();

    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [token, orderId, waiting, receiptQueued]);

  const branding = useMemo(() => {
    const base = brandingOf(setup?.branding);

    return { ...base, digital: { ...base.digital, orderingEnabled: true, introAnimation: false } };
  }, [setup?.branding]);

  const paymentOptions = useMemo(() => (setup ? kioskPaymentOptions(setup.payments, setup.card_available) : { offered: [], cardOff: false }), [setup]);
  const payments = paymentOptions.offered;

  /*
   * The printed ticket: once by itself when a
   * counter order is made and once when a card
   * order is approved (ticketPrintKey), plus
   * "Print again". The ticket renders first,
   * then the print starts. Never when the server
   * prints (receipt mode "server").
   */
  const serverPrints = receipt?.mode === "server";
  const ticket = useMemo(
    () =>
      order && setup && !serverPrints && (order.payment === "counter" || order.status === "confirmed")
        ? kioskTicket(order, ordered, { origin: publicOrigin(), language, currency: setup.currency_code, branchCode: setup.branch_code, receipt: setup.receipt, branchName: setup.branch_name })
        : null,
    [order, setup, language, ordered, serverPrints],
  );
  const printKey = serverPrints ? null : ticketPrintKey(order);

  /*
   * Print, and know when it's over: `afterprint`,
   * or print() coming back after the dialog
   * (Chrome / Edge block while it's open), or a
   * safety net. Until then the screen stays put
   * (no countdown), so the number and the QR
   * don't vanish behind the print dialog.
   */
  const printTicket = useCallback(() => {
    let done = false;
    const began = Date.now();
    const finish = () => {
      if (done) return;

      done = true;
      window.removeEventListener("afterprint", finish);
      window.clearTimeout(safety);
      setPrinting(false);
    };
    const safety = window.setTimeout(finish, PRINT_SAFETY_MS);

    setPrinting(true);
    window.addEventListener("afterprint", finish);

    try {
      window.print();
    } catch {
      finish();
    }

    if (Date.now() - began > 1000) finish();
  }, []);

  useEffect(() => {
    if (!printKey || printed.current.has(printKey)) return;

    // the guest sees the number and the QR first, then the ticket prints
    const timer = window.setTimeout(() => {
      printed.current.add(printKey);
      printTicket();
    }, PRINT_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [printKey, printTicket]);

  /*
   * A kiosk is shared: every new guest starts in
   * the menu's main language (not the device's
   * browser language), and can switch on the
   * start screen.
   */
  const defaulted = useRef(false);

  useEffect(() => {
    if (started) {
      defaulted.current = false;

      return;
    }

    const first = setup?.menu.menu_languages?.[0];

    // once per start screen, so the guest's own choice there sticks
    if (!first || defaulted.current) return;

    defaulted.current = true;
    if (i18n.resolvedLanguage !== first) void i18n.changeLanguage(first);
  }, [setup, started]);

  /*
   * The order is made on the server (one key per
   * try, so a lost connection doesn't make two),
   * then the payment screen takes over until it
   * is paid, cancelled, or the guest is done.
   */
  const place = async (request: OrderRequest) => {
    if (!token) throw new Error(t("guestErrors.general"));

    const key = newKey();
    const body = { order_type: request.orderType, ...(request.name ? { name: request.name.slice(0, 60) } : {}), payment: request.payment, lines: draftLines(request.cart) };
    let placed: KioskOrder;

    try {
      placed = await kioskOrder(token, body, key).catch((error) => {
        if (errorCode(error)) throw error;

        return kioskOrder(token, body, key);
      });
    } catch (error) {
      throw new Error(guestError(t, error), { cause: error });
    }

    setProblem(null);
    setOrdered(request.cart.lines);
    setOrder(placed);

    return new Promise<{ number: string }>((resolve) => {
      settle.current = (number) => resolve({ number });
    });
  };

  const run = async (action: () => Promise<KioskOrder>) => {
    setBusy(true);
    setProblem(null);

    try {
      setOrder(await action());
    } catch (error) {
      setProblem(guestError(t, error));
      if (token && order) await kioskOrderStatus(token, order.id).then(setOrder).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <Pairing
        problem={pairProblem}
        onSave={(value) => {
          keepKioskToken(value);
          setPairProblem(null);
          setFailure(null);
          setToken(value);
        }}
      />
    );
  }

  if (failure) return <Message title={t("guest.cantOpen")} body={failure} action={<button type="button" onClick={() => window.location.reload()} className="mt-2 rounded-full bg-neutral-900 px-6 py-3 font-bold text-white">{t("guest.retry")}</button>} />;

  if (!setup) return <Loading />;

  if (!started) {
    return <KioskWelcome setup={setup} branding={branding} available={payments.length > 0} onStart={() => setStarted(true)} />;
  }

  return (
    <>
      <OrderingMenu
        key={round}
        mode="kiosk"
        branding={branding}
        menu={setup.menu}
        restaurantName={setup.restaurant_name}
        checkout={{ kind: "kiosk", payments, cardOff: paymentOptions.cardOff }}
        onPlaceOrder={place}
      />
      {order && (
        <MenuThemeRoot branding={branding} medium="digital" language={language} dir={dir}>
          <PaymentScreen
            order={order}
            setup={setup}
            busy={busy}
            problem={problem}
            canCount={countdownMayStart(order, receipt, { printing, timedOut })}
            receiptLine={receiptStatus(order, receipt, timedOut)}
            onRetry={(payment) => void run(() => kioskRetry(token, order.id, payment))}
            onCancel={() => void run(() => kioskCancel(token, order.id))}
            onPrint={printTicket}
            onFinish={() => {
              if (kioskSettled(order.status) || order.payment === "counter") reset();
            }}
          />
        </MenuThemeRoot>
      )}
      {ticket && <KioskTicketPrint ticket={ticket} restaurantName={pickText(branding.texts.name, language, [language, "ar", "en"]) || setup.restaurant_name} logoUrl={mediaUrl(branding.logoUrl, MEDIA_BASE)} />}
    </>
  );
}

/*
 * The start screen: logo, the restaurant's name,
 * a welcome line and one big button, in the
 * menu's own colours and fonts. Welcome line =
 * the kiosk's own text, else the menu tagline,
 * else "Order here". Sized by the screen's short
 * side, so it fits portrait and landscape.
 */
function KioskWelcome({ setup, branding, available, onStart }: { setup: KioskSetup; branding: MenuBranding; available: boolean; onStart: () => void }) {
  const { t, language, dir } = useGuestText();
  const logo = mediaUrl(branding.logoUrl, MEDIA_BASE);
  const name = pickText(branding.texts.name, language, [language, "ar", "en"]) || setup.restaurant_name;
  const welcome = setup.kiosk_welcome_text[language] || branding.texts.tagline?.[language]?.trim() || t("kiosk.orderHere");
  const startLabel = setup.kiosk_start_label[language] || t("kiosk.start");

  return (
    <MenuThemeRoot branding={branding} medium="digital" language={language} dir={dir} className="relative isolate min-h-full overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-[20vmin] -start-[15vmin] size-[70vmin] rounded-full bg-(--mr-primary-soft) opacity-80 blur-3xl" />
        <div className="absolute -bottom-[25vmin] -end-[10vmin] size-[80vmin] rounded-full bg-(--mr-primary) opacity-15 blur-3xl" />
      </div>
      {setup.menu.menu_languages.length > 1 && (
        <div className="absolute inset-x-0 top-[3vmin] z-10 flex flex-wrap justify-center gap-[1.5vmin] px-4">
          {setup.menu.menu_languages.map((code) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={code === language}
              onClick={() => void i18n.changeLanguage(code)}
              className={`rounded-full px-[3vmin] py-[1.4vmin] text-[clamp(1rem,2.6vmin,1.5rem)] font-bold ring-1 ring-(--mr-border) ${code === language ? "bg-(--mr-primary) text-(--mr-on-primary)" : "bg-(--mr-surface) text-(--mr-text)"}`}
            >
              {SUPPORTED_LANGUAGES.find((entry) => entry.code === code)?.nativeName ?? code}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        disabled={!available}
        onClick={onStart}
        aria-label={startLabel}
        className="flex min-h-dvh w-full flex-col items-center justify-center gap-[4vmin] px-6 py-[6vmin] text-center landscape:gap-[3vmin]"
      >
        {logo ? (
          <img src={logo} alt="" className="h-[22vmin] max-h-60 w-auto max-w-[70vw] object-contain drop-shadow-sm" />
        ) : (
          <span aria-hidden="true" className="flex size-[22vmin] max-h-60 max-w-60 items-center justify-center rounded-full bg-(--mr-primary) text-[9vmin] font-bold text-(--mr-on-primary) shadow-lg" style={{ fontFamily: "var(--mr-font-heading)" }}>
            {name.trim().charAt(0)}
          </span>
        )}
        <span className="text-[clamp(1.5rem,4.5vmin,3rem)] font-semibold text-(--mr-muted)" style={{ fontFamily: "var(--mr-font-brand, var(--mr-font-heading))" }}>
          <bdi>{name}</bdi>
        </span>
        <h1 className="max-w-[18ch] text-[clamp(2.25rem,8vmin,6rem)] font-bold leading-[1.1] text-balance text-(--mr-text)" style={{ fontFamily: "var(--mr-font-heading)" }}>
          {welcome}
        </h1>
        {available ? (
          <>
            <span className="mt-[2vmin] flex items-center gap-[1.5vmin] rounded-full bg-(--mr-primary) px-[7vmin] py-[2.6vmin] text-[clamp(1.25rem,3.8vmin,2.5rem)] font-bold text-(--mr-on-primary) shadow-xl ring-8 ring-(--mr-primary-soft)">
              <Hand aria-hidden="true" className="size-[1.3em]" />
              {startLabel}
            </span>
            {!setup.card_available && setup.payments.includes("card") && <p className="text-[clamp(1rem,2.4vmin,1.5rem)] text-(--mr-muted)">{t("kiosk.cardOff")}</p>}
          </>
        ) : (
          <p className="mt-[2vmin] rounded-3xl bg-(--mr-surface) px-8 py-5 text-[clamp(1.125rem,3vmin,1.75rem)] font-bold ring-1 ring-(--mr-border)">{t("kiosk.unavailable")}</p>
        )}
      </button>
    </MenuThemeRoot>
  );
}
