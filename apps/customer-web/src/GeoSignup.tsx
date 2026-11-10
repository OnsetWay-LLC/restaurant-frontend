import {
  useEffect,
  useState,
} from "react";

import {
  CheckCircle2,
  Contact,
  Gift,
  Loader2,
  ShieldCheck,
  Wallet,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  MEDIA_BASE,
  useGuestText,
} from "./guest-text";

import {
  geoCode,
  geoData,
  googleSaveUrl,
  loadGeo,
  requestCode,
  subscribe,
  verifyCode,
  walletLinks,
  type GeoSource,
} from "./geo-guest-api";

import {
  absoluteUrl,
  applyChangedText,
  cleanPhone,
  isCode,
  isPhone,
  needsDataConsent,
  needsEmail,
  needsPhone,
  otpChannel,
  PHONE_PURPOSES,
  signupProblem,
  subscribeBody,
  textFor,
  type ConsentText,
  type Downloads,
  type GeoInfo,
  type GeoPurpose,
  type SignupValues,
} from "./geo-guest-logic";

const box = "w-full rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-base text-neutral-900 outline-none focus:border-neutral-900";
const primary = "flex w-full items-center justify-center gap-2 rounded-2xl bg-neutral-900 px-4 py-3 text-base font-semibold text-white disabled:opacity-60";
const soft = "flex w-full items-center justify-center gap-2 rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-base font-semibold text-neutral-900 disabled:opacity-50";

/*
 * The offer, as the guest sees it.
 */
export function OfferCard({
  title,
  body,
  coupon,
}: {
  title: string;
  body: string;
  coupon: string | null;
}) {
  const { t } = useGuestText();

  return (
    <div className="space-y-1 rounded-2xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-200">
      <p className="flex items-center gap-2 text-lg font-bold">
        <Gift aria-hidden="true" className="size-5" />
        {title}
      </p>
      {body && <p className="text-sm">{body}</p>}
      {coupon && (
        <p className="pt-1 text-sm">
          {t("geo.coupon")} <bdi dir="ltr" className="rounded-lg bg-white px-2 py-0.5 font-mono font-bold">{coupon}</bdi>
        </p>
      )}
    </div>
  );
}

/*
 * Save the contact card / add to Apple or Google
 * Wallet. Each button shows only with its link.
 */
export function DownloadButtons({
  downloads,
}: {
  downloads: Downloads;
}) {
  const { t } = useGuestText();
  const [busy, setBusy] = useState(false);
  const vcard = absoluteUrl(downloads.vcard_url, MEDIA_BASE);
  const apple = absoluteUrl(downloads.apple_pass_url, MEDIA_BASE);
  const mock = downloads.apple_mode === "mock" || downloads.google_mode === "mock";

  return (
    <div className="space-y-2">
      {vcard && (
        <a href={vcard} className={soft}>
          <Contact aria-hidden="true" className="size-5" />
          {t("geo.saveContact")}
        </a>
      )}
      {apple && (
        <a href={apple} className={primary}>
          <Wallet aria-hidden="true" className="size-5" />
          {t("geo.addApple")}
        </a>
      )}
      {downloads.google_wallet_url && (
        <button
          type="button"
          disabled={busy}
          className={primary}
          onClick={() => {
            setBusy(true);
            googleSaveUrl(downloads.google_wallet_url ?? "")
              .then((url) => {
                if (url) window.location.href = url;
              })
              .catch(() => undefined)
              .finally(() => setBusy(false));
          }}
        >
          {busy ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : <Wallet aria-hidden="true" className="size-5" />}
          {t("geo.addGoogle")}
        </button>
      )}
      {mock && <p className="text-center text-xs text-neutral-500">{t("geo.mockPass")}</p>}
    </div>
  );
}

function ConsentBox({
  row,
  checked,
  disabled,
  required,
  onChange,
}: {
  row: ConsentText;
  checked: boolean;
  disabled?: boolean;
  required?: boolean;
  onChange: (next: boolean) => void;
}) {
  const { t, language } = useGuestText();

  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 ${checked ? "border-neutral-900" : "border-neutral-200"} ${disabled ? "opacity-50" : ""}`}>
      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-neutral-900" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span className="min-w-0">
        <span className="block font-semibold">
          {t(`geo.purposes.${row.purpose}`)}
          {required && <span className="ms-1 text-xs font-normal text-neutral-500">{t("geo.neededForNumber")}</span>}
        </span>
        <span className="block whitespace-pre-line text-sm text-neutral-600">{textFor(row, language)}</span>
      </span>
    </label>
  );
}

/*
 * ==========================================
 * "GET OUR OFFERS" — N2 §2 (after the QR, or a
 * poster without a table)
 * ==========================================
 *
 * Every purpose is its own box, never ticked in
 * advance, with the exact text and its version.
 * SMS / WhatsApp need the number proven by a
 * code first.
 */
export function GeoSignup({
  source,
  onUnavailable,
}: {
  source: GeoSource;
  onUnavailable?: () => void;
}) {
  const { t, language, dir } = useGuestText();
  const [info, setInfo] = useState<GeoInfo | null>(null);
  const [texts, setTexts] = useState<ConsentText[]>([]);
  const [values, setValues] = useState<SignupValues>({ picked: [], name: "", phone: "", email: "" });
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [proof, setProof] = useState<{ phone: string; proof: string } | null>(null);
  const [busy, setBusy] = useState<"code" | "verify" | "send" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [done, setDone] = useState<Downloads | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const sourceKey = source.kind === "qr" ? `qr:${source.session}` : `b:${source.code}`;

  useEffect(() => {
    let stop = false;

    loadGeo(source, language)
      .then(async (next) => {
        if (stop) return;
        if (!next.enabled) {
          onUnavailable?.();

          return;
        }

        setInfo(next);
        setTexts(next.texts);

        if (next.subscribed) {
          const links = await walletLinks(next.offer?.id).catch(() => null);

          if (!stop) setDone(links ?? { vcard_url: next.vcardUrl, apple_pass_url: null, google_wallet_url: null, apple_mode: null, google_mode: null });
        }
      })
      .catch(() => !stop && onUnavailable?.());

    return () => {
      stop = true;
    };
    // The source string is the identity; the callback may change every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey, language]);

  useEffect(() => {
    if (!codeSent || now >= resendAt) return;

    const timer = window.setTimeout(() => setNow(Date.now()), 1000);

    return () => window.clearTimeout(timer);
  }, [codeSent, now, resendAt]);

  if (!info) return null;

  const errorText = (error: unknown) => {
    const failure = geoCode(error);

    return failure ? t(`geo.errors.${failure}`, { defaultValue: t("geo.errors.general") }) : t("geo.errors.general");
  };

  if (done) {
    return (
      <section dir={dir} lang={language} className="w-full space-y-4 rounded-3xl bg-white p-5 text-neutral-900 shadow-sm ring-1 ring-neutral-200">
        <div className="flex flex-col items-center gap-2 text-center">
          <CheckCircle2 aria-hidden="true" className="size-10 text-emerald-600" />
          <h2 className="text-xl font-bold">{t("geo.doneTitle")}</h2>
          <p className="text-sm text-neutral-600">{t("geo.doneHint")}</p>
        </div>
        {info.offer && <OfferCard title={info.offer.title} body={info.offer.body} coupon={info.offer.coupon_code} />}
        <DownloadButtons downloads={done} />
        <Link to="/geo/me" className="block text-center text-sm font-semibold text-neutral-700 underline underline-offset-4">
          {t("geo.manage")}
        </Link>
      </section>
    );
  }

  const verificationRequired = info.phoneVerificationRequired;
  const phonesDisabled = verificationRequired && !info.otpDeliverable;
  const validProof = proof && proof.phone === cleanPhone(values.phone) ? proof.proof : null;
  const problem = signupProblem(values, texts, validProof, verificationRequired);
  const showPhone = needsPhone(values.picked);
  const dataNeeded = needsDataConsent(values);

  const toggle = (purpose: GeoPurpose, next: boolean) => setValues((current) => ({ ...current, picked: next ? [...current.picked, purpose] : current.picked.filter((item) => item !== purpose) }));

  const sendCode = async () => {
    setNotice(null);

    if (!isPhone(values.phone)) {
      setTried(true);

      return;
    }

    setBusy("code");

    try {
      const reply = await requestCode(cleanPhone(values.phone), otpChannel(values.picked), language);

      setCodeSent(true);
      setResendAt(Date.now() + reply.resendAfter * 1000);
      setNow(Date.now());
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const verify = async () => {
    setNotice(null);
    setBusy("verify");

    try {
      const phone = cleanPhone(values.phone);

      setProof({ phone, proof: await verifyCode(phone, cleanPhone(code)) });
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    setTried(true);
    setNotice(null);

    if (problem) return;

    setBusy("send");

    try {
      setDone(await subscribe(source, subscribeBody(values, texts, validProof, language, source.kind === "branch" ? source.code : undefined)));
    } catch (error) {
      if (geoCode(error) === "GEO_CONSENT_TEXT_CHANGED") {
        const changed = applyChangedText(texts, values.picked, geoData(error));

        if (changed) {
          setTexts(changed.texts);
          setValues((current) => ({ ...current, picked: changed.picked }));
        }
      }

      setNotice(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const waitSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));

  return (
    <section dir={dir} lang={language} className="w-full space-y-4 rounded-3xl bg-white p-5 text-neutral-900 shadow-sm ring-1 ring-neutral-200">
      <div className="space-y-1 text-center">
        <h2 className="text-xl font-bold">{t("geo.title")}</h2>
        <p className="text-sm text-neutral-600">{info.branchName ? t("geo.hintBranch", { name: info.branchName }) : t("geo.hint")}</p>
      </div>

      {info.offer && <OfferCard title={info.offer.title} body={info.offer.body} coupon={info.offer.coupon_code} />}

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold text-neutral-700">{t("geo.pick")}</legend>
        {texts.map((row) => (
          <ConsentBox
            key={row.purpose}
            row={row}
            checked={values.picked.includes(row.purpose)}
            disabled={phonesDisabled && PHONE_PURPOSES.includes(row.purpose)}
            required={row.purpose === "data_processing" && dataNeeded}
            onChange={(next) => toggle(row.purpose, next)}
          />
        ))}
        {phonesDisabled && <p className="text-xs text-neutral-500">{t("geo.codesUnavailable")}</p>}
      </fieldset>

      <label className="block space-y-1">
        <span className="text-sm font-semibold text-neutral-700">{t("geo.name")}</span>
        <input className={box} autoComplete="name" maxLength={100} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />
      </label>

      {showPhone && (
        <div className="space-y-2">
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-neutral-700">{t("geo.phone")}</span>
            <input
              className={box}
              type="tel"
              dir="ltr"
              inputMode="tel"
              autoComplete="tel"
              value={values.phone}
              aria-invalid={tried && problem === "phone"}
              onChange={(event) => {
                setValues({ ...values, phone: event.target.value });
                setCodeSent(false);
                setCode("");
              }}
            />
            {tried && problem === "phone" && <span className="block text-sm text-red-700">{t("geo.problems.phone")}</span>}
          </label>

          {verificationRequired && !validProof && (
            <>
              <button type="button" className={soft} disabled={busy !== null || (codeSent && waitSeconds > 0)} onClick={() => void sendCode()}>
                {busy === "code" && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
                {codeSent ? (waitSeconds > 0 ? t("geo.resendIn", { count: waitSeconds }) : t("geo.resend")) : t(otpChannel(values.picked) === "whatsapp" ? "geo.sendCodeWhatsapp" : "geo.sendCode")}
              </button>
              {codeSent && (
                <div className="flex gap-2">
                  <input className={box} dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder={t("geo.codePlaceholder")} aria-label={t("geo.code")} value={code} onChange={(event) => setCode(event.target.value)} />
                  <button type="button" className="shrink-0 rounded-2xl bg-neutral-900 px-5 font-semibold text-white disabled:opacity-50" disabled={!isCode(code) || busy !== null} onClick={() => void verify()}>
                    {busy === "verify" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : t("geo.verify")}
                  </button>
                </div>
              )}
              {tried && problem === "verify" && <p className="text-sm text-red-700">{t("geo.problems.verify")}</p>}
            </>
          )}
          {validProof && (
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <ShieldCheck aria-hidden="true" className="size-4" />
              {t("geo.verified")}
            </p>
          )}
        </div>
      )}

      {needsEmail(values.picked) && (
        <label className="block space-y-1">
          <span className="text-sm font-semibold text-neutral-700">{t("geo.email")}</span>
          <input className={box} type="email" dir="ltr" autoComplete="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />
          {tried && problem === "email" && <span className="block text-sm text-red-700">{t("geo.problems.email")}</span>}
        </label>
      )}

      {tried && (problem === "nothing" || problem === "data") && <p className="text-sm text-red-700">{t(`geo.problems.${problem}`)}</p>}
      {notice && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-center text-sm text-red-700">{notice}</p>}

      <button type="button" className={primary} disabled={busy !== null} onClick={() => void send()}>
        {busy === "send" && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
        {t("geo.subscribe")}
      </button>

      {info.vcardUrl && (
        <a href={absoluteUrl(info.vcardUrl, MEDIA_BASE) ?? undefined} className="flex items-center justify-center gap-2 text-sm font-semibold text-neutral-700 underline underline-offset-4">
          <Contact aria-hidden="true" className="size-4" />
          {t("geo.saveContactOnly")}
        </a>
      )}
      <p className="text-center text-xs text-neutral-500">{t("geo.privacy")}</p>
    </section>
  );
}

/*
 * On the table screen (after the QR): a button
 * that opens the sign-up in place. Nothing shows
 * when the branch hasn't switched geo offers on.
 */
export function TableGeoOffers({
  session,
}: {
  session: string;
}) {
  const { t, language } = useGuestText();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"checking" | "on" | "off">("checking");

  // Show the button only when the branch has geo offers on.
  useEffect(() => {
    if (!session) return;

    let stop = false;

    loadGeo({ kind: "qr", session }, language)
      .then((info) => !stop && setState(info.enabled ? "on" : "off"))
      .catch(() => !stop && setState("off"));

    return () => {
      stop = true;
    };
  }, [session, language]);

  if (!session || state !== "on") return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-4 rounded-3xl bg-(--mr-surface) p-5 text-start shadow-md ring-1 ring-(--mr-border) transition active:scale-[0.98]"
      >
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-(--mr-primary-soft) text-(--mr-primary-text)">
          <Gift aria-hidden="true" className="size-7" />
        </span>
        <span className="min-w-0">
          <span className="block text-xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("geo.tableButton")}</span>
          <span className="block text-sm opacity-80">{t("geo.tableButtonHint")}</span>
        </span>
      </button>
    );
  }

  return <GeoSignup source={{ kind: "qr", session }} onUnavailable={() => setState("off")} />;
}
