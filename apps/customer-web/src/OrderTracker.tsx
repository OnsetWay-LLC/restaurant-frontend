import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  BellRing,
  ChefHat,
  CircleCheck,
  CircleX,
  Clock,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  guestError,
  trackOrder,
  type Tracker,
} from "./guest-api";

import {
  useGuestText,
} from "./guest-text";

import {
  Loading,
  Message,
} from "./guest-ui";

const ICONS = {
  confirmed: Clock,
  in_kitchen: ChefHat,
  ready: BellRing,
  completed: CircleCheck,
  cancelled: CircleX,
} as const;

/*
 * ==========================================
 * ORDER STATUS — /o/:token (QR v1.0 §1.4)
 * ==========================================
 *
 * The QR on a kiosk or takeaway receipt: the
 * order number and where it is, refreshed as the
 * server asks. The phone buzzes once when it is
 * ready.
 */
export function OrderTracker() {
  const { token = "" } = useParams();
  const { t, dir, language } = useGuestText();
  const [data, setData] = useState<Tracker | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const buzzed = useRef(false);

  useEffect(() => {
    let stop = false;
    let timer = 0;

    const load = () => {
      trackOrder(token)
        .then((next) => {
          if (stop) return;

          setData(next);
          setFailure(null);

          if (next.vibrate && !buzzed.current) {
            buzzed.current = true;
            navigator.vibrate?.([300, 150, 300]);
          }

          if (next.status !== "completed" && next.status !== "cancelled") timer = window.setTimeout(load, Math.max(3, next.poll_after_seconds || 5) * 1000);
        })
        .catch((error) => {
          if (stop) return;

          setFailure(guestError(t, error));
          timer = window.setTimeout(load, 15_000);
        });
    };

    load();

    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [token, t]);

  if (!data && failure) return <Message title={t("guest.cantOpen")} body={failure} />;

  if (!data) return <Loading />;

  const Icon = ICONS[data.status] ?? Clock;

  return (
    <div dir={dir} lang={language} className="flex min-h-full flex-col items-center justify-center gap-5 bg-white px-8 text-center text-neutral-900">
      <Icon aria-hidden="true" className={`size-20 ${data.status === "ready" ? "animate-bounce text-emerald-600" : "text-neutral-500"}`} />
      <p className="text-lg text-neutral-600">{t("tracker.yourOrder")}</p>
      <p className="text-6xl font-bold tabular-nums">{data.order_no}</p>
      <p aria-live="polite" className={`rounded-full px-6 py-2 text-xl font-bold ${data.status === "ready" ? "bg-emerald-100 text-emerald-900" : "bg-neutral-100"}`}>
        {t(`tracker.status.${data.status}`)}
      </p>
      {failure && <p className="text-sm text-neutral-500">{failure}</p>}
    </div>
  );
}
