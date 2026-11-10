import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  BellOff,
  CheckCircle2,
  Loader2,
  MapPin,
  Trash2,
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
  DownloadButtons,
  GeoSignup,
  OfferCard,
} from "./GeoSignup";

import {
  changeConsents,
  confirmOptout,
  consentTexts,
  deviceToken,
  eraseMe,
  geoCode,
  loadMe,
  loadOptout,
  sendPing,
  walletLinks,
} from "./geo-guest-api";

import {
  grantedPurposes,
  nextPingAt,
  OPTOUT_CHANNELS,
  PURPOSE_ORDER,
  textFor,
  type ConsentText,
  type Downloads,
  type GeoPurpose,
  type MySubscription,
  type OptoutChannel,
  type PingReply,
} from "./geo-guest-logic";

function Page({
  children,
}: {
  children: ReactNode;
}) {
  const { dir, language } = useGuestText();

  return (
    <div dir={dir} lang={language} className="flex min-h-full flex-col items-center bg-neutral-50 px-4 py-10 text-neutral-900">
      <main className="w-full max-w-md space-y-5">{children}</main>
    </div>
  );
}

/*
 * ==========================================
 * POSTER / WEBSITE SIGN-UP — /geo/b/:branchCode (N2 §2.7)
 * ==========================================
 */
export function GeoBranch() {
  const { branchCode = "" } = useParams();
  const { t } = useGuestText();
  const [off, setOff] = useState(false);

  if (off) return <Message title={t("geo.unavailableTitle")} body={t("geo.unavailable")} />;

  return (
    <Page>
      <GeoSignup source={{ kind: "branch", code: branchCode }} onUnavailable={() => setOff(true)} />
    </Page>
  );
}

/*
 * "Offers near me" while this page is open: the
 * browser can't watch the location in the
 * background (N2 §3.7), so this only runs here.
 * At most one ping a minute; coordinates go to
 * the server, which keeps only the distance.
 */
function NearbyWatch() {
  const { t } = useGuestText();
  const [on, setOn] = useState(false);
  const [reply, setReply] = useState<PingReply | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const nextAt = useRef(0);

  useEffect(() => {
    if (!on || !("geolocation" in navigator)) return;

    const watch = navigator.geolocation.watchPosition(
      (position) => {
        if (Date.now() < nextAt.current) return;

        nextAt.current = nextPingAt(Date.now(), null);
        sendPing({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy_m: Math.round(position.coords.accuracy) })
          .then((next) => {
            nextAt.current = nextPingAt(Date.now(), next);
            setReply(next);
          })
          .catch((error) => setProblem(t(`geo.errors.${geoCode(error) ?? "general"}`, { defaultValue: t("geo.errors.general") })));
      },
      () => {
        setProblem(t("geo.me.locationDenied"));
        setOn(false);
      },
      { enableHighAccuracy: true, maximumAge: 30_000 },
    );

    return () => navigator.geolocation.clearWatch(watch);
  }, [on, t]);

  return (
    <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-neutral-200">
      <label className="flex items-start justify-between gap-3">
        <span>
          <span className="flex items-center gap-2 font-semibold">
            <MapPin aria-hidden="true" className="size-5" />
            {t("geo.me.nearby")}
          </span>
          <span className="block text-sm text-neutral-600">{t("geo.me.nearbyHint")}</span>
        </span>
        <input
          type="checkbox"
          className="mt-1 size-5 shrink-0 accent-neutral-900"
          checked={on}
          onChange={(event) => {
            const supported = "geolocation" in navigator;

            setProblem(event.target.checked && !supported ? t("geo.me.noLocation") : null);
            setOn(event.target.checked && supported);
          }}
        />
      </label>
      {problem && <p className="text-sm text-red-700">{problem}</p>}
      {on && reply?.offer && <OfferCard title={reply.offer.title} body={reply.offer.body} coupon={reply.offer.coupon_code} />}
      {on && reply && !reply.offer && <p className="text-sm text-neutral-500">{t("geo.me.nothingNear")}</p>}
    </section>
  );
}

/*
 * ==========================================
 * MY SUBSCRIPTION — /geo/me (N2 §3.6)
 * ==========================================
 *
 * The phone that signed up: change each consent,
 * get the wallet pass again, or erase it all.
 */
export function GeoMe() {
  const { t, language } = useGuestText();
  const [me, setMe] = useState<MySubscription | null>(null);
  const [texts, setTexts] = useState<ConsentText[]>([]);
  const [downloads, setDownloads] = useState<Downloads | null>(null);
  const [failure, setFailure] = useState<"none" | "general" | null>(deviceToken() ? null : "none");
  const [busy, setBusy] = useState<GeoPurpose | "erase" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [erased, setErased] = useState(false);
  const [confirmErase, setConfirmErase] = useState(false);

  useEffect(() => {
    if (!deviceToken()) return;

    let stop = false;

    Promise.all([loadMe(), consentTexts().catch(() => [])])
      .then(([mine, list]) => {
        if (stop) return;

        setMe(mine);
        setTexts(list);

        if (grantedPurposes(mine).includes("wallet_pass")) walletLinks().then((links) => !stop && setDownloads(links)).catch(() => undefined);
      })
      .catch((error) => !stop && setFailure(geoCode(error) === "GEO_TOKEN_INVALID" ? "none" : "general"));

    return () => {
      stop = true;
    };
  }, []);

  if (erased) return <Message title={t("geo.me.erasedTitle")} body={t("geo.me.erased")} />;
  if (failure) return <Message title={t(failure === "none" ? "geo.me.noneTitle" : "geo.unavailableTitle")} body={t(failure === "none" ? "geo.me.none" : "geo.errors.general")} />;
  if (!me) return <Loading />;

  const granted = grantedPurposes(me);
  const purposes = PURPOSE_ORDER.filter((purpose) => purpose !== "data_processing" && (texts.some((row) => row.purpose === purpose) || granted.includes(purpose)));

  const change = async (purpose: GeoPurpose, grant: boolean) => {
    setBusy(purpose);
    setNotice(null);

    try {
      const text = texts.find((row) => row.purpose === purpose);

      setMe(await changeConsents(grant ? { grant: text ? [{ purpose, version: text.version }] : [] } : { withdraw: [purpose] }));
    } catch (error) {
      setNotice(t(`geo.errors.${geoCode(error) ?? "general"}`, { defaultValue: t("geo.errors.general") }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Page>
      <section className="space-y-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-neutral-200">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">{t("geo.me.title")}</h1>
          {me.phoneMasked && (
            <p className="text-sm text-neutral-600">
              {t("geo.me.phone")} <bdi dir="ltr">{me.phoneMasked}</bdi> {me.phoneVerified && <span className="text-emerald-700">· {t("geo.verified")}</span>}
            </p>
          )}
        </div>
        <ul className="space-y-2">
          {purposes.map((purpose) => {
            const on = granted.includes(purpose);
            const text = texts.find((row) => row.purpose === purpose);

            return (
              <li key={purpose} className="flex items-start justify-between gap-3 rounded-2xl border border-neutral-200 p-3">
                <span className="min-w-0">
                  <span className="block font-semibold">{t(`geo.purposes.${purpose}`)}</span>
                  {!on && text && <span className="block whitespace-pre-line text-sm text-neutral-600">{textFor(text, language)}</span>}
                </span>
                <button
                  type="button"
                  disabled={busy !== null || (!on && !text)}
                  onClick={() => void change(purpose, !on)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-50 ${on ? "border border-neutral-300" : "bg-neutral-900 text-white"}`}
                >
                  {busy === purpose ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : t(on ? "geo.me.stop" : "geo.me.allow")}
                </button>
              </li>
            );
          })}
        </ul>
        {notice && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-center text-sm text-red-700">{notice}</p>}
      </section>

      {downloads && (
        <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-neutral-200">
          <h2 className="font-semibold">{t("geo.me.wallet")}</h2>
          <DownloadButtons downloads={downloads} />
        </section>
      )}

      {granted.includes("location_offers") && <NearbyWatch />}

      <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-neutral-200">
        <h2 className="font-semibold">{t("geo.me.eraseTitle")}</h2>
        <p className="text-sm text-neutral-600">{t("geo.me.eraseHint")}</p>
        {confirmErase ? (
          <div className="flex gap-2">
            <button type="button" className="flex-1 rounded-2xl border border-neutral-300 px-4 py-3 font-semibold" onClick={() => setConfirmErase(false)}>
              {t("geo.me.keep")}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-red-700 px-4 py-3 font-semibold text-white disabled:opacity-60"
              onClick={() => {
                setBusy("erase");
                eraseMe()
                  .then(() => setErased(true))
                  .catch((error) => setNotice(t(`geo.errors.${geoCode(error) ?? "general"}`, { defaultValue: t("geo.errors.general") })))
                  .finally(() => setBusy(null));
              }}
            >
              {busy === "erase" && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              {t("geo.me.eraseConfirm")}
            </button>
          </div>
        ) : (
          <button type="button" className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-200 px-4 py-3 font-semibold text-red-700" onClick={() => setConfirmErase(true)}>
            <Trash2 aria-hidden="true" className="size-4" />
            {t("geo.me.erase")}
          </button>
        )}
      </section>
    </Page>
  );
}

/*
 * ==========================================
 * STOP MESSAGES — /geo/optout/:ticket (N2 §3.8, §4)
 * ==========================================
 *
 * The link at the end of every geo message.
 * Default: stop everything (messages, location,
 * wallet).
 */
export function GeoOptout() {
  const { ticket = "" } = useParams();
  const { t } = useGuestText();
  const [me, setMe] = useState<MySubscription | null>(null);
  const [failure, setFailure] = useState(false);
  const [picked, setPicked] = useState<OptoutChannel[]>([]);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let stop = false;

    loadOptout(ticket)
      .then((next) => !stop && setMe(next))
      .catch(() => !stop && setFailure(true));

    return () => {
      stop = true;
    };
  }, [ticket]);

  if (failure) return <Message title={t("unsubscribe.cantOpen")} body={t("unsubscribe.notFound")} />;
  if (!me) return <Loading />;

  if (done) {
    return (
      <Page>
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <CheckCircle2 aria-hidden="true" className="size-12 text-emerald-600" />
          <h1 className="text-2xl font-bold">{t("geo.optout.done")}</h1>
          <p className="max-w-sm text-neutral-600">{t("geo.optout.doneHint")}</p>
        </div>
      </Page>
    );
  }

  const granted = grantedPurposes(me);
  const channels = OPTOUT_CHANNELS.filter((channel) => granted.includes(`marketing_${channel}` as GeoPurpose));

  const send = async (only?: OptoutChannel[]) => {
    setSending(true);
    setSendFailed(false);

    try {
      await confirmOptout(ticket, only);
      setDone(true);
    } catch {
      setSendFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <Page>
      <section className="space-y-5 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-neutral-200">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-700">
            <BellOff aria-hidden="true" className="size-7" />
          </span>
          <h1 className="text-2xl font-bold">{t("geo.optout.title")}</h1>
          <p className="text-neutral-600">{t("geo.optout.hint")}</p>
        </div>

        {channels.length > 1 && (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold text-neutral-700">{t("unsubscribe.pick")}</legend>
            {channels.map((channel) => (
              <label key={channel} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-neutral-200 p-3 has-[:checked]:border-neutral-900">
                <input type="checkbox" className="size-5 accent-neutral-900" checked={picked.includes(channel)} onChange={() => setPicked((current) => (current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel]))} />
                <span className="text-base">{t(`unsubscribe.channels.${channel}`)}</span>
              </label>
            ))}
          </fieldset>
        )}

        {sendFailed && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-center text-sm text-red-700">{t("unsubscribe.general")}</p>}

        <div className="space-y-2">
          {channels.length > 1 && (
            <button type="button" disabled={sending || picked.length === 0} onClick={() => void send(picked)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-neutral-300 px-4 py-3 text-base font-semibold disabled:opacity-50">
              {t("unsubscribe.selected")}
            </button>
          )}
          <button type="button" disabled={sending} onClick={() => void send()} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neutral-900 px-4 py-3 text-base font-semibold text-white disabled:opacity-60">
            {sending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
            {t("geo.optout.all")}
          </button>
        </div>
        <p className="text-center text-xs text-neutral-500">{t("geo.optout.allHint")}</p>
      </section>
    </Page>
  );
}
