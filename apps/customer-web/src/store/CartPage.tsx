import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  Banknote,
  Bike,
  CalendarClock,
  CreditCard,
  Heart,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingBasket,
  Ticket,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  BottomSheet,
  mediaUrl,
} from "@onsetway/menu-renderer";

import {
  pickNames,
} from "../guest-logic";

import {
  MEDIA_BASE,
} from "../guest-text";

import {
  AddressForm,
} from "./AddressForm";

import {
  cartForBranch,
  changeCart,
  checkoutKeeper,
  reloadCart,
  setCart,
  useCart,
} from "./cart-store";

import {
  getPaymentToken,
} from "./payment-gateway";

import {
  SignIn,
} from "./SignIn";

import {
  addAddress,
  addFavorite,
  changeLine,
  checkout,
  myAddresses,
  myFavorites,
  removeFavorite,
  removeLine,
  requote,
  updateCart,
  type CartChange,
} from "./store-api";

import {
  addressText,
  allergenAckNeeded,
  cartCount,
  checkoutBlockers,
  checkoutBody,
  checkoutOutcome,
  defaultMethod,
  issueView,
  orderTypesOf,
  paymentReasonKey,
  PHONE_RE,
  totalsOf,
  type CartAddress,
  type OrderType,
  type SavedAddress,
} from "./store-logic";

import {
  useStoreText,
} from "./store-text";

import {
  useSession,
  useStoreMenu,
} from "./store-hooks";

import {
  Choice,
  fieldClass,
  Notice,
  PageSkeleton,
  primaryClass,
  Section,
  softClass,
  StoreShell,
} from "./store-ui";

const TYPE_ICON = { delivery: Bike, pickup: ShoppingBag, dine_in: UtensilsCrossed } as const;

/*
 * "2026-11-10T18:30" for a datetime-local box,
 * in the guest's own clock.
 */
function localInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/*
 * ==========================================
 * CART & CHECKOUT — /order/:branchCode/cart
 * ==========================================
 *
 * C1 §4–§5. Everything priced here comes from
 * the server's quote. The guest picks how the
 * order reaches them, where, when, a coupon,
 * reads the allergy note and pays (cash, or the
 * gateway's token — never a card form). What
 * still stops the order is said in plain words
 * where it can be fixed.
 */
export function CartPage() {
  const { branchCode = "" } = useParams();
  const navigate = useNavigate();
  const { t, menuT, language, problem, money } = useStoreText();
  const { menu, branding } = useStoreMenu(branchCode);
  const { cart, error: cartError } = useCart();
  const session = useSession();
  const isGuest = session?.kind !== "customer";
  const [saved, setSaved] = useState<SavedAddress[] | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [addingAddress, setAddingAddress] = useState(false);
  const [addressBusy, setAddressBusy] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [laterOpen, setLaterOpen] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [notes, setNotes] = useState<string | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [ack, setAck] = useState(false);
  const [picked, setPicked] = useState<"cod" | "online" | null>(null);
  const [busy, setBusy] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [notice, setNotice] = useState<{ tone: "error" | "warn" | "info"; text: string } | null>(null);
  const [priceChanged, setPriceChanged] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  // When the page opened: the earliest time to schedule for is counted from it.
  const [openedAt] = useState(() => Date.now());

  const currency = menu?.branch.currency ?? "JOD";
  const ours = cart && cart.branchCode === branchCode ? cart : null;
  const quote = ours?.quote ?? null;
  const fmt = (value: string | null | undefined) => money(value, quote?.currency ?? currency);

  // Point the cart here and get a fresh quote (prices and stock of now).
  useEffect(() => {
    void cartForBranch(branchCode).then((next) => (next ? changeCart(() => requote(currency), { edit: false }) : null)).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchCode]);

  // A customer's saved addresses and favorites.
  useEffect(() => {
    if (isGuest) return;

    let stop = false;

    myAddresses()
      .then((rows) => !stop && setSaved(rows))
      .catch(() => !stop && setSaved([]));
    myFavorites(branchCode)
      .then((rows) => !stop && setFavorites(new Set(rows.map((row) => row.itemId))))
      .catch(() => undefined);

    return () => {
      stop = true;
    };
  }, [isGuest, branchCode]);

  const types = useMemo(() => (menu ? orderTypesOf(menu.branch) : []), [menu]);
  const orderType: OrderType | null = ours?.orderType ?? null;

  // No order type yet (or one this branch doesn't take): the first it does.
  useEffect(() => {
    if (!ours || !types.length || (orderType && types.includes(orderType))) return;

    void changeCart(() => updateCart({ order_type: types[0] }, currency), { edit: false }).catch(() => undefined);
  }, [ours, orderType, types, currency]);

  // A customer with saved addresses: the default one for delivery.
  useEffect(() => {
    if (!ours || orderType !== "delivery" || ours.addressId || ours.address || !saved?.length) return;

    const chosen = saved.find((row) => row.isDefault) ?? saved[0];

    void changeCart(() => updateCart({ address_id: chosen.id }, currency), { edit: false }).catch(() => undefined);
  }, [ours, orderType, saved, currency]);

  const method = picked ?? defaultMethod(quote);
  const needsAck = allergenAckNeeded(menu?.allergenDisclosure.required ?? false, quote);
  const hasAddress = Boolean(ours?.addressId || ours?.address);

  const blockers = checkoutBlockers({
    quote,
    orderType,
    hasAddress,
    isGuest,
    guestCheckout: menu?.branch.guestCheckout ?? true,
    guestName,
    guestPhone,
    allergenAckNeeded: needsAck,
    allergenAck: ack,
    method,
  });

  const run = async (change: CartChange) => {
    setBusy(true);
    setNotice(null);
    setPriceChanged(false);

    try {
      await changeCart(() => updateCart(change, currency));

      return true;
    } catch (error) {
      setNotice({ tone: "error", text: problem(error) });

      return false;
    } finally {
      setBusy(false);
    }
  };

  const setQty = async (lineId: string, quantity: number) => {
    setBusy(true);
    setNotice(null);
    setPriceChanged(false);

    try {
      await changeCart(() => (quantity <= 0 ? removeLine(lineId, currency) : changeLine(lineId, { quantity }, currency)));
    } catch (error) {
      setNotice({ tone: "error", text: problem(error) });
    } finally {
      setBusy(false);
    }
  };

  const toggleFavorite = async (itemId: string) => {
    const on = favorites.has(itemId);
    const next = new Set(favorites);

    if (on) next.delete(itemId);
    else next.add(itemId);
    setFavorites(next);

    try {
      await (on ? removeFavorite(itemId) : addFavorite(itemId));
    } catch (error) {
      setFavorites(favorites);
      setNotice({ tone: "error", text: problem(error) });
    }
  };

  const saveAddress = async (address: CartAddress) => {
    setAddressBusy(true);
    setAddressError(null);

    try {
      if (isGuest) {
        await changeCart(() => updateCart({ address }, currency));
      } else {
        const made = (await addAddress(address)) as { id?: unknown } | null;
        const rows = await myAddresses();
        const id = typeof made?.id === "string" ? made.id : rows[rows.length - 1]?.id;

        setSaved(rows);
        await changeCart(() => updateCart(id ? { address_id: id } : { address }, currency));
      }

      setAddingAddress(false);
    } catch (error) {
      setAddressError(problem(error));
    } finally {
      setAddressBusy(false);
    }
  };

  const place = async () => {
    if (!ours || !quote || blockers.length || placing) return;

    setPlacing(true);
    setNotice(null);

    try {
      let token: string | null = null;

      if (method === "online") {
        const paid = await getPaymentToken({ amount: quote.total, currency: quote.currency });

        if (!paid.ok) {
          setNotice({ tone: "warn", text: t(paid.reason === "unavailable" ? "pay.onlineNotReady" : "pay.cancelled") });

          return;
        }

        token = paid.token;
      }

      const order = await checkout(
        checkoutBody({
          method: method ?? "cod",
          paymentToken: token,
          key: checkoutKeeper.key(ours.id || branchCode),
          quote,
          guest: isGuest ? { name: guestName, phone: guestPhone } : null,
          allergenAck: ack,
        }),
      );

      checkoutKeeper.done();
      void reloadCart();
      navigate(`/order/orders/${encodeURIComponent(order.id)}`, { state: { placed: true } });
    } catch (error) {
      const outcome = checkoutOutcome(error, currency);

      switch (outcome.kind) {
        case "price_changed":
          if (outcome.quote) setCart({ ...ours, quote: outcome.quote });
          else await reloadCart();
          setPriceChanged(true);
          break;
        case "issues":
          if (outcome.issues.length) setCart({ ...ours, quote: { ...quote, issues: outcome.issues } });
          else await reloadCart();
          setNotice({ tone: "error", text: t("checkout.fixIssues") });
          break;
        case "allergens":
          setAck(false);
          setNotice({ tone: "warn", text: t("checkout.ackAllergens") });
          break;
        case "cod_cap":
          setPicked(quote.payment.online.available ? "online" : null);
          setNotice({ tone: "warn", text: outcome.max ? t("pay.codCapAmount", { max: fmt(outcome.max) }) : t("pay.codCap") });
          break;
        case "declined":
          await reloadCart();
          setNotice({ tone: "error", text: t("pay.declined") });
          break;
        case "sign_in":
          setSignInOpen(true);
          break;
        case "contact":
          setNotice({ tone: "warn", text: t("block.contact") });
          break;
        case "address":
          setNotice({ tone: "warn", text: t("block.address") });
          break;
        case "empty":
          await reloadCart();
          break;
        case "network":
          setNotice({ tone: "error", text: t("checkout.offline") });
          break;
        default:
          setNotice({ tone: "error", text: problem(error) });
      }
    } finally {
      setPlacing(false);
    }
  };

  if (!menu || (!cart && !cartError)) return <PageSkeleton />;

  if (!ours || !quote) {
    return (
      <StoreShell branding={branding} name={menu.restaurant_name} title={t("checkout.title")} back={`/order/${encodeURIComponent(branchCode)}`}>
        {cartError ? <Notice tone="error" action={<button type="button" className={softClass} onClick={() => void reloadCart()}>{t("common.retry")}</button>}>{problem(cartError)}</Notice> : <PageSkeleton />}
      </StoreShell>
    );
  }

  const count = cartCount(quote);
  const issues = quote.issues.map((issue) => issueView(issue, quote, fmt));
  const lineIssues = (lineId: string) => issues.filter((issue) => issue.lineId === lineId);
  const areaIssues = (area: string) => issues.filter((issue) => issue.area === area && !issue.lineId);
  const say = (issue: ReturnType<typeof issueView>) => t(issue.textKey, issue.values);
  const minLater = new Date(openedAt + Math.max(15, menu.branch.minPrepMinutes + 5) * 60_000);
  const scheduled = ours.scheduledFor ? new Date(ours.scheduledFor) : null;
  const firstBlocker = blockers.find((key) => key !== "block.issues") ?? (blockers.length ? "block.issues" : null);

  if (count === 0) {
    return (
      <StoreShell branding={branding} name={menu.restaurant_name} title={t("checkout.title")} back={`/order/${encodeURIComponent(branchCode)}`}>
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <span className="flex size-20 items-center justify-center rounded-full bg-(--mr-primary-soft) text-(--mr-primary-text)">
            <ShoppingBasket aria-hidden="true" className="size-9" />
          </span>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("cart.empty")}</h1>
          <p className="text-(--mr-muted)">{t("cart.emptyHint")}</p>
          <Link to={`/order/${encodeURIComponent(branchCode)}`} className={`${primaryClass} mt-2 max-w-xs`}>{t("cart.browse")}</Link>
        </div>
      </StoreShell>
    );
  }

  const footer = (
    <div className="mx-auto w-full max-w-xl space-y-2">
      {priceChanged && (
        <Notice tone="warn">{t("checkout.priceChanged", { total: fmt(quote.total) })}</Notice>
      )}
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {!notice && !priceChanged && firstBlocker && <p className="text-center text-sm text-(--mr-muted)">{t(firstBlocker)}</p>}
      <button type="button" disabled={blockers.length > 0 || placing || busy} onClick={() => void place()} className={primaryClass}>
        {placing && <Loader2 aria-hidden="true" className="size-5 animate-spin" />}
        <span>{priceChanged ? t("checkout.confirmNew") : method === "online" ? t("checkout.payNow") : t("checkout.place")}</span>
        <span className="tabular-nums" style={{ fontFamily: "var(--mr-font-price)" }}>· {fmt(quote.total)}</span>
      </button>
    </div>
  );

  return (
    <StoreShell branding={branding} name={menu.restaurant_name} title={t("checkout.title")} back={`/order/${encodeURIComponent(branchCode)}`} footer={footer}>
      {/* ---------- the lines ---------- */}
      <Section title={t("cart.items", { count })} action={<Link to={`/order/${encodeURIComponent(branchCode)}`} className="text-sm font-semibold text-(--mr-primary-text)">{t("cart.addMore")}</Link>}>
        <ul className="divide-y divide-(--mr-border)">
          {quote.lines.map((line) => {
            const name = pickNames(line.names, language) || line.name;
            const picture = mediaUrl(line.imageUrl, MEDIA_BASE);

            return (
              <li key={line.lineId} className={`flex gap-3 py-3 ${line.available ? "" : "opacity-70"}`}>
                {picture ? <img src={picture} alt="" className="size-16 shrink-0 rounded-xl object-cover" /> : null}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-bold leading-tight" style={{ fontFamily: "var(--mr-font-item)" }}>{name}</p>
                  {line.modifiers.length > 0 && <p className="text-xs text-(--mr-muted)">{line.modifiers.map((modifier) => modifier.name).join(" · ")}</p>}
                  {line.notes && <p className="text-xs text-(--mr-muted)">“{line.notes}”</p>}
                  <p className="text-sm font-bold text-(--mr-primary-text) tabular-nums">{fmt(line.lineTotal)}</p>
                  {lineIssues(line.lineId).map((issue) => (
                    <p key={issue.key} role="alert" className="text-xs font-semibold text-red-700 dark:text-red-300">{say(issue)}</p>
                  ))}
                </div>
                <div className="flex flex-col items-end justify-between gap-2">
                  {!isGuest && (
                    <button type="button" aria-pressed={favorites.has(line.itemId)} aria-label={t(favorites.has(line.itemId) ? "fav.remove" : "fav.add", { name })} onClick={() => void toggleFavorite(line.itemId)} className="flex size-9 items-center justify-center rounded-full">
                      <Heart aria-hidden="true" className={`size-5 ${favorites.has(line.itemId) ? "fill-(--mr-primary) text-(--mr-primary)" : "text-(--mr-muted)"}`} />
                    </button>
                  )}
                  <div className="flex items-center rounded-full ring-1 ring-(--mr-border)">
                    <button type="button" disabled={busy} aria-label={line.quantity === 1 ? t("cart.remove", { name }) : t("cart.less", { name })} onClick={() => void setQty(line.lineId, line.quantity - 1)} className="flex size-10 items-center justify-center disabled:opacity-40">
                      {line.quantity === 1 ? <Trash2 aria-hidden="true" className="size-4" /> : <Minus aria-hidden="true" className="size-4" />}
                    </button>
                    <span className="w-7 text-center font-bold tabular-nums" aria-live="polite">{line.quantity}</span>
                    <button type="button" disabled={busy || !line.available} aria-label={t("cart.more", { name })} onClick={() => void setQty(line.lineId, line.quantity + 1)} className="flex size-10 items-center justify-center disabled:opacity-40">
                      <Plus aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {areaIssues("cart").map((issue) => <Notice key={issue.key} tone="error">{say(issue)}</Notice>)}
        {issues.filter((issue) => issue.area === "line" && !issue.lineId).map((issue) => <Notice key={issue.key} tone="error">{say(issue)}</Notice>)}
      </Section>

      {/* ---------- how ---------- */}
      <Section title={t("type.title")}>
        <div className="flex gap-2">
          {types.map((type) => {
            const Icon = TYPE_ICON[type];

            return (
              <Choice key={type} selected={orderType === type} disabled={busy} onClick={() => void run({ order_type: type })}>
                <Icon aria-hidden="true" className="size-5" />
                {t(`type.${type}`)}
              </Choice>
            );
          })}
        </div>
        {areaIssues("order_type").map((issue) => <Notice key={issue.key} tone="error">{say(issue)}</Notice>)}
        {orderType === "pickup" && <p className="text-sm text-(--mr-muted)">{t("type.pickupHint", { branch: menu.branch.name })}</p>}
        {orderType === "dine_in" && <p className="text-sm text-(--mr-muted)">{t("type.dineInHint")}</p>}
      </Section>

      {/* ---------- where ---------- */}
      {orderType === "delivery" && (
        <Section title={t("address.title")}>
          {addingAddress || (!hasAddress && !saved?.length) ? (
            <AddressForm
              initial={isGuest ? ours.address : null}
              busy={addressBusy}
              error={addressError}
              submitLabel={t("address.deliverHere")}
              onSubmit={(address) => void saveAddress(address)}
              onCancel={hasAddress || saved?.length ? () => setAddingAddress(false) : undefined}
            />
          ) : (
            <div className="space-y-2">
              {!isGuest && saved?.length ? (
                <div className="space-y-2" role="radiogroup" aria-label={t("address.title")}>
                  {saved.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      role="radio"
                      aria-checked={ours.addressId === row.id}
                      disabled={busy}
                      onClick={() => void run({ address_id: row.id })}
                      className={`flex min-h-14 w-full items-start gap-3 rounded-2xl p-3 text-start ${ours.addressId === row.id ? "bg-(--mr-primary-soft) ring-2 ring-(--mr-primary)" : "ring-1 ring-(--mr-border)"}`}
                    >
                      <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-(--mr-primary-text)" />
                      <span className="min-w-0">
                        <span className="block font-semibold">{row.label || t("address.saved")}</span>
                        <span className="block text-sm text-(--mr-muted)">{addressText(row)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : ours.address ? (
                <div className="flex items-start gap-3 rounded-2xl p-3 ring-1 ring-(--mr-border)">
                  <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-(--mr-primary-text)" />
                  <span className="min-w-0 text-sm">{addressText(ours.address)}</span>
                </div>
              ) : null}
              <button type="button" onClick={() => setAddingAddress(true)} className={softClass}>
                <Plus aria-hidden="true" className="size-4" />
                {isGuest && ours.address ? t("address.change") : t("address.new")}
              </button>
            </div>
          )}
          {quote.delivery && hasAddress && !areaIssues("address").length && (
            <p className="text-sm text-(--mr-muted)">
              {[quote.delivery.zone, quote.delivery.etaMinutes ? t("address.eta", { count: quote.delivery.etaMinutes }) : null].filter(Boolean).join(" · ")}
            </p>
          )}
          {areaIssues("address").map((issue) => (
            <Notice
              key={issue.key}
              tone="error"
              action={
                menu.branch.accepts.pickup ? (
                  <button type="button" className={softClass} onClick={() => void run({ order_type: "pickup" })}>
                    {t("address.tryPickup")}
                  </button>
                ) : undefined
              }
            >
              {say(issue)}
            </Notice>
          ))}
          {isGuest && <p className="text-xs text-(--mr-muted)">
            {t("address.guestHint")}{" "}
            <button type="button" onClick={() => setSignInOpen(true)} className="font-semibold text-(--mr-primary-text) underline">{t("nav.signIn")}</button>
          </p>}
        </Section>
      )}

      {/* ---------- when ---------- */}
      <Section title={t("when.title")}>
        <div className="flex gap-2">
          <Choice selected={!scheduled && !laterOpen} disabled={busy} onClick={() => { setLaterOpen(false); if (scheduled) void run({ scheduled_for: null }); }}>
            {t("when.asap")}
          </Choice>
          <Choice selected={Boolean(scheduled) || laterOpen} disabled={busy || !menu.branch.accepts.scheduled} onClick={() => setLaterOpen(true)}>
            <CalendarClock aria-hidden="true" className="size-4" />
            {t("when.later")}
          </Choice>
        </div>
        {!menu.branch.accepts.scheduled && <p className="text-xs text-(--mr-muted)">{t("when.noLater")}</p>}
        {(laterOpen || scheduled) && menu.branch.accepts.scheduled && (
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{t("when.pick")}</span>
            <input
              type="datetime-local"
              min={localInput(minLater)}
              defaultValue={scheduled ? localInput(scheduled) : ""}
              onChange={(event) => {
                const value = event.target.value;

                if (value && !Number.isNaN(new Date(value).getTime())) void run({ scheduled_for: new Date(value).toISOString() });
              }}
              className={fieldClass}
            />
          </label>
        )}
        {scheduled && <p className="text-sm font-semibold">{t("when.at", { time: scheduled.toLocaleString(language, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })}</p>}
        {areaIssues("schedule").map((issue) => <Notice key={issue.key} tone="error">{say(issue)}</Notice>)}
        {!scheduled && quote.delivery?.etaMinutes && orderType === "delivery" ? <p className="text-sm text-(--mr-muted)">{t("address.eta", { count: quote.delivery.etaMinutes })}</p> : null}
      </Section>

      {/* ---------- coupon and notes ---------- */}
      <Section title={t("coupon.title")}>
        {quote.coupon ? (
          <div className="flex items-center gap-3">
            <Ticket aria-hidden="true" className="size-5 shrink-0 text-(--mr-primary-text)" />
            <span className="min-w-0 flex-1">
              <bdi dir="ltr" className="font-bold">{quote.coupon.code}</bdi>
              <span className={`block text-sm ${quote.coupon.valid ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>
                {quote.coupon.valid ? t("coupon.applied") : t("coupon.invalid")}
              </span>
            </span>
            <button type="button" aria-label={t("coupon.remove")} disabled={busy} onClick={() => void run({ coupon_code: null })} className="flex size-10 items-center justify-center rounded-full ring-1 ring-(--mr-border)">
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        ) : (
          <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (coupon.trim()) void run({ coupon_code: coupon.trim() }).then((ok) => ok && setCoupon("")); }}>
            <input value={coupon} onChange={(event) => setCoupon(event.target.value)} dir="ltr" maxLength={40} placeholder={t("coupon.placeholder")} aria-label={t("coupon.placeholder")} className={`${fieldClass} min-w-0 flex-1 uppercase`} />
            <button type="submit" disabled={busy || !coupon.trim()} className={`${softClass} h-12`}>{t("coupon.apply")}</button>
          </form>
        )}
        {quote.promotions.length > 0 && <p className="text-sm text-emerald-700 dark:text-emerald-300">{t("coupon.promotions", { list: quote.promotions.join("، ") })}</p>}
        <label className="block space-y-1 pt-1">
          <span className="text-sm font-semibold">{t("cart.notes")}</span>
          <textarea
            value={notes ?? ours.notes ?? ""}
            onChange={(event) => setNotes(event.target.value)}
            onBlur={() => {
              if (notes !== null && notes.trim() !== (ours.notes ?? "")) void run({ notes: notes.trim() });
            }}
            maxLength={300}
            rows={2}
            placeholder={t("cart.notesHint")}
            className="w-full rounded-2xl bg-(--mr-bg) p-3 ring-1 ring-(--mr-border) outline-none focus:ring-2 focus:ring-(--mr-primary)"
          />
        </label>
      </Section>

      {/* ---------- who (a guest) ---------- */}
      {isGuest && (
        <Section title={t("contact.title")}>
          {menu.branch.guestCheckout ? (
            <>
              <p className="text-sm text-(--mr-muted)">{t("contact.hint")}</p>
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t("contact.name")}</span>
                <input value={guestName} onChange={(event) => setGuestName(event.target.value)} maxLength={100} autoComplete="name" className={fieldClass} />
              </label>
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t("contact.phone")}</span>
                <input value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} dir="ltr" inputMode="tel" autoComplete="tel" maxLength={20} className={fieldClass} aria-invalid={Boolean(guestPhone) && !PHONE_RE.test(guestPhone.trim())} />
              </label>
              <button type="button" onClick={() => setSignInOpen(true)} className="text-sm font-semibold text-(--mr-primary-text) underline">{t("contact.orSignIn")}</button>
            </>
          ) : (
            <Notice action={<button type="button" className={softClass} onClick={() => setSignInOpen(true)}>{t("nav.signIn")}</button>}>{t("contact.signInNeeded")}</Notice>
          )}
        </Section>
      )}

      {/* ---------- allergies ---------- */}
      {needsAck && (
        <Section title={t("allergy.title")}>
          {menu.allergenDisclosure.notice && <p className="text-sm">{menu.allergenDisclosure.notice}</p>}
          {quote.allergens.length > 0 && (
            <p className="text-sm">
              {t("allergy.contains")} <span className="font-semibold">{quote.allergens.map((allergen) => menuT(`allergen.${allergen}`, { defaultValue: allergen })).join("، ")}</span>
            </p>
          )}
          <label className="flex min-h-11 items-start gap-3 rounded-2xl bg-(--mr-primary-soft) p-3 text-sm">
            <input type="checkbox" checked={ack} onChange={(event) => setAck(event.target.checked)} className="mt-0.5 size-5 shrink-0 accent-(--mr-primary)" />
            <span className="font-semibold text-(--mr-primary-text)">{t("allergy.ack")}</span>
          </label>
        </Section>
      )}

      {/* ---------- pay ---------- */}
      <Section title={t("pay.title")}>
        <div className="grid grid-cols-2 gap-2">
          <PayTile icon={<Banknote aria-hidden="true" className="size-6" />} label={t(orderType === "delivery" ? "pay.codDelivery" : "pay.cod")} selected={method === "cod"} disabled={!quote.payment.cod.available} onClick={() => setPicked("cod")} />
          <PayTile icon={<CreditCard aria-hidden="true" className="size-6" />} label={t("pay.online")} selected={method === "online"} disabled={!quote.payment.online.available} onClick={() => setPicked("online")} />
        </div>
        {!quote.payment.cod.available && (
          <p className="text-xs text-(--mr-muted)">
            {t("pay.codNot")} {quote.payment.cod.reason === "COD_CAP_EXCEEDED" && quote.payment.cod.max ? t("pay.codCapAmount", { max: fmt(quote.payment.cod.max) }) : t(paymentReasonKey(quote.payment.cod.reason))}
          </p>
        )}
        {!quote.payment.online.available && <p className="text-xs text-(--mr-muted)">{t("pay.onlineNot")}</p>}
        {method === "online" && <p className="text-xs text-(--mr-muted)">{t("pay.onlineHint")}</p>}
      </Section>

      {/* ---------- totals ---------- */}
      <Section title={t("total.title")}>
        <dl className="space-y-1.5 text-sm">
          {totalsOf(quote).map((row) => (
            <div key={row.key} className="flex justify-between gap-3">
              <dt>{t(`total.${row.key}`)}</dt>
              <dd className="tabular-nums">{row.negative ? "−" : ""}{fmt(row.amount)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-t border-(--mr-border) pt-2 text-lg font-extrabold">
            <dt>{t("total.total")}</dt>
            <dd className="tabular-nums" style={{ fontFamily: "var(--mr-font-price)" }}>{fmt(quote.total)}</dd>
          </div>
        </dl>
        <p className="text-xs text-(--mr-muted)">{t("total.taxNote")}</p>
        {/*
          * Warnings in the guest's language only (never
          * the server's English text). Allergens have
          * their own section above.
          */}
        {quote.warnings
          .filter((warning) => warning.code !== "DRC_ALLERGENS_PRESENT")
          .map((warning) => (
            <Notice key={`${warning.code}|${warning.lineId ?? ""}`} tone="warn">
              {t(`warning.${warning.code}`, { defaultValue: t("warning.general") })}
            </Notice>
          ))}
      </Section>

      <BottomSheet open={signInOpen} onClose={() => setSignInOpen(false)} label={t("signIn.title")}>
        <div className="px-5 pt-3 pb-6">
          <SignIn onDone={() => setSignInOpen(false)} />
        </div>
      </BottomSheet>
    </StoreShell>
  );
}

function PayTile({ icon, label, selected, disabled, onClick }: { icon: ReactNode; label: string; selected: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl p-3 text-sm font-bold transition disabled:opacity-40 ${selected ? "bg-(--mr-primary) text-(--mr-on-primary) shadow" : "bg-(--mr-bg) ring-1 ring-(--mr-border)"}`}
    >
      {icon}
      {label}
    </button>
  );
}
