import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  CreditCard,
  FlaskConical,
  Landmark,
  Lock,
  ShieldCheck,
  X,
} from "lucide-react";

import {
  cardBrand,
  cardLast4,
  cardProblems,
  formatCardNumber,
  formatExpiry,
  type CardInput,
  type CardProblem,
} from "./payment-gateway";

import {
  useStoreText,
} from "./store-text";

import {
  fieldClass,
} from "./store-ui";

const BRAND_LABEL = { visa: "VISA", mastercard: "Mastercard", amex: "AMEX", other: "" } as const;

/*
 * ==========================================
 * CARD DETAILS — under «الدفع الإلكتروني»
 * ==========================================
 *
 * Mock mode only (the real gateway's hosted form
 * replaces it): number grouped as typed, the
 * brand, name, expiry MM/YY and CVC, each one
 * checked when the guest leaves it. Browsers are
 * told not to fill a saved (real) card in.
 */
export function CardForm({ card, onChange }: { card: CardInput; onChange: (card: CardInput) => void }) {
  const { t } = useStoreText();
  const [touched, setTouched] = useState<Partial<Record<CardProblem, boolean>>>({});
  const problems = cardProblems(card);
  const show = (field: CardProblem) => touched[field] && problems.includes(field);
  const brand = cardBrand(card.number);
  const leave = (field: CardProblem) => () => setTouched((current) => ({ ...current, [field]: true }));
  const errorText = (field: CardProblem) => (show(field) ? <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-300">{t(`card.error.${field}`)}</p> : null);

  return (
    <div className="space-y-3 rounded-2xl bg-(--mr-bg) p-3 ring-1 ring-(--mr-border)">
      <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-950 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900">
        <FlaskConical aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          {t("card.testMode")} <bdi dir="ltr" className="font-bold">4242 4242 4242 4242</bdi>
        </span>
      </p>

      <label className="block space-y-1">
        <span className="text-sm font-semibold">{t("card.number")}</span>
        {/* left to right like the number itself, the brand on its right */}
        <span dir="ltr" className="relative block">
          <input
            value={formatCardNumber(card.number)}
            onChange={(event) => onChange({ ...card, number: event.target.value })}
            onBlur={leave("number")}
            inputMode="numeric"
            autoComplete="off"
            dir="ltr"
            placeholder="0000 0000 0000 0000"
            aria-invalid={show("number")}
            className={`${fieldClass} pe-24 tabular-nums tracking-wide`}
          />
          <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center gap-1.5 text-xs font-extrabold text-(--mr-muted)">
            {BRAND_LABEL[brand] || <CreditCard aria-hidden="true" className="size-5" />}
          </span>
        </span>
        {errorText("number")}
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-semibold">{t("card.name")}</span>
        <input value={card.name} onChange={(event) => onChange({ ...card, name: event.target.value.slice(0, 60) })} onBlur={leave("name")} autoComplete="off" dir="ltr" aria-invalid={show("name")} className={`${fieldClass} uppercase`} />
        {errorText("name")}
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{t("card.expiry")}</span>
          <input value={card.expiry} onChange={(event) => onChange({ ...card, expiry: formatExpiry(event.target.value) })} onBlur={leave("expiry")} inputMode="numeric" autoComplete="off" dir="ltr" placeholder="MM/YY" aria-invalid={show("expiry")} className={`${fieldClass} tabular-nums`} />
          {errorText("expiry")}
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{t("card.cvc")}</span>
          <input value={card.cvc} onChange={(event) => onChange({ ...card, cvc: event.target.value.replace(/\D/g, "").slice(0, 4) })} onBlur={leave("cvc")} inputMode="numeric" autoComplete="off" dir="ltr" placeholder={brand === "amex" ? "1234" : "123"} aria-invalid={show("cvc")} className={`${fieldClass} tabular-nums`} />
          {errorText("cvc")}
        </label>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-(--mr-muted)">
        <Lock aria-hidden="true" className="size-3.5" />
        {t("card.secure")}
      </p>
    </div>
  );
}

/*
 * ==========================================
 * THE BANK SIMULATOR (mock mode)
 * ==========================================
 *
 * Stands in for the bank's own check (3-D
 * Secure) after «أكّد الطلب», like the kiosk's
 * card reader simulator: approve → the order is
 * paid; decline → the guest sees "declined" and
 * can try again; close → nothing happens.
 */
export function BankSimulator({
  amount,
  merchant,
  card,
  onAnswer,
}: {
  amount: string;
  merchant: string;
  card: CardInput;
  onAnswer: (answer: "approve" | "decline" | "cancel") => void;
}) {
  const { t } = useStoreText();
  const panel = useRef<HTMLDivElement>(null);
  const brand = BRAND_LABEL[cardBrand(card.number)] || t("card.title");

  useEffect(() => {
    panel.current?.focus();

    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onAnswer("cancel");

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [onAnswer]);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center" onClick={() => onAnswer("cancel")}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={t("sim.title")}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm space-y-4 rounded-t-3xl bg-white p-5 text-neutral-900 shadow-2xl outline-none sm:rounded-3xl dark:bg-neutral-900 dark:text-neutral-100"
      >
        <div className="flex items-center gap-2">
          <span className="flex size-10 items-center justify-center rounded-full bg-blue-600 text-white">
            <Landmark aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">{t("sim.title")}</p>
            <p className="text-xs text-neutral-500">{t("sim.subtitle")}</p>
          </div>
          <button type="button" onClick={() => onAnswer("cancel")} aria-label={t("sim.cancel")} className="flex size-9 items-center justify-center rounded-full ring-1 ring-neutral-300 dark:ring-neutral-700">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <dl className="space-y-2 rounded-2xl bg-neutral-100 p-3 text-sm dark:bg-neutral-800">
          <div className="flex justify-between gap-3">
            <dt className="text-neutral-500">{t("sim.merchant")}</dt>
            <dd className="font-semibold"><bdi>{merchant}</bdi></dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-neutral-500">{t("sim.amount")}</dt>
            <dd className="font-extrabold tabular-nums"><bdi>{amount}</bdi></dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-neutral-500">{t("sim.card")}</dt>
            <dd className="font-semibold" dir="ltr">{brand} •••• {cardLast4(card)}</dd>
          </div>
        </dl>

        <p className="flex items-start gap-2 text-xs text-neutral-500">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t("sim.note")}
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => onAnswer("decline")} className="h-12 rounded-full font-bold text-red-700 ring-1 ring-red-300 hover:bg-red-50 dark:text-red-300 dark:ring-red-800 dark:hover:bg-red-950/40">
            {t("sim.decline")}
          </button>
          <button type="button" onClick={() => onAnswer("approve")} className="h-12 rounded-full bg-emerald-600 font-bold text-white shadow hover:bg-emerald-700">
            {t("sim.approve")}
          </button>
        </div>
      </div>
    </div>
  );
}
