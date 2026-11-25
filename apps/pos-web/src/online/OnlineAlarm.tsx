import {
  useEffect,
  useState,
} from "react";

import {
  createPortal,
} from "react-dom";

import {
  Globe,
  Volume2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  chimeReady,
  startSiren,
  stopSiren,
  unlockChime,
} from "../qr/chime";

import {
  formatMoney,
} from "../pos/money";

import {
  useOnlineOrders,
} from "./online-api";

import {
  isNewOnline,
  sortOnline,
} from "./online-logic";

/*
 * ==========================================
 * THE ONLINE ORDER ALARM — on every POS screen
 * ==========================================
 *
 * While an online order waits for a cashier,
 * the POS shakes, the edges flash and the bell
 * rings, whatever screen is open; it stops once
 * every new order was accepted and sent to the
 * kitchen (on the online orders screen).
 */
export function OnlineAlarm({ branchId, onOpen, here }: { branchId: string; onOpen: () => void; here: boolean }) {
  const { t } = useTranslation("pos/pos");
  const orders = useOnlineOrders(branchId);
  const waiting = sortOnline((orders.data ?? []).filter(isNewOnline));
  const first = waiting[0];
  const active = Boolean(first);
  const [audible, setAudible] = useState(chimeReady);

  useEffect(() => {
    if (!active) return;

    document.documentElement.classList.add("pos-online-alarm");
    startSiren("online");

    return () => {
      document.documentElement.classList.remove("pos-online-alarm");
      stopSiren("online");
    };
  }, [active]);

  if (!first) return null;

  const language = i18n.resolvedLanguage ?? "ar";
  const title = t("online.alarm.title", { no: first.orderNo });
  const detail = [t(`online.type.${first.orderType}`), formatMoney(first.total, first.currency, language), first.guestName].filter(Boolean).join(" · ");

  return createPortal(
    <>
      <div aria-hidden="true" className="pos-call-flash pointer-events-none fixed inset-0 z-[90]" />
      <div role="alertdialog" aria-live="assertive" aria-label={title} className="fixed inset-x-0 top-0 z-[100] flex flex-wrap items-center justify-center gap-3 bg-brand-primary px-4 py-3 text-white shadow-2xl">
        <Globe aria-hidden="true" className="size-8 shrink-0 animate-bounce" />
        <div className="min-w-0 text-center sm:text-start">
          <p className="text-xl font-extrabold">{title}</p>
          <p className="font-semibold">
            {detail}
            {waiting.length > 1 ? ` · ${t("online.alarm.more", { count: waiting.length })}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!here && (
            <button type="button" onClick={onOpen} className="flex h-12 items-center gap-2 rounded-full bg-white px-5 text-lg font-bold text-brand-primary shadow">
              {t("online.alarm.open")}
            </button>
          )}
          {!audible && (
            <button
              type="button"
              onClick={() => {
                unlockChime();
                window.setTimeout(() => setAudible(chimeReady()), 300);
              }}
              className="flex h-12 items-center gap-2 rounded-full px-4 font-bold text-white ring-2 ring-white/80"
            >
              <Volume2 aria-hidden="true" className="size-5" />
              {t("online.alarm.sound")}
            </button>
          )}
        </div>
      </div>
    </>,
    document.body,
  );
}
