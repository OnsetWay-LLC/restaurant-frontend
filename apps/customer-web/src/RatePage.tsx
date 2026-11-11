import {
  useEffect,
  useState,
} from "react";

import {
  CheckCircle2,
  Loader2,
  Star,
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
  AXES,
  draftProblems,
  loadRatingForm,
  ratingBody,
  ratingProblem,
  sendRating,
  type Axis,
  type RatingDraft,
  type RatingForm,
  type RatingProblem,
  type RatingSource,
} from "./rating-api";

const EMPTY: RatingDraft = { overall: 0, axes: {}, comment: "", name: "", phone: "", email: "", items: {}, itemComments: {} };

/*
 * ==========================================
 * RATE YOUR VISIT — /rate/:token, /rate/qr/:session
 * (N4 RTG §2.1)
 * ==========================================
 *
 * Stars for the visit (required), optional
 * stars for food / service / ambiance / the
 * waiter (when the restaurant shows it) and
 * each dish, a comment and contact details.
 * The guest always sees the same thank-you,
 * even if the rating is held for review.
 */
export function RatePage({ by }: { by: "token" | "qr" }) {
  const params = useParams();
  const source: RatingSource = by === "token" ? { kind: "token", token: params.token ?? "" } : { kind: "qr", session: params.session ?? "" };
  const sourceKey = by === "token" ? params.token : params.session;
  const { t, dir, language } = useGuestText();
  const [form, setForm] = useState<RatingForm | null>(null);
  const [failure, setFailure] = useState<RatingProblem | null>(null);
  const [draft, setDraft] = useState<RatingDraft>(EMPTY);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState<RatingProblem | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let stop = false;

    loadRatingForm(by === "token" ? { kind: "token", token: sourceKey ?? "" } : { kind: "qr", session: sourceKey ?? "" })
      .then((next) => !stop && setForm(next))
      .catch((error) => !stop && setFailure(ratingProblem(error)));

    return () => {
      stop = true;
    };
  }, [by, sourceKey]);

  if (failure) {
    return (
      <Message
        title={t(failure === "already" ? "rating.thanksTitle" : "rating.cantOpen")}
        body={t(`rating.problems.${failure}`)}
        action={
          window.history.length > 1 ? (
            <button type="button" onClick={() => window.history.back()} className="mt-2 rounded-full bg-neutral-900 px-6 py-3 font-bold text-white">
              {t("guest.back")}
            </button>
          ) : undefined
        }
      />
    );
  }

  if (!form) return <Loading />;

  if (done) {
    return (
      <div dir={dir} lang={language} className="flex min-h-full flex-col items-center justify-center gap-3 bg-white px-8 text-center text-neutral-900">
        <CheckCircle2 aria-hidden="true" className="size-12 text-emerald-600" />
        <h1 className="text-2xl font-bold">{t("rating.thanksTitle")}</h1>
        <p className="max-w-sm text-neutral-600">{t("rating.thanks")}</p>
      </div>
    );
  }

  const problems = draftProblems(draft, form);
  const axes = AXES.filter((axis) => axis !== "waiter" || form.waiterVisible);

  const submit = async () => {
    setTried(true);

    if (problems.length) return;

    setSending(true);
    setSendFailed(null);

    try {
      await sendRating(source, ratingBody(draft, form));
      setDone(true);
    } catch (error) {
      const problem = ratingProblem(error);

      if (problem === "already") setDone(true);
      else if (problem === "expired" || problem === "notFound") setFailure(problem);
      else setSendFailed(problem);
    } finally {
      setSending(false);
    }
  };

  const field = "w-full rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-base outline-none focus:border-neutral-900";

  return (
    <div dir={dir} lang={language} className="flex min-h-full flex-col items-center bg-neutral-50 px-4 py-8 text-neutral-900">
      <main className="w-full max-w-md space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-neutral-200">
        <header className="space-y-1 text-center">
          <h1 className="text-2xl font-bold">{t("rating.title")}</h1>
          <p className="text-neutral-600">
            {form.branchName ? t("rating.at", { name: form.branchName }) : t("rating.hint")}
            {form.orderNo && (
              <>
                {" · "}
                {t("rating.order", { no: form.orderNo })}
              </>
            )}
          </p>
        </header>

        <section className="space-y-2 text-center">
          <h2 className="text-lg font-semibold">{t("rating.overall")}</h2>
          <Stars value={draft.overall} size="lg" label={t("rating.overall")} onChange={(value) => setDraft({ ...draft, overall: value })} />
          {tried && problems.includes("overall") && <p role="alert" className="text-sm text-red-700">{t("rating.needOverall")}</p>}
        </section>

        <section className="space-y-3">
          {axes.map((axis: Axis) => (
            <div key={axis} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-base">{t(`rating.axes.${axis}`)}</span>
              <Stars value={draft.axes[axis] ?? 0} label={t(`rating.axes.${axis}`)} onChange={(value) => setDraft({ ...draft, axes: { ...draft.axes, [axis]: value } })} />
            </div>
          ))}
        </section>

        {form.items.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-semibold">{t("rating.dishes")}</h2>
            {form.items.map((item) => (
              <div key={item.id} className="space-y-2 rounded-2xl border border-neutral-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <bdi className="text-base">{item.name}</bdi>
                  <Stars value={draft.items[item.id] ?? 0} label={item.name} onChange={(value) => setDraft({ ...draft, items: { ...draft.items, [item.id]: value } })} />
                </div>
                {(draft.items[item.id] ?? 0) > 0 && (
                  <input
                    aria-label={t("rating.dishComment", { name: item.name })}
                    placeholder={t("rating.dishComment", { name: item.name })}
                    maxLength={500}
                    className={field}
                    value={draft.itemComments[item.id] ?? ""}
                    onChange={(event) => setDraft({ ...draft, itemComments: { ...draft.itemComments, [item.id]: event.target.value } })}
                  />
                )}
              </div>
            ))}
          </section>
        )}

        <label className="block space-y-1">
          <span className="text-sm font-semibold text-neutral-700">{t("rating.comment")}</span>
          <textarea rows={4} maxLength={form.commentMax} className={field} value={draft.comment} onChange={(event) => setDraft({ ...draft, comment: event.target.value })} />
        </label>

        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm font-semibold text-neutral-700">{t("rating.contact")}</legend>
          <input aria-label={t("rating.name")} placeholder={t("rating.name")} maxLength={120} autoComplete="name" className={field} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          <input aria-label={t("rating.phone")} placeholder={t("rating.phone")} inputMode="tel" dir="ltr" autoComplete="tel" maxLength={20} className={field} value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} />
          {tried && problems.includes("phone") && <p role="alert" className="text-sm text-red-700">{t("rating.badPhone")}</p>}
          <input aria-label={t("rating.email")} placeholder={t("rating.email")} type="email" dir="ltr" autoComplete="email" maxLength={160} className={field} value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} />
          {tried && problems.includes("email") && <p role="alert" className="text-sm text-red-700">{t("rating.badEmail")}</p>}
        </fieldset>

        {sendFailed && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-center text-sm text-red-700">{t(`rating.problems.${sendFailed}`)}</p>}

        <button
          type="button"
          disabled={sending}
          onClick={() => void submit()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neutral-900 px-4 py-3 text-base font-semibold text-white disabled:opacity-60"
        >
          {sending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          {t("rating.send")}
        </button>
      </main>
    </div>
  );
}

function Stars({ value, onChange, label, size = "md" }: { value: number; onChange: (value: number) => void; label: string; size?: "md" | "lg" }) {
  const { t } = useGuestText();
  const icon = size === "lg" ? "size-10" : "size-7";

  return (
    <div role="radiogroup" aria-label={label} className="inline-flex gap-1" dir="ltr">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={t(`rating.stars.${star}`)}
          onClick={() => onChange(value === star ? 0 : star)}
          className="rounded-full p-0.5 focus-visible:outline-2 focus-visible:outline-neutral-900"
        >
          <Star aria-hidden="true" className={`${icon} ${star <= value ? "fill-amber-400 text-amber-400" : "text-neutral-300"}`} />
        </button>
      ))}
    </div>
  );
}
