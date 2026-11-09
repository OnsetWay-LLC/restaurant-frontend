import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Hand,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  DigitalMenu,
  type OrderRequest,
} from "@onsetway/menu-renderer";

import {
  brandingOf,
  draftLines,
  guestError,
  kioskOrder,
  kioskOrderStatus,
  kioskSetup,
  type KioskSetup,
} from "./guest-api";

import {
  MEDIA_BASE,
  useGuestText,
} from "./guest-text";

import {
  GuestFrame,
  Loading,
  Message,
} from "./guest-ui";

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/*
 * ==========================================
 * KIOSK — /kiosk/:branchCode
 * ==========================================
 *
 * A touch screen in the restaurant: the logo
 * and "start your order", then the menu, then
 * pay (card on the kiosk's reader, or at the
 * counter) and take the order number. Nobody
 * touching it for a while → back to the start.
 */
export function Kiosk() {
  const { branchCode = "" } = useParams();
  const { t, language } = useGuestText();
  const [setup, setSetup] = useState<KioskSetup | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stop = false;

    kioskSetup(branchCode)
      .then((next) => !stop && setSetup(next))
      .catch((error) => !stop && setFailure(guestError(t, error)));

    return () => {
      stop = true;
    };
  }, [branchCode, t]);

  /*
   * Back to the start screen when nobody has
   * touched it for `idle_seconds`.
   */
  useEffect(() => {
    if (!started || !setup) return;

    let last = Date.now();
    const touch = () => {
      last = Date.now();
    };
    const timer = window.setInterval(() => {
      if (Date.now() - last > setup.idle_seconds * 1000) {
        setStarted(false);
        setRound((value) => value + 1);
      }
    }, 2000);

    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", touch);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
    };
  }, [started, setup]);

  const branding = useMemo(() => {
    const base = brandingOf(setup?.branding);

    return { ...base, digital: { ...base.digital, orderingEnabled: true, introAnimation: false } };
  }, [setup?.branding]);

  /*
   * Card: the order waits on the reader; we ask
   * how it went every second, up to two minutes.
   */
  const place = async (order: OrderRequest) => {
    let placed;

    try {
      placed = await kioskOrder(branchCode, { order_type: order.orderType, name: order.name || undefined, payment: order.payment, lines: draftLines(order.cart) });

      for (let tries = 0; placed.status === "awaiting_payment" && tries < 120; tries += 1) {
        await wait(1000);
        placed = await kioskOrderStatus(branchCode, placed.id);
      }
    } catch (error) {
      throw new Error(guestError(t, error), { cause: error });
    }

    if (placed.status !== "confirmed") throw new Error(t(placed.status === "awaiting_payment" ? "kiosk.payTimeout" : "kiosk.payDeclined"));

    return { number: placed.order_no };
  };

  if (failure) return <Message title={t("guest.cantOpen")} body={failure} />;

  if (!setup) return <Loading />;

  if (!started) {
    return (
      <button type="button" className="block h-full w-full" onClick={() => setStarted(true)} aria-label={t("kiosk.start")}>
        <GuestFrame branding={branding} name={setup.restaurant_name} large>
          <h1 className="text-center text-5xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("kiosk.orderHere")}</h1>
          <span className="mt-6 flex items-center gap-3 rounded-full bg-(--mr-primary) px-10 py-5 text-2xl font-bold text-(--mr-on-primary) shadow-lg">
            <Hand aria-hidden="true" className="size-8" />
            {t("kiosk.start")}
          </span>
        </GuestFrame>
      </button>
    );
  }

  return (
    <DigitalMenu
      key={round}
      branding={branding}
      menu={setup.menu}
      language={language}
      restaurantName={setup.restaurant_name}
      mediaBase={MEDIA_BASE}
      checkout={{ kind: "kiosk", payments: setup.payments }}
      onPlaceOrder={place}
      className="h-full"
    />
  );
}
