import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  Banknote,
  Bike,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  ExternalLink,
  Store,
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
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  googleMapsUrlOf,
} from "@onsetway/ui/map-link";

import {
  BottomSheet,
  mediaUrl,
  pickText,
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
  lastPlace,
  locate,
} from "./geo";

import {
  cartForBranch,
  changeCart,
  checkoutKeeper,
  reloadCart,
  setCart,
  useCart,
} from "./cart-store";

import {
  cardProblems,
  EMPTY_CARD,
  getPaymentToken,
  onlinePaymentReady,
  tokenFor,
  type CardInput,
} from "./payment-gateway";

import {
  BankSimulator,
  CardForm,
} from "./CardPayment";

import {
  SignIn,
} from "./SignIn";

import {
  addAddress,
  addFavorite,
  branches as loadBranches,
  coverage as loadCoverage,
  nearestBranches,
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
  checkoutSteps,
  currentStep,
  readyMinutes,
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
  type BranchCard,
  type Cart,
  type CartAddress,
  type CheckoutStep,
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

const GUEST_KEY = "onsetway:store:guest";

function visitText(field: "name" | "phone"): string {
  try {
    const value = (JSON.parse(sessionStorage.getItem(GUEST_KEY) ?? "{}") as Record<string, unknown>)[field];

    return typeof value === "string" ? value.slice(0, field === "name" ? 100 : 20) : "";
  } catch {
    return "";
  }
}

function keepVisitText(field: "name" | "phone", value: string) {
  try {
    const box = JSON.parse(sessionStorage.getItem(GUEST_KEY) ?? "{}") as Record<string, unknown>;

    sessionStorage.setItem(GUEST_KEY, JSON.stringify({ ...box, [field]: value }));
  } catch {
    // private mode: asked again after a reload
  }
}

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
  const { t, menuT, language, dir, problem, money } = useStoreText();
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
  // kept for the visit (a reload on the last step keeps them)
  const [guestName, setGuestName] = useState(() => visitText("name"));
  const [guestPhone, setGuestPhone] = useState(() => visitText("phone"));

  useEffect(() => {
    keepVisitText("name", guestName);
    keepVisitText("phone", guestPhone);
  }, [guestName, guestPhone]);
  const [ack, setAck] = useState(false);
  const [picked, setPicked] = useState<"cod" | "online" | null>(null);
  // mock mode: the test card form, then the bank simulator decides
  const [card, setCard] = useState<CardInput>(EMPTY_CARD);
  const [bank, setBank] = useState<((answer: "approve" | "decline" | "cancel") => void) | null>(null);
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

  /*
   * A delivery's branch comes from the address:
   * once the server says this branch doesn't
   * reach it, ask which branch does (no
   * branch_code) and move the cart there by
   * itself (same prices everywhere). None does →
   * say so, with pickup from the nearest.
   */
  const point = ours?.address ?? (ours?.addressId ? saved?.find((row) => row.id === ours.addressId) : null) ?? null;
  const outOfZone = quote?.issues.some((issue) => issue.code === "DRC_ADDRESS_OUT_OF_ZONE") ?? false;
  const [noCover, setNoCover] = useState<{ pickup: BranchCard | null } | null>(null);
  const pointLat = point?.latitude;
  const pointLng = point?.longitude;
  const location = useLocation();
  const movedTo = (location.state as { movedTo?: unknown } | null)?.movedTo;

  // Another branch (same prices): the cart follows, on the step asked for.
  const moveTo = async (code: string, toStep: CheckoutStep, change: CartChange = {}, name?: string) => {
    setBusy(true);

    try {
      await changeCart(() => updateCart({ ...change, branch_code: code }, currency));
      navigate(`/order/${encodeURIComponent(code)}/cart?step=${toStep}`, { state: name ? { movedTo: name } : null });
    } catch (error) {
      setNotice({ tone: "error", text: problem(error) });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!outOfZone || pointLat === undefined || pointLng === undefined) {
      setNoCover(null);

      return;
    }

    let stop = false;

    Promise.all([loadCoverage(pointLat, pointLng), loadBranches().catch(() => [])])
      .then(([cover, rows]) => {
        if (stop) return;

        const code = cover.covered && cover.branch ? cover.branch.code : null;

        if (code && code !== branchCode) {
          void moveTo(code, "address", {}, [...cover.branches, ...rows].find((row) => row.code === code)?.name ?? code);

          return;
        }

        setNoCover({ pickup: cover.pickup });
      })
      .catch(() => !stop && setNoCover({ pickup: null }));

    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outOfZone, pointLat, pointLng, branchCode]);

  /*
   * The branches selling online (the first step
   * when there are several), nearest first once
   * the device's place is known.
   */
  const [branchList, setBranchList] = useState<BranchCard[] | null>(null);

  useEffect(() => {
    let stop = false;
    const near = lastPlace();

    (near ? nearestBranches(near.latitude, near.longitude).then((answer) => (answer.branches.length ? answer.branches : loadBranches())) : loadBranches())
      .then((rows) => !stop && setBranchList(rows))
      .catch(() => !stop && setBranchList([]));

    return () => {
      stop = true;
    };
  }, []);

  const [locating, setLocating] = useState(false);

  const sortByMe = async () => {
    setLocating(true);

    try {
      const place = await locate();
      const near = await nearestBranches(place.latitude, place.longitude);

      if (near.branches.length) setBranchList(near.branches);
    } catch (failure) {
      setNotice({ tone: "warn", text: t(`address.locate.${failure === "insecure" || failure === "unsupported" || failure === "unavailable" ? failure : "denied"}`) });
    } finally {
      setLocating(false);
    }
  };

  const [params, setParams] = useSearchParams();
  const steps = checkoutSteps({ branchCount: branchList?.length ?? 0, typeCount: types.length, orderType, isGuest });
  const step = currentStep(steps, params.get("step"));
  const stepIndex = steps.indexOf(step);
  const stepUrl = (target: CheckoutStep) => `/order/${encodeURIComponent(branchCode)}/cart${target === steps[0] ? "" : `?step=${target}`}`;
  const goTo = (target: CheckoutStep) => {
    setNotice(null);
    setParams(target === steps[0] ? {} : { step: target });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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

  const saveAddress = async (address: CartAddress): Promise<Cart | null> => {
    setAddressBusy(true);
    setAddressError(null);

    try {
      let next: Cart;

      if (isGuest) {
        next = await changeCart(() => updateCart({ address }, currency));
      } else {
        const made = (await addAddress(address)) as { id?: unknown } | null;
        const rows = await myAddresses();
        const id = typeof made?.id === "string" ? made.id : rows[rows.length - 1]?.id;

        setSaved(rows);
        next = await changeCart(() => updateCart(id ? { address_id: id } : { address }, currency));
      }

      setAddingAddress(false);

      return next;
    } catch (error) {
      setAddressError(problem(error));

      return null;
    } finally {
      setAddressBusy(false);
    }
  };

  // the address form's own state (its fields live in the form; "Next" sends it)
  const [addressReady, setAddressReady] = useState(false);

  const place = async () => {
    if (!ours || !quote || blockers.length || placing) return;

    setPlacing(true);
    setNotice(null);

    try {
      let token: string | null = null;

      if (method === "online" && onlinePaymentReady()) {
        // the bank simulator stands in for the bank's own check
        const answer = await new Promise<"approve" | "decline" | "cancel">((resolve) => setBank(() => resolve));

        setBank(null);

        if (answer === "cancel") {
          setNotice({ tone: "warn", text: t("pay.cancelled") });

          return;
        }

        token = tokenFor(answer);
      } else if (method === "online") {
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
          // a new try is a new payment: the server keeps the declined one under the old key
          checkoutKeeper.cartChanged();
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

  if (!menu || (!cart && !cartError) || branchList === null) return <PageSkeleton />;

  if (!ours || !quote) {
    return (
      <StoreShell languages={menu?.menu.menu_languages} branding={branding} name={menu.restaurant_name} title={t("checkout.title")} back={`/order/${encodeURIComponent(branchCode)}`}>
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
      <StoreShell languages={menu?.menu.menu_languages} branding={branding} name={menu.restaurant_name} title={t("checkout.title")} back={`/order/${encodeURIComponent(branchCode)}`}>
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

  /*
   * May the guest go on from this step? (The
   * last step: nothing may block the order.)
   */
  const stepDone: Record<CheckoutStep, boolean> = {
    branch: true,
    type: Boolean(orderType) && !areaIssues("order_type").length,
    address: hasAddress && !addingAddress && !areaIssues("address").length,
    contact: menu.branch.guestCheckout && Boolean(guestName.trim()) && PHONE_RE.test(guestPhone.trim()),
    review: blockers.length === 0,
  };
  const nextStep = steps[stepIndex + 1] ?? null;
  const cardMissing = method === "online" && onlinePaymentReady() && cardProblems(card).length > 0;
  const addressFormOpen = step === "address" && orderType === "delivery" && (addingAddress || (!hasAddress && !saved?.length));
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;
  const ready = readyMinutes({ orderType, prepMinutes: menu.branch.minPrepMinutes, deliveryMinutes: quote.delivery?.etaMinutes ?? null, scheduled: Boolean(scheduled) });

  const footer =
    step !== "review" && nextStep ? (
      <div className="mx-auto w-full max-w-xl space-y-2">
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        {addressFormOpen ? (!addressReady && <p className="text-center text-sm text-(--mr-muted)">{t("steps.address.needed")}</p>) : !stepDone[step] && <p className="text-center text-sm text-(--mr-muted)">{t(`steps.${step}.needed`)}</p>}
        {addressFormOpen ? (
          <button type="submit" form="checkout-address" disabled={!addressReady || addressBusy || busy} className={primaryClass}>
            {addressBusy && <Loader2 aria-hidden="true" className="size-5 animate-spin" />}
            <span>{t("steps.next")}</span>
            <span className="text-base font-semibold opacity-90">· {t(`steps.${nextStep}.short`)}</span>
            <Forward aria-hidden="true" className="size-5" />
          </button>
        ) : (
        <button type="button" disabled={!stepDone[step] || busy} onClick={() => goTo(nextStep)} className={primaryClass}>
          <span>{t("steps.next")}</span>
          <span className="text-base font-semibold opacity-90">· {t(`steps.${nextStep}.short`)}</span>
          <Forward aria-hidden="true" className="size-5" />
        </button>
        )}
        <p className="text-center text-xs text-(--mr-muted) tabular-nums">{t("steps.cartLine", { count, total: fmt(quote.total) })}</p>
      </div>
    ) : (
      <div className="mx-auto w-full max-w-xl space-y-2">
        {priceChanged && <Notice tone="warn">{t("checkout.priceChanged", { total: fmt(quote.total) })}</Notice>}
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        {!notice && !priceChanged && firstBlocker && <p className="text-center text-sm text-(--mr-muted)">{t(firstBlocker)}</p>}
        {!notice && !priceChanged && !firstBlocker && cardMissing && <p className="text-center text-sm text-(--mr-muted)">{t("card.needed")}</p>}
        <button type="button" disabled={blockers.length > 0 || cardMissing || placing || busy} onClick={() => void place()} className={primaryClass}>
          {placing && <Loader2 aria-hidden="true" className="size-5 animate-spin" />}
          <span>{priceChanged ? t("checkout.confirmNew") : method === "online" ? t("checkout.payNow") : t("checkout.place")}</span>
          <span className="tabular-nums" style={{ fontFamily: "var(--mr-font-price)" }}>· {fmt(quote.total)}</span>
        </button>
      </div>
    );

  const backUrl = stepIndex > 0 ? stepUrl(steps[stepIndex - 1]) : `/order/${encodeURIComponent(branchCode)}`;
  const branchMap = menu.branch.latitude !== null && menu.branch.longitude !== null ? googleMapsUrlOf({ latitude: menu.branch.latitude, longitude: menu.branch.longitude }) : null;
  const deliveryAddress = ours.address ?? (ours.addressId ? saved?.find((row) => row.id === ours.addressId) ?? null : null);
  const distance = (meters: number | null) => (meters === null ? null : meters < 1000 ? t("branch.meters", { count: Math.round(meters) }) : t("branch.km", { value: (meters / 1000).toFixed(1) }));

  return (
    <StoreShell languages={menu?.menu.menu_languages} branding={branding} name={menu.restaurant_name} title={t("checkout.title")} back={backUrl} footer={footer}>
      {/* ---------- where am I ---------- */}
      <div className="space-y-2">
        <p className="text-sm font-semibold text-(--mr-muted)">{t("steps.of", { step: stepIndex + 1, count: steps.length })}</p>
        <ol className="flex gap-1.5">
          {steps.map((entry, index) => (
            <li key={entry} aria-current={entry === step ? "step" : undefined} className={`h-1.5 flex-1 rounded-full ${index <= stepIndex ? "bg-(--mr-primary)" : "bg-(--mr-border)"}`}>
              <span className="sr-only">{t(`steps.${entry}.short`)}</span>
            </li>
          ))}
        </ol>
        <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t(`steps.${step}.title`)}</h1>
      </div>

      {/* ---------- which branch ---------- */}
      {step === "branch" && (
        <div className="space-y-2" role="radiogroup" aria-label={t("steps.branch.title")}>
          {branchList.map((row) => {
            const on = row.code === branchCode;

            return (
              <button
                key={row.code}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={busy}
                onClick={() => (on ? goTo(nextStep ?? "review") : void moveTo(row.code, nextStep ?? "review"))}
                className={`flex min-h-16 w-full items-center gap-3 rounded-2xl p-3 text-start transition ${on ? "bg-(--mr-primary-soft) ring-2 ring-(--mr-primary)" : "bg-(--mr-surface) ring-1 ring-(--mr-border) hover:ring-(--mr-primary)"}`}
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-(--mr-primary-soft) text-(--mr-primary-text)">
                  <Store aria-hidden="true" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{row.name}</span>
                  {(row.address || row.distanceM !== null) && <span className="block text-sm text-(--mr-muted)">{[distance(row.distanceM), row.address].filter(Boolean).join(" · ")}</span>}
                </span>
                {on && <Check aria-hidden="true" className="size-5 shrink-0 text-(--mr-primary-text)" />}
              </button>
            );
          })}
          <button type="button" disabled={locating} onClick={() => void sortByMe()} className={softClass}>
            {locating ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Crosshair aria-hidden="true" className="size-4" />}
            {t("steps.branch.nearMe")}
          </button>
          <p className="text-xs text-(--mr-muted)">{t("steps.branch.samePrices")}</p>
        </div>
      )}

      {/* ---------- the order at a glance (last step) ---------- */}
      {step === "review" && (
        <Section title={t("steps.review.summary")}>
          <dl className="space-y-2 text-sm">
            <div className="flex items-start gap-3">
              <dt className="flex w-24 shrink-0 items-center gap-1.5 text-(--mr-muted)"><Store aria-hidden="true" className="size-4" />{t("steps.review.from")}</dt>
              <dd className="min-w-0 flex-1 font-semibold">{menu.branch.name}</dd>
              {steps.includes("branch") && <button type="button" onClick={() => goTo("branch")} className="text-xs font-semibold text-(--mr-primary-text) underline">{t("steps.edit")}</button>}
            </div>
            <div className="flex items-start gap-3">
              <dt className="flex w-24 shrink-0 items-center gap-1.5 text-(--mr-muted)">{orderType === "delivery" ? <Bike aria-hidden="true" className="size-4" /> : <ShoppingBag aria-hidden="true" className="size-4" />}{t("steps.review.how")}</dt>
              <dd className="min-w-0 flex-1 font-semibold">
                {orderType ? t(`type.${orderType}`) : "—"}
                {orderType === "delivery" && deliveryAddress && <span className="block font-normal text-(--mr-muted)">{addressText(deliveryAddress)}</span>}
              </dd>
              {(steps.includes("type") || steps.includes("address")) && (
                <button type="button" onClick={() => goTo(orderType === "delivery" && steps.includes("address") ? "address" : "type")} className="text-xs font-semibold text-(--mr-primary-text) underline">{t("steps.edit")}</button>
              )}
            </div>
            {isGuest && guestName.trim() && (
              <div className="flex items-start gap-3">
                <dt className="w-24 shrink-0 text-(--mr-muted)">{t("steps.review.who")}</dt>
                <dd className="min-w-0 flex-1 font-semibold">{guestName.trim()} · <bdi dir="ltr">{guestPhone.trim()}</bdi></dd>
                <button type="button" onClick={() => goTo("contact")} className="text-xs font-semibold text-(--mr-primary-text) underline">{t("steps.edit")}</button>
              </div>
            )}
          </dl>
          {ready && (
            <p className="flex items-center gap-2 rounded-2xl bg-(--mr-primary-soft) p-3 font-bold text-(--mr-primary-text)">
              <Clock aria-hidden="true" className="size-5 shrink-0" />
              {t(orderType === "delivery" ? "steps.review.etaDelivery" : "steps.review.etaPickup", { minutes: ready })}
            </p>
          )}
        </Section>
      )}

      {/* ---------- the lines ---------- */}
            {step === "review" && (
        <>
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

        </>
      )}
      {/* ---------- how ---------- */}
      {step === "type" && (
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
        {orderType === "pickup" && (
          <p className="text-sm text-(--mr-muted)">
            {t("type.pickupHint", { branch: menu.branch.name })}{" "}
            {branchMap && (
              <a href={branchMap} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-(--mr-primary-text) underline">
                {t("steps.type.openMap")}
                <ExternalLink aria-hidden="true" className="size-3.5" />
              </a>
            )}
          </p>
        )}
        {orderType === "dine_in" && <p className="text-sm text-(--mr-muted)">{t("type.dineInHint")}</p>}
      </Section>
      )}

      {/* ---------- where ---------- */}
      {step === "address" && orderType === "delivery" && (
        <Section title={t("address.title")}>
          {addingAddress || (!hasAddress && !saved?.length) ? (
            <AddressForm
              initial={isGuest ? ours.address : null}
              busy={addressBusy}
              error={addressError}
              submitLabel={t("address.deliverHere")}
              formId="checkout-address"
              hideSubmit
              onReadyChange={setAddressReady}
              onSubmit={(address) =>
                void saveAddress(address).then((next) => {
                  const fine = next && !next.quote.issues.some((issue) => issueView(issue, next.quote, fmt).area === "address");

                  if (fine && nextStep) goTo(nextStep);
                })
              }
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
          {typeof movedTo === "string" && !areaIssues("address").length && <Notice tone="ok">{t("steps.address.movedTo", { name: movedTo })}</Notice>}
          {areaIssues("address").map((issue) => {
            // nothing reaches this address: pickup from the nearest branch instead
            const pickup = noCover?.pickup ?? null;
            const pickupHere = !pickup || pickup.code === branchCode;

            return (
              <Notice
                key={issue.key}
                tone="error"
                action={
                  (pickup && !pickupHere) || menu.branch.accepts.pickup ? (
                    <button
                      type="button"
                      disabled={busy}
                      className={softClass}
                      onClick={() => void (pickupHere ? run({ order_type: "pickup" }) : moveTo(pickup.code, "contact", { order_type: "pickup" }, pickup.name))}
                    >
                      <ShoppingBag aria-hidden="true" className="size-4" />
                      {pickup ? t("branch.pickupFrom", { name: pickup.name }) : t("address.tryPickup")}
                    </button>
                  ) : undefined
                }
              >
                {noCover ? t("steps.address.noBranch") : say(issue)}
              </Notice>
            );
          })}
          {isGuest && <p className="text-xs text-(--mr-muted)">
            {t("address.guestHint")}{" "}
            <button type="button" onClick={() => setSignInOpen(true)} className="font-semibold text-(--mr-primary-text) underline">{t("nav.signIn")}</button>
          </p>}
        </Section>
      )}

      {/* ---------- when ---------- */}
      {step === "review" && (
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
      )}

      {/* ---------- coupon and notes ---------- */}
      {step === "review" && (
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
      )}

      {/* ---------- who (a guest) ---------- */}
      {step === "contact" && isGuest && (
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
      {step === "review" && needsAck && (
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
      {step === "review" && (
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
        {method === "online" && (onlinePaymentReady() ? <CardForm card={card} onChange={setCard} /> : <p className="text-xs text-(--mr-muted)">{t("pay.onlineHint")}</p>)}
      </Section>
      )}

      {/* ---------- totals ---------- */}
      {step === "review" && (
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
      )}

      {bank && <BankSimulator amount={fmt(quote.total)} merchant={pickText(branding.texts.name, language, [language, "ar", "en"]) || menu.restaurant_name || menu.branch.name} card={card} onAnswer={bank} />}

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
