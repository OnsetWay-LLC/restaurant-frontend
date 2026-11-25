import {
  forwardRef,
  useEffect,
  useRef,
  useState,
} from "react";

import type {
  ComponentType,
  RefObject,
} from "react";

import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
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

  /*
   * A way back out of the menu (the table QR's
   * start screen), at the start of the bar.
   */
  onBack?: () => void;
}

/*
 * Which ends of the section strip still hide
 * entries (RTL-aware: "start" is the reading
 * start, whatever the scroll sign).
 */
function useStripEnds(box: RefObject<HTMLDivElement | null>, count: number) {
  const [ends, setEnds] = useState({ start: false, end: false });

  useEffect(() => {
    const scroller = box.current?.querySelector<HTMLElement>(".mr-scroll");

    if (!scroller) {
      return;
    }

    const measure = () => {
      const room = scroller.scrollWidth - scroller.clientWidth;
      const moved = Math.abs(scroller.scrollLeft);
      const next = { start: room > 2 && moved > 2, end: room > 2 && moved < room - 2 };

      setEnds((now) => (now.start === next.start && now.end === next.end ? now : next));
    };

    measure();
    scroller.addEventListener("scroll", measure, { passive: true });

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);

    observer?.observe(scroller);

    return () => {
      scroller.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [box, count]);

  return ends;
}

export const MenuBar = forwardRef<HTMLButtonElement, MenuBarProps>(function MenuBar(
  { showBrand = true, sections, activeId, onPick, chip, Nav, cartCount, onOpenCart, otherLanguage, onSwitchLanguage, onBack },
  cartRef,
) {
  const { t, mediaBase, ordering, brand } = useDigital();
  const strip = useRef<HTMLDivElement>(null);
  const ends = useStripEnds(strip, sections.length);

  // "next" moves toward the reading end: left in Arabic, right in English
  const slide = (toward: 1 | -1) => {
    const scroller = strip.current?.querySelector<HTMLElement>(".mr-scroll");

    if (!scroller) {
      return;
    }

    const rtl = getComputedStyle(scroller).direction === "rtl";

    scroller.scrollBy({ left: toward * (rtl ? -1 : 1) * scroller.clientWidth * 0.7, behavior: "smooth" });
  };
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
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t("header.back")}
            className="-ms-1.5 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-(--mr-primary-soft)"
          >
            <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
          </button>
        )}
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
            className="relative flex size-9 items-center justify-center rounded-full bg-(--mr-primary) text-(--mr-on-primary) @min-[64rem]/mr:hidden"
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

      {/*
        Wide: the strip sits in the middle when it fits; when it
        doesn't, arrows at its ends move it (phones just swipe).
      */}
      <nav ref={strip} aria-label={t("header.categories")} className="relative @min-[60rem]:*:justify-center-safe">
        {ends.start && (
          <button
            type="button"
            onClick={() => slide(-1)}
            aria-label={t("header.prevSections")}
            className="absolute inset-y-0 start-0 z-10 hidden w-12 items-center justify-start bg-linear-to-r from-(--mr-bg) from-50% to-transparent ps-1.5 @min-[40rem]:flex rtl:bg-linear-to-l"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-(--mr-surface) shadow ring-1 ring-(--mr-border)">
              <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
            </span>
          </button>
        )}
        {ends.end && (
          <button
            type="button"
            onClick={() => slide(1)}
            aria-label={t("header.nextSections")}
            className="absolute inset-y-0 end-0 z-10 hidden w-12 items-center justify-end bg-linear-to-l from-(--mr-bg) from-50% to-transparent pe-1.5 @min-[40rem]:flex rtl:bg-linear-to-r"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-(--mr-surface) shadow ring-1 ring-(--mr-border)">
              <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />
            </span>
          </button>
        )}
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
