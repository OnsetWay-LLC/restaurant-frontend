import type {
  ReactNode,
} from "react";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";

import {
  Eye,
} from "lucide-react";

import type {
  LocalizedText,
  MenuBranding,
} from "../branding/branding.types";

import {
  cartReducer,
  cartTotals,
  defaultSelection,
  EMPTY_CART,
  pickedOptions,
  unitPrice,
} from "../cart/cart";

import {
  languageName,
  useMenuText,
} from "../i18n/use-menu-text";

import type {
  BranchMenuDto,
} from "../menu/branch-menu.types";

import {
  menuLanguageFor,
  pickText,
} from "../menu/localized";

import {
  buildMenuView,
} from "../menu/menu-model";

import type {
  SellableItem,
} from "../menu/menu-model";

import {
  formatMenuPrice,
  formatPriceDelta,
} from "../menu/money";

import {
  MenuThemeRoot,
} from "../shared/MenuThemeRoot";

import {
  mediaUrl,
  prefersReducedMotion,
} from "../shared/media";

import {
  CartBar,
  CartPanel,
  CartSheet,
  cartViewOf,
  CheckoutSheet,
} from "./CartFlow";

import type {
  CartView,
  CheckoutMode,
  JustAdded,
  OrderRequest,
  PlacedOrder,
} from "./CartFlow";

import {
  DigitalContext,
} from "./digital-context";

import type {
  DigitalContextValue,
} from "./digital-context";

import {
  flyToCart,
} from "./fly-to-cart";

import {
  ItemSheet,
} from "./ItemSheet";

import type {
  AddRequest,
} from "./ItemSheet";

import {
  MenuFooter,
} from "./MenuFooter";

import {
  searchSections,
  sectionsForBar,
} from "./digital-logic";

import {
  MenuBar,
} from "./MenuHeader";

import {
  DESIGN,
} from "../templates/registry";

import {
  Splash,
} from "./Splash";


import {
  contactFor,
} from "../shared/contact";


import {
  resolveLook,
} from "../branding/design-recipes";

import {
  coverPhoto,
  withSectionPhotos,
} from "../photos/menu-photos";

/*
 * ==========================================
 * THE QR MENU
 * ==========================================
 *
 * What a guest sees after scanning — and,
 * fed with the same props, the owner's live
 * preview. It fills its parent (a phone or a
 * preview frame) and scrolls inside itself.
 */
export interface DigitalMenuProps {
  branding: MenuBranding;
  menu: BranchMenuDto;

  /*
   * The guest's language; the menu opens in it
   * when it is one of the menu's languages.
   */
  language: string;

  /*
   * The guest switched the menu's language: the
   * host follows (its own texts around the menu
   * — sign in, search, allergies — speak the
   * same language).
   */
  onLanguageChange?: (language: string) => void;
  restaurantName: string | LocalizedText;
  mediaBase?: string;

  /*
   * Owner's preview: a small "orders aren't
   * sent" note, and pretend orders.
   */
  preview?: boolean;

  /*
   * Change it to replay the opening (the
   * owner's "play again").
   */
  introKey?: number;

  /*
   * A new value plays the dishes' entrance
   * again (the owner trying entrance styles).
   */
  entranceKey?: number;
  onPlaceOrder?: (order: OrderRequest) => Promise<PlacedOrder>;

  /*
   * What checkout asks (table QR, kiosk, or
   * everything for the owner's preview).
   */
  checkout?: CheckoutMode;
  className?: string;

  /*
   * The host keeps the cart (the online store:
   * a server cart priced by the server). Adding
   * goes to `onAdd` (resolve false when it
   * didn't go in); the same cart bar, sheet and
   * side panel show the host's priced lines;
   * "checkout" goes to the host (the built-in
   * checkout sheet stays closed).
   */
  hostCart?: HostCart;

  /*
   * A big touch screen (kiosk): everything a
   * size larger.
   */
  large?: boolean;

  /*
   * Shown under the sticky section bar (offers,
   * filters…), inside the menu's colors.
   */
  lead?: ReactNode;

  /*
   * A search the host controls (its own box);
   * the design's search box follows it too.
   */
  search?: string;
  onSearchChange?: (value: string) => void;

  /*
   * A way back out of the menu (the table QR's
   * start screen): a back button at the start
   * of the sticky bar.
   */
  onBack?: () => void;
}

/*
 * One line the guest added, without prices
 * (the host's server prices it).
 */
export interface HostCartLine {
  itemId: string;
  name: string;
  qty: number;
  options: { groupId: string; optionId: string }[];
}

export interface HostCart {
  count: number;

  /*
   * Already formatted by the host (from its
   * server quote), or null to show none.
   */
  total: string | null;
  view: CartView;
  onAdd: (line: HostCartLine) => Promise<boolean | void> | boolean | void;
  onQty: (key: string, qty: number) => void;
  onCheckout: () => void;
}

const pretendOrder = () =>
  new Promise<PlacedOrder>((resolve) =>
    window.setTimeout(() => resolve({ number: `${String.fromCharCode(65 + Math.floor(Math.random() * 6))}-${100 + Math.floor(Math.random() * 900)}` }), 900),
  );

export function DigitalMenu({
  branding: given,
  menu,
  language: readerLanguage,
  onLanguageChange,
  restaurantName,
  mediaBase,
  preview = false,
  introKey = 0,
  entranceKey = 0,
  onPlaceOrder = pretendOrder,
  checkout,
  className = "",
  hostCart,
  large = false,
  lead,
  search: hostSearch,
  onSearchChange,
  onBack,
}: DigitalMenuProps) {
  const branding = useMemo(() => ({ ...given, contact: contactFor(given.contact, "digital") }), [given]);
  const [language, setLanguage] = useState(() => menuLanguageFor(readerLanguage, menu.menu_languages));

  /*
   * A new reader language (or menu languages)
   * from outside resets the guest's switch.
   */
  const languageKey = `${readerLanguage}|${menu.menu_languages.join(",")}`;
  const [seenLanguageKey, setSeenLanguageKey] = useState(languageKey);

  if (seenLanguageKey !== languageKey) {
    setSeenLanguageKey(languageKey);
    setLanguage(menuLanguageFor(readerLanguage, menu.menu_languages));
  }

  const { t, ready } = useMenuText(language);
  const view = useMemo(() => withSectionPhotos(buildMenuView(menu, language), branding), [menu, language, branding]);
  const display = branding.digital;
  const ordering = display.orderingEnabled;

  const name =
    pickText(branding.texts.name, language, view.menuLanguages) ||
    (typeof restaurantName === "string" ? restaurantName : pickText(restaurantName, language, view.menuLanguages));
  const tagline = pickText(branding.texts.tagline, language, view.menuLanguages);
  const footerText = pickText(branding.texts.footer, language, view.menuLanguages);

  const [showIntro, setShowIntro] = useState(display.introAnimation);
  const [openItem, setOpenItem] = useState<SellableItem | null>(null);
  const [panel, setPanel] = useState<"none" | "cart" | "checkout">("none");
  const [cart, dispatch] = useReducer(cartReducer, EMPTY_CART);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [ownSearch, setOwnSearch] = useState("");
  const search = hostSearch ?? ownSearch;
  const setSearch = onSearchChange ?? setOwnSearch;

  const stage = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const barCart = useRef<HTMLButtonElement>(null);
  const heroBox = useRef<HTMLDivElement>(null);

  /*
   * The logo and name show once: in the top
   * of the menu, and in the sticky bar only
   * after that top has scrolled away.
   */
  const [heroInView, setHeroInView] = useState(true);
  const floatingCart = useRef<HTMLButtonElement>(null);
  const sidePanel = useRef<HTMLDivElement>(null);

  /*
   * "Play again" (new introKey) or turning
   * the opening on/off shows it again.
   */
  const introState = `${introKey}|${display.introAnimation}|${display.introStyle}`;
  const [seenIntroState, setSeenIntroState] = useState(introState);

  if (seenIntroState !== introState) {
    setSeenIntroState(introState);
    setShowIntro(display.introAnimation);
  }

  /*
   * Prices: the menu's currency, the guest's
   * language.
   */
  const price = useCallback((units: bigint | null) => formatMenuPrice(units, view.currency, language), [view.currency, language]);
  const delta = useCallback((units: bigint) => formatPriceDelta(units, view.currency, language), [view.currency, language]);

  // The landing spot that is on screen: the bar (phone), the side panel (wide), the top bar.
  const shown = <T extends HTMLElement>(element: T | null) => (element && element.getClientRects().length > 0 ? element : null);
  const cartTarget = () => shown(floatingCart.current) ?? shown(sidePanel.current) ?? barCart.current;
  const cartEffect = display.cartEffect;
  const [justAdded, setJustAdded] = useState<JustAdded | null>(null);

  // the "added" card leaves after a moment
  useEffect(() => {
    if (!justAdded) {
      return;
    }

    const timer = window.setTimeout(() => setJustAdded(null), 2300);

    return () => window.clearTimeout(timer);
  }, [justAdded]);

  const host = useRef(hostCart);

  useEffect(() => {
    host.current = hostCart;
  });

  const addToCart = useCallback(
    (request: AddRequest) => {
      const fly = () =>
        // after the cart bar has appeared (first item) — it's the landing spot
        requestAnimationFrame(() =>
          requestAnimationFrame(() =>
            void flyToCart(stage.current, request.source, cartTarget(), request.picture, cartEffect, request.item.name).then(() =>
              setJustAdded({ key: Date.now(), name: request.item.name, qty: request.qty, imageUrl: request.item.imageUrl, art: request.item.art }),
            ),
          ),
        );

      if (host.current) {
        const line: HostCartLine = {
          itemId: request.item.id,
          name: request.item.name,
          qty: request.qty,
          options: request.options.map((option) => ({ groupId: option.groupId, optionId: option.optionId })),
        };

        void Promise.resolve(host.current.onAdd(line)).then((added) => {
          if (added !== false) {
            fly();
          }
        });

        return;
      }

      dispatch({
        type: "add",
        line: {
          itemId: request.item.id,
          kind: request.item.kind,
          name: request.item.name,
          unitPrice: request.unitPrice,
          options: request.options,
          qty: request.qty,
          imageUrl: request.item.imageUrl,
          art: request.item.art,
        },
      });
      fly();
    },
    [cartEffect],
  );

  const quickAdd = useCallback(
    (item: SellableItem, source: HTMLElement | null) => {
      const selection = defaultSelection(item);
      const groups = item.kind === "item" ? item.groups : [];
      const unit = unitPrice(item, groups, selection);

      if (unit === null) {
        return;
      }

      const card = source?.closest("[data-mr-reveal]");
      const picture = (card?.querySelector("img, svg") as HTMLElement | null) ?? null;

      addToCart({ item, options: pickedOptions(groups, selection), unitPrice: unit, qty: 1, source, picture });
    },
    [addToCart],
  );

  const brand = useMemo(
    () => ({
      name,
      tagline,
      logoUrl: branding.logoUrl,
      logoDarkUrl: branding.logoDarkUrl,
      mark: branding.brandMark,
      placement: branding.logoPlacement,
      scale: branding.logoScale,
    }),
    [name, tagline, branding.logoUrl, branding.logoDarkUrl, branding.brandMark, branding.logoPlacement, branding.logoScale],
  );

  // the show-piece: first featured item, else the first item
  const cover = useMemo<SellableItem | null>(
    () => view.featured.find((entry) => entry.kind === "item") ?? view.sections[0]?.items[0] ?? null,
    [view],
  );

  const goToSection = useRef<(id: string) => void>(() => undefined);

    const context = useMemo<DigitalContextValue>(
    () => ({
      template: branding.template,
      display,
      language,
      currency: view.currency,
      t,
      mediaBase,
      price,
      delta,
      ordering,
      openItem: (item) => setOpenItem(item),
      quickAdd,
      brand,
      search,
      setSearch,
      hostSearchBox: onSearchChange !== undefined,
      goToSection: (id) => goToSection.current(id),
      cover,
      coverUrl: coverPhoto(branding, mediaBase),
      look: resolveLook(branding),
      sectionPhotos: view.sections.map((section) => mediaUrl(section.imageUrl, mediaBase)).filter((url): url is string => Boolean(url)),
    }),
    [display, language, view.currency, t, mediaBase, price, delta, ordering, quickAdd, brand, search, setSearch, onSearchChange, cover, branding, view.sections],
  );

  /*
   * Scroll spy: the chip of the section the
   * guest is reading lights up — the last
   * section whose top has passed the reading
   * line (a third down the screen).
   */
  useEffect(() => {
    const root = scroller.current;

    if (!root) {
      return;
    }

    let frame = 0;

    const update = () => {
      frame = 0;

      const line = root.scrollTop + Math.max(150, root.clientHeight * 0.3);
      let current: string | null = null;

      root.querySelectorAll<HTMLElement>("[data-section-id]").forEach((node) => {
        if (node.offsetTop <= line) {
          current = node.dataset.sectionId ?? null;
        }
      });

      setActiveId(current);
    };

    const onScroll = () => {
      if (!frame) {
        frame = requestAnimationFrame(update);
      }
    };

    root.addEventListener("scroll", onScroll, { passive: true });
    update();

    return () => {
      root.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [view, ready]);

  const entrance = display.entrance;

  /*
   * Cards come in as they come into view, the
   * way the owner chose (a new entranceKey
   * plays it again from the top).
   */
  useEffect(() => {
    const root = scroller.current;

    if (!root || typeof IntersectionObserver === "undefined" || prefersReducedMotion()) {
      return;
    }

    if (entrance === "none") {
      return;
    }

    const cards = root.querySelectorAll<HTMLElement>("[data-mr-reveal]");
    const observer = new IntersectionObserver(
      (entries) => {
        // cards arriving together come in one after another
        let order = 0;

        for (const entry of entries) {
          if (entry.isIntersecting) {
            const card = entry.target as HTMLElement;

            card.style.animationDelay = `${Math.min(order, 6) * 70}ms`;
            card.style.setProperty("--mr-side", order % 2 ? "-1" : "1");
            card.classList.remove("opacity-0");
            card.classList.add(`mr-in-${entrance}`);
            observer.unobserve(card);
            order += 1;
          }
        }
      },
      { root, rootMargin: "0px 0px -6% 0px" },
    );

    cards.forEach((card) => {
      card.classList.add("opacity-0");
      observer.observe(card);
    });

    return () => observer.disconnect();
  }, [view, ready, display.showImages, display.showDescriptions, branding.template, search, entrance, entranceKey]);

  useEffect(() => {
    const root = scroller.current;
    const hero = heroBox.current;

    if (!root || !hero || typeof IntersectionObserver === "undefined") {
      return;
    }

    // "gone" once less than the bar's height of it is left on screen
    const observer = new IntersectionObserver(([entry]) => setHeroInView(entry.isIntersecting), { root, rootMargin: "-64px 0px 0px 0px" });

    observer.observe(hero);

    return () => observer.disconnect();
  }, [ready, branding.template, branding.look]);

  const pickSection = (id: string) => {
    const root = scroller.current;
    const target =
      id === "first"
        ? root?.querySelector<HTMLElement>("[data-section-id]:not([data-section-id='mr-combos'])")
        : root?.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(id)}"]`);

    if (root && target) {
      root.scrollTo({ top: target.offsetTop - 104, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      setActiveId(target.dataset.sectionId ?? id);
    }
  };

  useEffect(() => {
    goToSection.current = pickSection;
  });

  const design = DESIGN;
  const sections = useMemo(() => searchSections(view.sections, search), [view.sections, search]);

  const otherLanguage = view.menuLanguages.length > 1 ? view.menuLanguages.find((code) => code !== language) ?? null : null;
  const count = hostCart ? hostCart.count : cartTotals(cart).count;
  const openCart = () => setPanel("cart");
  const cartView: CartView = hostCart ? hostCart.view : cartViewOf(cart, price);
  const cartTotal = hostCart ? hostCart.total : cartView.subtotal;
  const changeQty = (key: string, qty: number) => (hostCart ? hostCart.onQty(key, qty) : dispatch({ type: "setQty", key, qty }));
  const toCheckout = () => {
    if (hostCart) {
      setPanel("none");
      hostCart.onCheckout();
    } else {
      setPanel("checkout");
    }
  };

  return (
    <DigitalContext.Provider value={context}>
      <MenuThemeRoot ref={stage} branding={branding} medium="digital" language={language} dir={view.dir} className={`@container/mr relative isolate h-full overflow-hidden ${large ? "mr-large" : ""} ${className}`} style={large ? { zoom: 1.35 } : undefined}>
        {showIntro && ready && (
          <Splash
            key={`${introKey}-${display.introStyle}`}
            name={name}
            tagline={tagline}
            logoUrl={branding.logoUrl}
            mark={branding.brandMark}
            intro={display.introStyle}
            mediaBase={mediaBase}
            skipLabel={t("splash.skip")}
            onDone={() => setShowIntro(false)}
          />
        )}

        {/*
          One size system, by the menu's own width (never the window's,
          so the builder's phone preview stays a phone):
          - phone (< 40rem): the menu full width, a floating cart bar,
            sheets from the bottom
          - tablet (40–64rem): the same bar; the cart opens as a drawer
            from the side
          - laptop (≥ 64rem): the order panel stays open beside the menu
            (22rem; 26rem from 90rem)
          The menu column is its own container: card columns follow the
          room the dishes really get (2 → 3 → 4), and from 80rem the
          content stops growing and sits in the middle.
        */}
        <div className="flex h-full">
          <div ref={scroller} className="mr-scroll @container h-full min-w-0 flex-1 overflow-y-auto overscroll-contain">
            {ready && (
              <div className="relative isolate mx-auto min-h-full w-full max-w-[80rem]">
                {design.Backdrop && <design.Backdrop />}
                <div ref={heroBox}>
                  <design.Hero />
                </div>
                <MenuBar
                  showBrand={!heroInView}
                  ref={barCart}
                  sections={sectionsForBar(view.sections, view.combos.length ? t("combos.title") : null)}
                  activeId={activeId}
                  onPick={pickSection}
                  chip={design.chip}
                  Nav={design.Nav}
                  cartCount={count}
                  onOpenCart={openCart}
                  otherLanguage={otherLanguage ? { code: otherLanguage, label: languageName(otherLanguage) } : null}
                  onSwitchLanguage={() => {
                    if (!otherLanguage) return;

                    setLanguage(otherLanguage);
                    onLanguageChange?.(otherLanguage);
                  }}
                  onBack={onBack}
                />

                {preview && (
                  <p className="mx-4 mt-3 flex items-center @min-[40rem]:mx-auto @min-[40rem]:w-max justify-center gap-1.5 rounded-full bg-(--mr-primary-soft) px-3 py-1.5 text-xs font-semibold text-(--mr-primary-text)">
                    <Eye className="size-3.5" aria-hidden="true" />
                    {t("preview.banner")}
                  </p>
                )}

                {lead}

                <design.Lead featured={view.featured} combos={view.combos} />
                {sections.map((section, index) => (
                  <design.Section key={section.id} section={section} index={index} />
                ))}
                {search && sections.length === 0 && <p className="px-6 py-12 text-center text-(--mr-muted)">{t("search.empty", { query: search })}</p>}
                <MenuFooter contact={branding.contact} footerText={footerText} menuLanguages={view.menuLanguages} name={name} />
              </div>
            )}
          </div>
          {ordering && (
            <div ref={sidePanel} className="hidden h-full w-[22rem] shrink-0 @min-[64rem]:flex @min-[90rem]:w-[26rem]">
              <CartPanel view={cartView} onQty={changeQty} onCheckout={toCheckout} className="flex h-full w-full" />
            </div>
          )}
        </div>

        {ordering && <CartBar ref={floatingCart} count={count} total={cartTotal} added={justAdded} onOpen={openCart} className="@min-[64rem]:hidden" />}

        <ItemSheet
          stage={resolveLook(branding).sheet === "stage"}
          item={openItem}
          onClose={() => setOpenItem(null)}
          onAdd={(request) => {
            // where the button was, before the sheet goes
            const from = request.source instanceof HTMLElement ? request.source.getBoundingClientRect() : request.source;
            const picture = request.picture?.cloneNode(true) as HTMLElement | null;

            setOpenItem(null);
            window.setTimeout(() => addToCart({ ...request, source: from, picture }), 60);
          }}
        />

        <CartSheet side={!large} open={panel === "cart"} view={cartView} onQty={changeQty} onClose={() => setPanel("none")} onCheckout={toCheckout} />

        {!hostCart && (
          <>

            <CheckoutSheet
              open={panel === "checkout"}
              cart={cart}
              onClose={() => setPanel("none")}
              onBack={() => setPanel("cart")}
              mode={checkout}
              onPlace={onPlaceOrder}
              onDone={() => {
                dispatch({ type: "clear" });
                setPanel("none");
              }}
            />
          </>
        )}
      </MenuThemeRoot>
    </DigitalContext.Provider>
  );
}
