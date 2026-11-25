import {
  ArrowRight,
  ChevronRight,
  Search,
  X,
} from "lucide-react";

import {
  useDigital,
} from "../../digital/digital-context";

import {
  heroAlign,
} from "../../shared/brand-layout";

import {
  Brand,
  Sprig,
  Swoosh,
  Torn,
  Wave,
} from "../kit";

import {
  accent,
  sectionFont,
  TINTS,
} from "../kit-logic";

/*
 * ==========================================
 * TOP OF THE MENU — TEN HEROES
 * ==========================================
 *
 * wave      color band ending in a wave
 * board     café board: centred, sprigs
 * app       ordering app: name + search
 * cinema    full cover photo fading into the page
 * soft      soft tints and torn paper
 * curve     color band with a big S-curve
 * promo     brand row and a promo banner with the cover
 * minimal   five-star: name, rules, space
 * mosaic    photo collage of the kitchens
 * ornament  framed like a Levantine tile
 *
 * Wide (the menu column ≥ 60rem): every hero
 * gets compact — the brand and its action on
 * one row, short bands and banners — so the
 * dishes start in the first screen.
 */

function Explore({ className = "" }: { className?: string }) {
  const { t, goToSection } = useDigital();

  return (
    <button
      type="button"
      onClick={() => goToSection("first")}
      className={`inline-flex items-center gap-1.5 rounded-(--mr-r-btn) px-5 py-2.5 text-sm font-bold shadow-lg transition active:scale-95 ${className}`}
    >
      {t("hero.explore")}
      <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />
    </button>
  );
}

function Tagline({ className = "", handwritten = false }: { className?: string; handwritten?: boolean }) {
  const { brand } = useDigital();

  if (!brand.tagline) {
    return null;
  }

  return (
    <p className={className} style={{ ...(handwritten ? accent : {}), ...heroAlign(brand.placement) }}>
      {brand.tagline}
    </p>
  );
}

function SearchBox({ className = "" }: { className?: string }) {
  const { t, search, setSearch, hostSearchBox } = useDigital();

  // the host (online store) shows its own box: only one search on the page
  if (hostSearchBox) {
    return null;
  }

  return (
    <label className={`flex h-12 items-center gap-2 rounded-(--mr-r-btn) bg-(--mr-surface) px-4 text-(--mr-text) shadow-inner ${className}`}>
      <Search className="size-5 shrink-0 text-(--mr-muted)" aria-hidden="true" />
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t("search.placeholder")}
        aria-label={t("search.placeholder")}
        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-(--mr-muted)"
      />
      {search && (
        <button type="button" onClick={() => setSearch("")} aria-label={t("item.close")} className="text-(--mr-muted)">
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </label>
  );
}

function WaveHero() {
  const { brand } = useDigital();

  return (
    <header className="relative overflow-hidden bg-(--mr-primary) text-(--mr-on-primary)">
      <div aria-hidden="true" className="absolute -end-16 -top-20 size-64 rounded-full border-[28px] border-(--mr-on-primary) opacity-[0.07]" />
      <div className="relative px-6 pt-10 pb-4 @min-[60rem]:flex @min-[60rem]:items-center @min-[60rem]:gap-6 @min-[60rem]:pt-6 @min-[60rem]:pb-2" style={heroAlign(brand.placement)}>
        <div className="min-w-0 @min-[60rem]:flex-1">
          <Brand onDark className="flex flex-col items-start gap-3 @min-[60rem]:flex-row @min-[60rem]:items-center" logoClass="size-16 ring-4 ring-(--mr-on-primary)/20" nameClass="text-[2.5rem] leading-[1.05] @min-[60rem]:text-[2rem]" />
          <Tagline className="mt-2 max-w-[17rem] text-sm opacity-85 @min-[60rem]:max-w-xl" />
        </div>
        <Explore className="mt-5 shrink-0 bg-(--mr-accent) text-(--mr-on-accent) @min-[60rem]:mt-0" />
      </div>
      <Wave fill="var(--mr-bg)" className="relative -mb-px h-10 @min-[60rem]:h-6" />
    </header>
  );
}

function BoardHero() {
  return (
    <header className="relative overflow-hidden bg-(--mr-primary) px-6 pt-12 pb-10 text-center text-(--mr-on-primary) @min-[60rem]:pt-7 @min-[60rem]:pb-6">
      <Sprig className="absolute -start-3 bottom-0 h-40 w-24 text-(--mr-accent) opacity-60" />
      <Sprig className="absolute -end-4 top-2 h-32 w-20 -scale-x-100 text-(--mr-accent) opacity-40" />
      <div className="relative flex flex-col items-center">
        <span aria-hidden="true" className="mb-3 h-px w-10 bg-(--mr-accent)" />
        <Brand onDark className="flex flex-col items-center gap-3 @min-[60rem]:flex-row" logoClass="size-20 @min-[60rem]:size-14" nameClass="text-[2.3rem] leading-tight tracking-[0.06em] uppercase" />
        <Tagline handwritten className="mt-2 text-2xl text-(--mr-accent)" />
        <span aria-hidden="true" className="mt-4 h-px w-10 bg-(--mr-accent)" />
      </div>
    </header>
  );
}

function AppHero() {
  return (
    <header className="rounded-b-[2rem] bg-(--mr-primary) px-5 pt-6 pb-5 text-(--mr-on-primary) shadow-[0_14px_30px_-18px_rgba(0,0,0,0.5)] @min-[48rem]:flex @min-[48rem]:items-center @min-[48rem]:gap-6 @min-[48rem]:px-6 @min-[48rem]:pt-5">
      <div className="min-w-0 @min-[48rem]:flex-1">
        <Brand onDark className="flex min-w-0 items-center gap-3" logoClass="size-12" nameClass="truncate text-xl font-bold" />
        <Tagline className="mt-1 text-sm opacity-90" />
      </div>
      <SearchBox className="mt-4 @min-[48rem]:mt-0 @min-[48rem]:w-[24rem] @min-[48rem]:shrink-0" />
    </header>
  );
}

function CinemaHero() {
  const { display, coverUrl, brand } = useDigital();

  return (
    <header className="relative flex min-h-[29rem] flex-col justify-end overflow-hidden @min-[40rem]:min-h-[22rem] @min-[60rem]:min-h-[16rem]">
      {display.showImages ? (
        <img src={coverUrl} alt="" decoding="async" className="mr-ken-burns absolute inset-0 size-full object-cover" />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-(--mr-primary) opacity-40" />
      )}
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-(--mr-bg) via-(--mr-bg)/75 to-(--mr-bg)/5" />
      <div className="relative px-6 pb-8 @min-[60rem]:flex @min-[60rem]:items-end @min-[60rem]:gap-6 @min-[60rem]:pb-6" style={heroAlign(brand.placement)}>
        <div className="min-w-0 @min-[60rem]:flex-1">
          <Brand onDark className="flex flex-col items-start gap-3 @min-[60rem]:flex-row @min-[60rem]:items-center" logoClass="size-14 ring-1 ring-(--mr-primary)/60" nameClass="text-[2.6rem] leading-[1.05] @min-[60rem]:text-[2.2rem]" />
          <Tagline handwritten className="mt-1 text-3xl text-(--mr-primary-text) @min-[60rem]:text-2xl" />
        </div>
        <Explore className="mt-5 shrink-0 bg-(--mr-primary) text-(--mr-on-primary) @min-[60rem]:mt-0" />
      </div>
    </header>
  );
}

function SoftHero() {
  return (
    <header className="relative overflow-hidden text-center" style={{ background: TINTS[0] }}>
      <div aria-hidden="true" className="absolute -start-10 top-8 size-32 rounded-full opacity-60" style={{ background: TINTS[1] }} />
      <div aria-hidden="true" className="absolute -end-6 top-24 size-20 rounded-full opacity-70" style={{ background: TINTS[2] }} />
      <div className="relative flex flex-col items-center px-6 pt-12 pb-8 @min-[60rem]:pt-7 @min-[60rem]:pb-5">
        <Brand className="flex flex-col items-center gap-3 @min-[60rem]:flex-row" logoClass="size-20 ring-4 ring-(--mr-surface) @min-[60rem]:size-14" nameClass="text-[2.4rem] leading-tight text-(--mr-primary-text)" />
        <Tagline handwritten className="mt-1 text-2xl text-(--mr-accent-text)" />
      </div>
      <Torn className="h-5" />
    </header>
  );
}

function CurveHero() {
  const { brand } = useDigital();

  return (
    <header className="relative overflow-hidden">
      <div className="bg-(--mr-primary) px-6 pt-10 pb-4 text-(--mr-on-primary) @min-[60rem]:pt-6 @min-[60rem]:pb-2" style={heroAlign(brand.placement)}>
        <Brand onDark className="flex flex-col items-start gap-3 @min-[60rem]:flex-row @min-[60rem]:items-center" logoClass="size-16 @min-[60rem]:size-12" nameClass="text-5xl leading-none tracking-wide uppercase @min-[60rem]:text-4xl" />
        <Tagline handwritten className="mt-2 text-2xl text-(--mr-surface)" />
      </div>
      <Swoosh fill="var(--mr-bg)" className="relative -mt-px h-12 rotate-180 @min-[60rem]:h-8" />
    </header>
  );
}

/*
 * "Delicious food, delivered fresh": the
 * brand on a row, then a banner with the
 * cover photo and a big call to order.
 */
function PromoHero() {
  const { t, brand, display, coverUrl, goToSection } = useDigital();

  return (
    <header className="px-4 pt-5 pb-1 @min-[60rem]:flex @min-[60rem]:items-center @min-[60rem]:gap-6 @min-[60rem]:px-6 @min-[60rem]:pt-4">
      <Brand className="flex min-w-0 items-center gap-3 @min-[60rem]:max-w-[34%] @min-[60rem]:shrink-0" logoClass="size-11 @min-[60rem]:size-14" nameClass="truncate text-2xl leading-none text-(--mr-primary-text)" />
      <div className="relative mt-4 min-h-52 overflow-hidden @min-[40rem]:min-h-44 @min-[60rem]:mt-0 @min-[60rem]:min-h-32 @min-[60rem]:flex-1 rounded-(--mr-r) bg-(--mr-surface) shadow-[0_18px_40px_-20px_rgba(0,0,0,0.6)] ring-1 ring-(--mr-border)">
        {display.showImages && <img src={coverUrl} alt="" decoding="async" className="mr-ken-burns absolute inset-y-0 end-0 h-full w-[64%] object-cover" />}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-(--mr-surface) via-(--mr-surface)/85 to-transparent rtl:bg-linear-to-l" />
        <div aria-hidden="true" className="absolute -start-6 -bottom-8 size-28 rounded-full bg-(--mr-primary) opacity-15" />
        <div className="relative flex min-h-52 max-w-[62%] flex-col justify-center p-5 @min-[40rem]:min-h-44 @min-[60rem]:min-h-32 @min-[60rem]:flex-row @min-[60rem]:flex-wrap @min-[60rem]:items-center @min-[60rem]:justify-start @min-[60rem]:gap-x-5 @min-[60rem]:gap-y-2 @min-[60rem]:py-4">
          <p className="text-[2rem] leading-[0.95] text-(--mr-primary-text) uppercase @min-[60rem]:text-[1.6rem]" style={sectionFont}>
            {brand.tagline || t("hero.orderNow")}
          </p>
          <span aria-hidden="true" className="mt-2 block h-1 w-12 rounded-full bg-(--mr-accent) @min-[60rem]:hidden" />
          <button
            type="button"
            onClick={() => goToSection("first")}
            className="mt-4 @min-[60rem]:mt-0 inline-flex w-max items-center gap-1.5 rounded-(--mr-r-btn) bg-(--mr-primary) px-4 py-2 text-sm font-bold text-(--mr-on-primary) shadow-md transition active:scale-95"
          >
            {t("hero.orderNow")}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}

/*
 * Five-star restraint: a whisper of "menu",
 * the name, a thin rule, the welcome line.
 */
function MinimalHero() {
  const { t } = useDigital();

  return (
    <header className="flex flex-col items-center px-8 pt-16 pb-12 text-center @min-[60rem]:pt-9 @min-[60rem]:pb-7">
      <p className="text-[0.7rem] tracking-[0.55em] text-(--mr-primary-text) uppercase">{t("print.menuWord")}</p>
      <span aria-hidden="true" className="my-6 h-px w-14 bg-(--mr-primary) @min-[60rem]:my-4" />
      <Brand className="flex flex-col items-center gap-4" logoClass="size-16 ring-1 ring-(--mr-primary)/50" nameClass="text-[2.5rem] leading-tight font-normal tracking-wide" />
      <Tagline handwritten className="mt-3 text-2xl text-(--mr-primary-text)" />
      <span aria-hidden="true" className="mt-6 size-1.5 rotate-45 bg-(--mr-primary)" />
    </header>
  );
}

/*
 * Many kitchens: the cover and two section
 * pictures as a collage.
 */
function MosaicHero() {
  const { display, coverUrl, sectionPhotos } = useDigital();
  const side = [sectionPhotos[0] ?? coverUrl, sectionPhotos[1] ?? coverUrl];

  return (
    <header className="px-4 pt-4 @min-[60rem]:px-6">
      <div className="grid h-56 grid-cols-3 grid-rows-2 gap-2 @min-[40rem]:h-52 @min-[60rem]:h-44 @min-[60rem]:grid-cols-5">
        {display.showImages ? (
          <>
            <img src={coverUrl} alt="" decoding="async" className="col-span-2 row-span-2 size-full rounded-(--mr-r) object-cover @min-[60rem]:col-span-3" />
            {side.map((src, index) => (
              <img key={index} src={src} alt="" loading="lazy" decoding="async" className="size-full rounded-(--mr-r-pic) object-cover @min-[60rem]:col-span-2" />
            ))}
          </>
        ) : (
          <>
            <div className="col-span-2 row-span-2 rounded-(--mr-r) bg-(--mr-primary) @min-[60rem]:col-span-3" />
            <div className="rounded-(--mr-r-pic) bg-(--mr-accent) @min-[60rem]:col-span-2" />
            <div className="rounded-(--mr-r-pic) bg-(--mr-primary-soft) @min-[60rem]:col-span-2" />
          </>
        )}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 pt-4">
        <div className="min-w-0">
          <Brand className="flex items-center gap-3" logoClass="size-12" nameClass="text-3xl leading-tight text-(--mr-primary-text)" />
          <Tagline className="mt-1 text-sm text-(--mr-muted)" />
        </div>
        <Explore className="bg-(--mr-primary) text-(--mr-on-primary)" />
      </div>
    </header>
  );
}

function Star({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`absolute size-5 text-(--mr-accent) ${className}`}>
      <path d="M12 1 L15 9 L23 12 L15 15 L12 23 L9 15 L1 12 L9 9 Z" fill="currentColor" />
    </svg>
  );
}

/*
 * Framed like a Levantine tile: a double
 * border with eight-pointed stars.
 */
function OrnamentHero() {
  return (
    <header className="px-5 pt-8 pb-4 @min-[60rem]:pt-5">
      <div className="relative mx-auto max-w-[22rem] @min-[60rem]:max-w-[28rem] rounded-(--mr-r) border-2 border-(--mr-accent) p-1.5">
        <Star className="-start-2.5 -top-2.5" />
        <Star className="-end-2.5 -top-2.5" />
        <Star className="-start-2.5 -bottom-2.5" />
        <Star className="-end-2.5 -bottom-2.5" />
        <div className="flex flex-col items-center gap-3 rounded-[calc(var(--mr-r)-4px)] border border-(--mr-accent)/60 bg-(--mr-surface) px-6 py-8 text-center @min-[60rem]:py-5">
          <Brand className="flex flex-col items-center gap-3" logoClass="size-20 ring-2 ring-(--mr-accent)/50" nameClass="text-[2.3rem] leading-tight text-(--mr-primary-text)" />
          <Tagline handwritten className="text-2xl text-(--mr-accent-text)" />
          <Explore className="mt-2 bg-(--mr-primary) text-(--mr-on-primary)" />
        </div>
      </div>
    </header>
  );
}

export function DesignHero() {
  const { look } = useDigital();

  switch (look.hero) {
    case "board":
      return <BoardHero />;
    case "app":
      return <AppHero />;
    case "cinema":
      return <CinemaHero />;
    case "soft":
      return <SoftHero />;
    case "curve":
      return <CurveHero />;
    case "promo":
      return <PromoHero />;
    case "minimal":
      return <MinimalHero />;
    case "mosaic":
      return <MosaicHero />;
    case "ornament":
      return <OrnamentHero />;
    default:
      return <WaveHero />;
  }
}
