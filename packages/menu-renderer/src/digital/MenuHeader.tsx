import {
  forwardRef,
  useEffect,
  useRef,
} from "react";

import type {
  ComponentType,
} from "react";

import {
  Languages,
  ShoppingBag,
} from "lucide-react";

import {
  mediaUrl,
} from "../shared/media";

import {
  showsOf,
} from "../templates/kit-logic";

import type {
  NavProps,
} from "../templates/template-types";

import {
  useDigital,
} from "./digital-context";

/*
 * ==========================================
 * THE BAR THAT STAYS ON TOP
 * ==========================================
 *
 * The restaurant's mark (as the owner chose:
 * logo, name or both), the language switch,
 * the cart, and the section switcher that
 * follows the guest's scroll. The design
 * gives the switcher its look.
 */
export interface MenuBarProps {
  /*
   * The logo and name in the bar — only once
   * the top of the menu (which already shows
   * them) has scrolled away.
   */
  showBrand?: boolean;
  sections: NavProps["sections"];
  activeId: string | null;
  onPick: (id: string) => void;
  chip: (active: boolean) => string;
  Nav?: ComponentType<NavProps>;
  cartCount: number;
  onOpenCart: () => void;
  otherLanguage: { code: string; label: string } | null;
  onSwitchLanguage: () => void;
}

export const MenuBar = forwardRef<HTMLButtonElement, MenuBarProps>(function MenuBar(
  { showBrand = true, sections, activeId, onPick, chip, Nav, cartCount, onOpenCart, otherLanguage, onSwitchLanguage },
  cartRef,
) {
  const { t, mediaBase, ordering, brand } = useDigital();
  const strip = useRef<HTMLDivElement>(null);
  const logo = mediaUrl(brand.logoUrl, mediaBase);
  const shows = showsOf(brand.mark, Boolean(logo));

  /*
   * The active entry slides into view inside
   * its strip (the page itself doesn't move).
   */
  useEffect(() => {
    const box = strip.current;
    const scroller = box?.querySelector<HTMLElement>(".mr-scroll") ?? box;
    const entry = box?.querySelector<HTMLElement>(`[data-section="${activeId}"]`);

    if (!scroller || !entry) {
      return;
    }

    scroller.scrollTo({ left: entry.offsetLeft - scroller.clientWidth / 2 + entry.clientWidth / 2, behavior: "smooth" });
  }, [activeId]);

  return (
    <div className="sticky top-0 z-30 border-b border-(--mr-border) bg-(--mr-bg)/95 backdrop-blur-md">
      <div className="flex items-center gap-2 px-4 pt-2.5">
        <div
          aria-hidden={!showBrand}
          className={`flex min-w-0 flex-1 items-center gap-2 transition-all duration-300 ${showBrand ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-1 opacity-0"}`}
        >
          {shows.logo && (
            <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-(--mr-surface) ring-1 ring-(--mr-border)">
              <img src={logo!} alt={shows.name ? "" : brand.name} className="size-full object-contain p-1" />
            </span>
          )}
          <p className="min-w-0 flex-1 truncate font-bold" style={{ fontFamily: "var(--mr-font-brand)" }}>
            {shows.name ? brand.name : ""}
          </p>
        </div>

        {otherLanguage && (
          <button
            type="button"
            onClick={onSwitchLanguage}
            lang={otherLanguage.code}
            aria-label={`${t("header.language")}: ${otherLanguage.label}`}
            className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ring-1 ring-(--mr-border) hover:bg-(--mr-primary-soft)"
          >
            <Languages className="size-4" aria-hidden="true" />
            {otherLanguage.label}
          </button>
        )}

        {ordering && (
          <button
            ref={cartRef}
            type="button"
            onClick={onOpenCart}
            aria-label={t("header.openCart")}
            className="relative flex size-9 items-center justify-center rounded-full bg-(--mr-primary) text-(--mr-on-primary)"
          >
            <ShoppingBag className="size-[1.1rem]" aria-hidden="true" />
            {cartCount > 0 && (
              <span className="absolute -end-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-(--mr-accent) px-1 text-[0.7rem] leading-5 font-bold text-(--mr-on-accent) ring-2 ring-(--mr-bg)">
                {cartCount}
              </span>
            )}
          </button>
        )}
      </div>

      <nav ref={strip} aria-label={t("header.categories")}>
        {Nav ? (
          <Nav sections={sections} activeId={activeId} onPick={onPick} />
        ) : (
          <div className="mr-scroll flex gap-1.5 overflow-x-auto px-3 py-2.5">
            {sections.map((entry) => {
              const active = entry.id === activeId;

              return (
                <button
                  key={entry.id}
                  type="button"
                  data-section={entry.id}
                  aria-current={active ? "true" : undefined}
                  onClick={() => onPick(entry.id)}
                  className={chip(active)}
                >
                  {entry.name}
                </button>
              );
            })}
          </div>
        )}
      </nav>
    </div>
  );
});
