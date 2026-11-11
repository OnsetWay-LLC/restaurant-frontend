import {
  useEffect,
  useState,
} from "react";

import {
  Loader2,
  Smartphone,
} from "lucide-react";

import {
  errorCode,
  directSession,
} from "../guest-api";

import {
  PHONE_RE,
} from "./store-logic";

import {
  useStoreText,
} from "./store-text";

import {
  fieldClass,
  Notice,
  primaryClass,
} from "./store-ui";

/*
 * ==========================================
 * SIGN IN WITH THE PHONE (C1 §2)
 * ==========================================
 *
 * Number → a 6-digit code by SMS → in. A number
 * we don't know yet answers DRC_REGISTRATION_
 * REQUIRED: we ask the name and the consent and
 * send the same code again. The guest's open
 * cart comes along (merge_guest_token).
 */
type Step = "phone" | "code" | "register";

export function SignIn({ onDone, compact = false }: { onDone?: () => void; compact?: boolean }) {
  const { t, language, problem } = useStoreText();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (resendAt <= now) return;

    const timer = window.setTimeout(() => setNow(Date.now()), 1000);

    return () => window.clearTimeout(timer);
  }, [resendAt, now]);

  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  const send = async () => {
    if (!PHONE_RE.test(phone.trim())) {
      setNotice(t("signIn.badPhone"));

      return;
    }

    setBusy(true);
    setNotice(null);

    try {
      const sent = await directSession.requestOtp(phone.trim(), language === "ar" ? "ar" : "en");

      setStep("code");
      setCode("");
      setResendAt(Date.now() + sent.resendAfterSeconds * 1000);
      setNow(Date.now());
    } catch (error) {
      setNotice(problem(error));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setNotice(null);

    try {
      await directSession.verifyOtp({
        phone: phone.trim(),
        code,
        ...(step === "register" ? { name: name.trim(), consentGiven: consent } : {}),
      });
      onDone?.();
    } catch (error) {
      if (errorCode(error) === "DRC_REGISTRATION_REQUIRED") setStep("register");
      else setNotice(problem(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {!compact && (
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-(--mr-primary-soft) text-(--mr-primary-text)">
            <Smartphone aria-hidden="true" className="size-7" />
          </span>
          <h2 className="text-xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("signIn.title")}</h2>
          <p className="text-sm text-(--mr-muted)">{t("signIn.hint")}</p>
        </div>
      )}

      {step === "phone" ? (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void send(); }}>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{t("signIn.phone")}</span>
            <input value={phone} onChange={(event) => setPhone(event.target.value)} dir="ltr" inputMode="tel" autoComplete="tel" maxLength={20} className={fieldClass} />
          </label>
          {notice && <Notice tone="error">{notice}</Notice>}
          <button type="submit" disabled={busy || !phone.trim()} className={primaryClass}>
            {busy && <Loader2 aria-hidden="true" className="size-5 animate-spin" />}
            {t("signIn.sendCode")}
          </button>
        </form>
      ) : (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void verify(); }}>
          <p className="text-sm">
            {t("signIn.codeSent")} <bdi dir="ltr" className="font-semibold">{phone.trim()}</bdi>{" "}
            <button type="button" onClick={() => { setStep("phone"); setNotice(null); }} className="font-semibold text-(--mr-primary-text) underline">
              {t("signIn.changePhone")}
            </button>
          </p>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{t("signIn.code")}</span>
            <input
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              dir="ltr"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className={`${fieldClass} text-center text-2xl tracking-[0.5em] tabular-nums`}
            />
          </label>

          {step === "register" && (
            <div className="space-y-3 rounded-2xl bg-(--mr-primary-soft) p-3">
              <p className="text-sm font-semibold text-(--mr-primary-text)">{t("signIn.welcomeNew")}</p>
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t("signIn.name")}</span>
                <input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} autoComplete="name" className={fieldClass} />
              </label>
              <label className="flex min-h-11 items-start gap-3 text-sm">
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 size-5 shrink-0 accent-(--mr-primary)" />
                <span>{t("signIn.consent")}</span>
              </label>
            </div>
          )}

          {notice && <Notice tone="error">{notice}</Notice>}

          <button type="submit" disabled={busy || code.length !== 6 || (step === "register" && (!name.trim() || !consent))} className={primaryClass}>
            {busy && <Loader2 aria-hidden="true" className="size-5 animate-spin" />}
            {step === "register" ? t("signIn.create") : t("signIn.verify")}
          </button>
          <button type="button" disabled={busy || wait > 0} onClick={() => void send()} className="w-full text-center text-sm font-semibold text-(--mr-primary-text) disabled:text-(--mr-muted)">
            {wait > 0 ? t("signIn.resendIn", { count: wait }) : t("signIn.resend")}
          </button>
        </form>
      )}
    </div>
  );
}
