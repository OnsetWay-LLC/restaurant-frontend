import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Check,
  Search,
  ShieldAlert,
  Tag,
  UserRound,
  X,
} from "lucide-react";

import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  ALLERGENS,
  type HostCart,
} from "@onsetway/menu-renderer";

import {
  errorCode,
} from "../guest-api";

import {
  menuSource,
  pickNames,
} from "../guest-logic";

import {
  Message,
} from "../guest-ui";

import {
  OrderingMenu,
} from "../ordering/OrderingMenu";

import {
  cartForBranch,
  changeCart,
  useCart,
} from "./cart-store";

import {
  addLine,
  branches as loadBranches,
  changeLine,
  offers as loadOffers,
  removeLine,
} from "./store-api";

import {
  cartCount,
  entryBranch,
  issueView,
  lineModifiers,
  offerName,
  type Offer,
} from "./store-logic";

import {
  useStoreText,
} from "./store-text";

import {
  rememberBranch,
  useSession,
  useStoreLanguage,
  useStoreMenu,
  useStoreSeo,
} from "./store-hooks";

import {
  PageSkeleton,
} from "./store-ui";

const INTRO_KEY = "onsetway:store:intro";

/*
 * ==========================================
 * THE STORE — /order/:branchCode (C1 §3–§4)
 * ==========================================
 *
 * The restaurant's own menu (its template,
 * colors, fonts, logo) with ordering on: items
 * go to the server cart and the bar shows the
 * server's count and total. Over the menu: the
 * branch, the guest's account, a search, an
 * allergy filter (the server leaves those dishes
 * out) and today's offers. Combos aren't sold
 * online (§4), so they aren't shown here.
 */
export function Storefront() {
  const { branchCode = "" } = useParams();
  const navigate = useNavigate();
  const { t, menuT, language, problem, money } = useStoreText();
  const [exclude, setExclude] = useState<string[]>([]);
  // Where the printed QR hangs (door, flyer…): counted once, on the first load.
  const [search0] = useSearchParams();
  const [src] = useState(() => menuSource(search0.get("src")));
  const { menu, branding: base, failure } = useStoreMenu(branchCode, exclude, exclude.length ? null : src);
  const { cart } = useCart();
  const session = useSession();
  const [search, setSearch] = useState("");
  const [offerList, setOfferList] = useState<Offer[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [cartBusy, setCartBusy] = useState(false);

  /*
   * The branches taking online orders. A printed
   * QR may point at a branch whose online
   * ordering is off: the guest goes on in one
   * that takes orders (same menu, same prices;
   * the branch is picked again at the checkout).
   * None takes orders → the menu to look at
   * only.
   */
  const [online, setOnline] = useState<string[] | null>(null);

  useEffect(() => {
    let stop = false;

    loadBranches()
      .then((rows) => !stop && setOnline(rows.map((row) => row.code)))
      .catch(() => !stop && setOnline(null));

    return () => {
      stop = true;
    };
  }, []);

  useStoreSeo(menu, language);
  // the menu's own languages (menu branding), the first one to open with
  useStoreLanguage(menu?.menu.menu_languages);

  useEffect(() => {
    rememberBranch(branchCode);
    void cartForBranch(branchCode);

    let stop = false;

    loadOffers(branchCode)
      .then((rows) => !stop && setOfferList(rows))
      .catch(() => !stop && setOfferList([]));

    return () => {
      stop = true;
    };
  }, [branchCode]);

  useEffect(() => {
    if (!toast) return;

    const timer = window.setTimeout(() => setToast(null), 4000);

    return () => window.clearTimeout(timer);
  }, [toast]);

  // The opening animation plays once per visit, not every time the guest comes back from the cart.
  const [introSeen] = useState(() => {
    try {
      const seen = sessionStorage.getItem(INTRO_KEY) === "1";

      sessionStorage.setItem(INTRO_KEY, "1");

      return seen;
    } catch {
      return false;
    }
  });
  const sells = online === null || online.includes(branchCode);
  const branding = useMemo(() => ({ ...base, digital: { ...base.digital, orderingEnabled: sells, introAnimation: base.digital.introAnimation && !introSeen } }), [base, introSeen, sells]);
  const onlineMenu = useMemo(() => (menu ? { ...menu.menu, combos: [] } : null), [menu]);
  const quote = cart?.branchCode === branchCode ? cart.quote : null;
  const count = cartCount(quote);

  const currency = quote?.currency ?? menu?.branch.currency ?? "JOD";
  const fmt = (value: string) => money(value, currency);
  const issues = quote ? quote.issues.map((issue) => issueView(issue, quote, fmt)) : [];
  const cartNotice = issues.find((issue) => !issue.lineId);

  const hostCart: HostCart = {
    count,
    total: count && quote ? fmt(quote.total) : null,
    // The same cart sheet / side panel as the table and the kiosk, with the server's prices.
    view: {
      count,
      subtotal: quote ? fmt(quote.subtotal) : "",
      busy: cartBusy,
      checkoutLabel: t("store.toCheckout"),
      notice: cartNotice ? t(cartNotice.textKey, cartNotice.values) : null,
      lines: (quote?.lines ?? []).map((line) => {
        const problem = issues.find((issue) => issue.lineId === line.lineId);

        return {
          key: line.lineId,
          name: pickNames(line.names, language) || line.name,
          detail: line.modifiers.map((modifier) => modifier.name).join(" · "),
          price: fmt(line.lineTotal),
          qty: line.quantity,
          imageUrl: line.imageUrl,
          art: null,
          problem: problem ? t(problem.textKey, problem.values) : null,
          canIncrease: line.available,
        };
      }),
    },
    onQty: (lineId, quantity) => {
      setCartBusy(true);
      void changeCart(() => (quantity <= 0 ? removeLine(lineId, currency) : changeLine(lineId, { quantity }, currency)))
        .catch((error) => setToast(problem(error)))
        .finally(() => setCartBusy(false));
    },
    onCheckout: () => navigate(`/order/${encodeURIComponent(branchCode)}/cart`),
    onAdd: async (line) => {
      try {
        if (cart?.branchCode !== branchCode) await cartForBranch(branchCode);
        await changeCart(() => addLine({ item_id: line.itemId, quantity: line.qty, modifiers: lineModifiers(line.options) }, menu?.branch.currency));

        return true;
      } catch (error) {
        setToast(problem(error));

        return false;
      }
    },
  };

  const elsewhere = online && !sells ? entryBranch(online.map((code) => ({ code, name: code, address: null, distanceM: null, latitude: null, longitude: null })), null) : null;

  if (elsewhere) return <Navigate replace to={`/order/${encodeURIComponent(elsewhere)}${src ? `?src=${encodeURIComponent(src)}` : ""}`} />;

  if (failure && !menu) {
    const code = errorCode(failure);

    return (
      <Message
        title={code === "DRC_ONLINE_DISABLED" ? t("store.closedTitle") : t("store.cantOpen")}
        body={problem(failure)}
        action={<Link to="/order" className="mt-2 rounded-full bg-neutral-900 px-5 py-3 font-bold text-white">{t("store.pickBranch")}</Link>}
      />
    );
  }

  if (!menu || !onlineMenu) return <PageSkeleton />;

  const toggle = (allergen: string) => setExclude((list) => (list.includes(allergen) ? list.filter((entry) => entry !== allergen) : [...list, allergen].sort()));

  /*
   * The menu's own search box stays hidden (this one has the allergy
   * filter beside it). The branch, delivery or pickup and the address
   * are asked step by step at the checkout, not here.
   */
  const lead = (
    <div className="space-y-3 px-4 pt-4 @min-[60rem]:px-6">
      <div className="flex items-start justify-end gap-2">
        <Link to="/order/account" className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-(--mr-surface) px-3 text-sm font-semibold ring-1 ring-(--mr-border)">
          <UserRound aria-hidden="true" className="size-4" />
          <span className="max-w-24 truncate">{session?.kind === "customer" ? session.customer?.name || t("nav.account") : t("nav.signIn")}</span>
        </Link>
      </div>

      <div className="flex gap-2">
        <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-(--mr-r-btn) bg-(--mr-surface) px-4 ring-1 ring-(--mr-border)">
          <Search aria-hidden="true" className="size-5 shrink-0 text-(--mr-muted)" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("store.search")} aria-label={t("store.search")} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-(--mr-muted)" />
          {search && (
            <button type="button" onClick={() => setSearch("")} aria-label={t("store.clearSearch")} className="text-(--mr-muted)">
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
        </label>
        <button
          type="button"
          aria-expanded={filterOpen}
          onClick={() => setFilterOpen((value) => !value)}
          className={`flex h-12 shrink-0 items-center gap-1.5 rounded-(--mr-r-btn) px-3 text-sm font-semibold ring-1 ${exclude.length ? "bg-(--mr-primary) text-(--mr-on-primary) ring-transparent" : "bg-(--mr-surface) ring-(--mr-border)"}`}
        >
          <ShieldAlert aria-hidden="true" className="size-4" />
          {exclude.length ? t("store.allergyCount", { count: exclude.length }) : t("store.allergies")}
        </button>
      </div>

      {filterOpen && (
        <div className="space-y-2 rounded-(--mr-r) bg-(--mr-surface) p-3 ring-1 ring-(--mr-border)">
          <p className="text-sm font-semibold">{t("store.allergyHint")}</p>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((allergen) => {
              const on = exclude.includes(allergen);

              return (
                <button key={allergen} type="button" aria-pressed={on} onClick={() => toggle(allergen)} className={`inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-sm font-semibold ${on ? "bg-(--mr-primary) text-(--mr-on-primary)" : "ring-1 ring-(--mr-border)"}`}>
                  {on && <Check aria-hidden="true" className="size-3.5" />}
                  {menuT(`allergen.${allergen}`)}
                </button>
              );
            })}
          </div>
          {exclude.length > 0 && (
            <button type="button" onClick={() => setExclude([])} className="text-sm font-semibold text-(--mr-primary-text) underline">
              {t("store.allergyClear")}
            </button>
          )}
          <p className="text-xs text-(--mr-muted)">{t("store.allergyNote")}</p>
        </div>
      )}

      {!sells && <p role="status" className="rounded-2xl bg-(--mr-primary-soft) p-3 text-sm font-semibold text-(--mr-primary-text)">{t("store.viewOnly")}</p>}

      {menu.allergenDisclosure.notice && <p className="rounded-2xl bg-(--mr-primary-soft) p-3 text-xs text-(--mr-primary-text)">{menu.allergenDisclosure.notice}</p>}

      {offerList.length > 0 && (
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1" aria-label={t("store.offers")}>
          {offerList.map((offer) => (
            <div key={offer.code || offerName(offer, language)} className="flex w-64 shrink-0 snap-start items-start gap-3 rounded-(--mr-r) bg-(--mr-accent) p-3 text-(--mr-on-accent) shadow-sm">
              <Tag aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              <span className="min-w-0">
                <span className="block font-bold leading-tight">{offerName(offer, language)}</span>
                {offer.description && <span className="mt-0.5 line-clamp-2 block text-xs opacity-90">{offer.description}</span>}
                {offer.validTo && <span className="mt-1 block text-[0.7rem] opacity-80">{t("store.offerUntil", { date: new Date(offer.validTo).toLocaleDateString(language, { day: "numeric", month: "short" }) })}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="relative h-full">
      <OrderingMenu
        mode="online"
        branding={branding}
        menu={onlineMenu}
        restaurantName={menu.restaurant_name}
        hostCart={hostCart}
        lead={lead}
        search={search}
        onSearchChange={setSearch}
      />
      {toast && (
        <div role="alert" className="pointer-events-none absolute inset-x-0 bottom-24 z-50 flex justify-center px-4">
          <p className="max-w-md rounded-2xl bg-neutral-900/95 px-4 py-3 text-center text-sm font-semibold text-white shadow-lg">{toast}</p>
        </div>
      )}
    </div>
  );
}
