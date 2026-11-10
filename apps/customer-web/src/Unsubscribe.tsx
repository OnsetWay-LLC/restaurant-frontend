import {
  useEffect,
  useState,
} from "react";

import {
  BellOff,
  CheckCircle2,
  Loader2,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  useGuestText,
} from "./guest-text";

import {
  Loading,
  Message,
} from "./guest-ui";

import {
  confirmUnsubscribe,
  loadUnsubscribe,
  unsubscribeProblem,
  type UnsubChannel,
  type UnsubscribeInfo,
} from "./unsubscribe-api";

/*
 * ==========================================
 * UNSUBSCRIBE — /unsubscribe/:token (MKT §10)
 * ==========================================
 *
 * The customer stops marketing messages: from
 * the channels they pick, or from all of them.
 * Service messages (orders, receipts) still
 * arrive.
 */
export function Unsubscribe() {
  const { token = "" } = useParams();
  const { t, dir, language } = useGuestText();
  const [info, setInfo] = useState<UnsubscribeInfo | null>(null);
  const [picked, setPicked] = useState<UnsubChannel[]>([]);
  const [failure, setFailure] = useState<"expired" | "notFound" | "general" | null>(null);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const [done, setDone] = useState<"all" | "some" | null>(null);

  useEffect(() => {
    let stop = false;

    loadUnsubscribe(token)
      .then((next) => {
        if (stop) return;

        setInfo(next);
        setPicked(next.channels);
      })
      .catch((error) => !stop && setFailure(unsubscribeProblem(error)));

    return () => {
      stop = true;
    };
  }, [token]);

  const send = async (channels?: UnsubChannel[]) => {
    setSending(true);
    setSendFailed(false);

    try {
      await confirmUnsubscribe(token, channels);
      setDone(channels && info && channels.length < info.channels.length ? "some" : "all");
    } catch (error) {
      const problem = unsubscribeProblem(error);

      if (problem === "general") setSendFailed(true);
      else setFailure(problem);
    } finally {
      setSending(false);
    }
  };

  if (failure) return <Message title={t(failure === "expired" ? "unsubscribe.expiredTitle" : "unsubscribe.cantOpen")} body={t(`unsubscribe.${failure}`)} />;

  if (!info) return <Loading />;

  if (done) {
    return (
      <div dir={dir} lang={language} className="flex min-h-full flex-col items-center justify-center gap-3 bg-white px-8 text-center text-neutral-900">
        <CheckCircle2 aria-hidden="true" className="size-12 text-emerald-600" />
        <h1 className="text-2xl font-bold">{t(done === "all" ? "unsubscribe.doneAll" : "unsubscribe.doneSome")}</h1>
        <p className="max-w-sm text-neutral-600">{t("unsubscribe.doneHint")}</p>
      </div>
    );
  }

  const several = info.channels.length > 1;

  return (
    <div dir={dir} lang={language} className="flex min-h-full flex-col items-center justify-center bg-neutral-50 px-4 py-10 text-neutral-900">
      <main className="w-full max-w-md space-y-5 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-neutral-200">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-700">
            <BellOff aria-hidden="true" className="size-7" />
          </span>
          <h1 className="text-2xl font-bold">{t("unsubscribe.title")}</h1>
          <p className="text-neutral-600">{info.restaurantName ? t("unsubscribe.fromRestaurant", { name: info.restaurantName }) : t("unsubscribe.hint")}</p>
        </div>

        {several && (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold text-neutral-700">{t("unsubscribe.pick")}</legend>
            {info.channels.map((channel) => (
              <label key={channel} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-neutral-200 p-3 has-[:checked]:border-neutral-900">
                <input
                  type="checkbox"
                  className="size-5 accent-neutral-900"
                  checked={picked.includes(channel)}
                  onChange={() => setPicked((current) => (current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel]))}
                />
                <span className="text-base">{t(`unsubscribe.channels.${channel}`)}</span>
              </label>
            ))}
          </fieldset>
        )}

        {sendFailed && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-center text-sm text-red-700">{t("unsubscribe.general")}</p>}

        <div className="space-y-2">
          {several && (
            <button
              type="button"
              disabled={sending || picked.length === 0}
              onClick={() => void send(picked)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-neutral-300 px-4 py-3 text-base font-semibold disabled:opacity-50"
            >
              {t("unsubscribe.selected")}
            </button>
          )}
          <button
            type="button"
            disabled={sending}
            onClick={() => void send()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neutral-900 px-4 py-3 text-base font-semibold text-white disabled:opacity-60"
          >
            {sending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
            {t("unsubscribe.all")}
          </button>
        </div>

        <p className="text-center text-xs text-neutral-500">{t("unsubscribe.serviceNote")}</p>
      </main>
    </div>
  );
}
