import {
  ShoppingBag,
} from "lucide-react";

import {
  useDigital,
} from "../../digital/digital-context";

import type {
  ComboView,
  SectionView,
  SellableItem,
} from "../../menu/menu-model";

import {
  AddButton,
  Meta,
  Pic,
  SectionPic,
} from "../kit";

import {
  accent,
  itemFont,
  priceFont,
  TINTS,
  useItem,
} from "../kit-logic";

/*
 * ==========================================
 * DISHES — NINE CARD STYLES
 * ==========================================
 *
 * zigzag   round plates, left / right in turn
 * board    a section panel: big picture, dotted list
 * grid     two-column photo cards (apps)
 * list     rows with a picture (dark cafés)
 * feature  tall color cards, the plate rising out of the top
 * circle   round photos with a dashed ring and a price badge (grill flyers)
 * text     names, dotted leaders, prices — no pictures (fine dining)
 * path     dishes along a winding dotted path (street food)
 * float    plates floating with no box — needs cut-out photos
 */
type Item = { item: SellableItem; index: number };

/*
 * One column scheme for every photo-card design
 * (and the "most ordered" grid): 2 / 3 / 4 by
 * the menu column's width.
 */
const CARD_COLUMNS = "grid-cols-2 @min-[40rem]:grid-cols-3 @min-[60rem]:grid-cols-4";

/*
 * What a card photo is drawn at, for the
 * browser's pick when the server offers sizes.
 */
const CARD_SIZES = "(min-width: 1280px) 320px, (min-width: 640px) 33vw, 50vw";

/*
 * Row designs (zigzag, text, board lines) go
 * two-up once a row would stretch past reading
 * width; the rule under each row stays per
 * column (none under the last row).
 */
const TWO_UP = "@min-[48rem]:grid-cols-2";
const ROW_RULE = "border-b border-(--mr-border) last:border-b-0 @min-[48rem]:[&:nth-last-child(2):nth-child(odd)]:border-b-0";

const dim = (item: SellableItem) => (item.available ? "" : "opacity-55");

function PriceLine({ it, className = "" }: { it: ReturnType<typeof useItem>; className?: string }) {
  return it.reason ? (
    <span className="text-xs font-semibold text-(--mr-accent-text)">{it.reason}</span>
  ) : (
    <span className={`font-extrabold ${className}`} style={priceFont}>
      {it.price}
    </span>
  );
}

function ZigzagRow({ item, index, float = false }: Item & { float?: boolean }) {
  const it = useItem(item, index);
  const flip = index % 2 === 1;

  return (
    <div {...it.cardProps} className={`flex cursor-pointer items-center gap-4 py-3 ${flip ? "flex-row-reverse text-end" : ""} ${dim(item)}`}>
      {it.showImages && (
        <div className="relative size-28 shrink-0">
          {float ? (
            <>
              <span aria-hidden="true" className="absolute inset-x-4 bottom-1 h-4 rounded-[50%] bg-black/20 blur-md" />
              <Pic item={item} sizes="112px" cutout className="relative size-full drop-shadow-[0_10px_12px_rgba(0,0,0,0.25)]" />
            </>
          ) : (
            <Pic item={item} sizes="112px" className="size-full rounded-full shadow-[0_14px_22px_-12px_rgba(0,0,0,0.5)] ring-4 ring-(--mr-surface)" />
          )}
        </div>
      )}
      <div className="min-w-0 flex-1">
        {it.badge && <span className="text-[0.7rem] font-bold tracking-wide text-(--mr-accent-text) uppercase">{it.badge}</span>}
        <h3 className="text-xl leading-snug text-(--mr-primary-text)" style={itemFont}>
          {item.name}
        </h3>
        {it.description && <p className="mt-0.5 line-clamp-3 text-sm text-(--mr-muted)">{it.description}</p>}
        <Meta item={item} className="mt-1 text-(--mr-muted)" />
        <div className={`mt-2 flex items-center gap-3 ${flip ? "justify-end" : ""}`}>
          <PriceLine it={it} />
          {it.canAdd && <AddButton item={item} onAdd={it.add} className="size-9 rounded-(--mr-r-btn) bg-(--mr-primary) text-(--mr-on-primary) shadow-md" />}
        </div>
      </div>
    </div>
  );
}

function BoardLine({ item, index }: Item) {
  const it = useItem(item, index);

  return (
    <div {...it.cardProps} className={`cursor-pointer py-2 ${dim(item)}`}>
      <div className="flex items-baseline gap-2">
        <h3 className="min-w-0 font-semibold break-words" style={itemFont}>
          {item.name}
        </h3>
        {it.badge && <span className="text-[0.62rem] font-bold tracking-wide text-(--mr-accent-text) uppercase">{it.badge}</span>}
        <span className="mr-leader" aria-hidden="true" />
        <PriceLine it={it} className="whitespace-nowrap text-(--mr-primary-text)" />
        {it.canAdd && <AddButton item={item} onAdd={it.add} className="size-7 self-center rounded-(--mr-r-btn) border border-(--mr-primary) text-(--mr-primary-text)" />}
      </div>
      {it.description && <p className="line-clamp-2 text-xs text-(--mr-muted)">{it.description}</p>}
      <Meta item={item} className="text-(--mr-muted)" />
    </div>
  );
}

function Board({ section }: { section: SectionView }) {
  const { display } = useDigital();
  const lead = section.items.find((item) => item.featured) ?? section.items[0];
  const picture = display.showImages || display.categoryStyle === "title_image";

  return (
    <div className="overflow-hidden rounded-(--mr-r) bg-(--mr-surface) shadow-[0_8px_22px_-14px_rgba(0,0,0,0.4)]">
      {picture && (
        <div className="relative h-44 @min-[48rem]:h-56">
          {display.categoryStyle === "title_image" || !lead ? <SectionPic section={section} className="size-full object-cover" /> : <Pic item={lead} className="size-full" />}
          {lead && (
            <span className="absolute end-4 bottom-3 rounded-full bg-(--mr-surface)/85 px-3 py-0.5 text-lg text-(--mr-primary-text) backdrop-blur" style={accent}>
              {lead.name}
            </span>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 gap-x-8 px-4 py-2 @min-[48rem]:grid-cols-2 @min-[48rem]:px-6">
        {section.items.map((item, index) => (
          <div key={item.id} className={`border-dashed ${ROW_RULE}`}>
            <BoardLine item={item} index={index} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function GridCard({ item, index }: Item) {
  const it = useItem(item, index);

  return (
    <div
      {...it.cardProps}
      className={`relative flex h-full cursor-pointer flex-col rounded-(--mr-r) bg-(--mr-surface) p-(--mr-pad) shadow-[0_10px_24px_-16px_rgba(0,0,0,0.55)] ring-1 ring-(--mr-border) ${dim(item)}`}
    >
      {it.showImages && (
        <div className="relative overflow-hidden rounded-(--mr-r-pic)">
          <Pic item={item} sizes={CARD_SIZES} className="aspect-square w-full transition duration-500 hover:scale-105 @min-[40rem]:aspect-[4/3]" />
          {it.badge && <span className="absolute start-2 top-2 rounded-full bg-(--mr-primary) px-2 py-0.5 text-[0.62rem] font-bold text-(--mr-on-primary)">{it.badge}</span>}
        </div>
      )}
      <div className="flex flex-1 flex-col px-0.5 pt-2">
        {!it.showImages && it.badge && <span className="mb-1 w-max rounded-full bg-(--mr-primary) px-2 py-0.5 text-[0.62rem] font-bold text-(--mr-on-primary)">{it.badge}</span>}
        <h3 className="line-clamp-2 text-[0.95rem] leading-tight font-extrabold break-words" style={itemFont}>
          {item.name}
        </h3>
        {it.description && <p className="mt-0.5 line-clamp-2 text-[0.72rem] text-(--mr-muted)">{it.description}</p>}
        <Meta item={item} className="text-(--mr-muted)" />
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <PriceLine it={it} className="text-(--mr-primary-text)" />
          {it.canAdd && <AddButton item={item} onAdd={it.add} className="size-9 rounded-(--mr-r-btn) bg-(--mr-primary) text-(--mr-on-primary) shadow-md" />}
        </div>
      </div>
    </div>
  );
}

function ListRow({ item, index }: Item) {
  const it = useItem(item, index);

  return (
    <div {...it.cardProps} className={`flex cursor-pointer gap-4 rounded-(--mr-r) bg-(--mr-surface) p-(--mr-pad) ring-1 ring-(--mr-border) ${dim(item)}`}>
      {it.showImages && <Pic item={item} sizes="96px" className="size-24 shrink-0 rounded-(--mr-r-pic)" />}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 text-lg leading-snug break-words" style={itemFont}>
            {item.name}
          </h3>
          {it.badge && <span className="text-[0.62rem] tracking-[0.18em] text-(--mr-primary-text) uppercase">{it.badge}</span>}
        </div>
        {it.description && <p className="mt-0.5 line-clamp-2 text-[0.8rem] leading-relaxed text-(--mr-muted)">{it.description}</p>}
        <Meta item={item} className="mt-0.5 text-(--mr-muted)" />
        <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
          <PriceLine it={it} className="tracking-wide text-(--mr-primary-text)" />
          {it.canAdd && (
            <AddButton item={item} onAdd={it.add} className="size-8 rounded-(--mr-r-btn) border border-(--mr-primary)/60 text-(--mr-primary-text)">
              <ShoppingBag className="size-4" aria-hidden="true" />
            </AddButton>
          )}
        </div>
      </div>
    </div>
  );
}

/*
 * The cappuccino-app card: a color card, the
 * plate rising out of its top.
 */
export function FeatureCard({ item, index }: Item) {
  const it = useItem(item, index);

  return (
    <div
      {...it.cardProps}
      className={`relative flex h-full cursor-pointer flex-col items-center rounded-(--mr-r) bg-(--mr-primary) px-3 pb-3 text-center text-(--mr-on-primary) shadow-[0_16px_30px_-16px_rgba(0,0,0,0.6)] ${it.showImages ? "pt-16" : "pt-4"} ${dim(item)}`}
    >
      {it.showImages && (
        <div className="absolute -top-10 left-1/2 size-24 -translate-x-1/2 overflow-hidden rounded-full shadow-[0_14px_22px_-8px_rgba(0,0,0,0.55)] ring-4 ring-(--mr-bg)">
          <Pic item={item} sizes="96px" className="size-full" />
        </div>
      )}
      {it.badge && <span className="mb-1 rounded-full bg-(--mr-on-primary)/15 px-2 py-0.5 text-[0.62rem] font-bold">{it.badge}</span>}
      <h3 className="line-clamp-2 text-lg leading-tight font-bold" style={itemFont}>
        {item.name}
      </h3>
      {it.description && <p className="mt-1 line-clamp-2 text-[0.72rem] opacity-80">{it.description}</p>}
      <div className="mt-auto flex w-full items-center justify-between pt-3">
        {it.reason ? <span className="text-xs font-semibold opacity-90">{it.reason}</span> : <span className="text-lg font-extrabold" style={priceFont}>{it.price}</span>}
        {it.canAdd && <AddButton item={item} onAdd={it.add} className="size-9 rounded-full bg-(--mr-surface) text-(--mr-primary-text) shadow-md" />}
      </div>
    </div>
  );
}

/*
 * The grill flyer: round photo in a dashed
 * ring, the price on a tilted badge, the
 * name on a ribbon.
 */
function CircleCard({ item, index }: Item) {
  const it = useItem(item, index);

  return (
    <div {...it.cardProps} className={`flex cursor-pointer flex-col items-center text-center ${dim(item)}`}>
      <div className="relative size-32">
        <span aria-hidden="true" className="absolute -inset-1.5 rounded-full border-2 border-dashed border-(--mr-accent)" />
        {it.showImages ? (
          <Pic item={item} sizes="128px" className="size-full rounded-full ring-4 ring-(--mr-primary)" />
        ) : (
          <span className="flex size-full items-center justify-center rounded-full bg-(--mr-primary-soft) text-3xl text-(--mr-primary-text)" style={itemFont}>
            {Array.from(item.name)[0]}
          </span>
        )}
        {!it.reason && it.price && (
          <span
            className="absolute -end-2 -top-2 flex size-14 rotate-12 items-center justify-center rounded-full bg-(--mr-accent) px-1 text-[0.72rem] leading-tight font-extrabold text-(--mr-on-accent) shadow-lg"
            style={priceFont}
          >
            {it.price}
          </span>
        )}
      </div>
      <h3 className="relative -mt-3 line-clamp-2 max-w-full rounded-sm bg-(--mr-primary) px-3 py-1 text-sm font-bold text-(--mr-on-primary) uppercase shadow" style={itemFont}>
        {item.name}
      </h3>
      {it.badge && <span className="mt-1 text-[0.62rem] font-bold text-(--mr-accent-text) uppercase">{it.badge}</span>}
      {it.description && <p className="mt-1 line-clamp-2 text-[0.72rem] text-(--mr-muted)">{it.description}</p>}
      {it.reason && <span className="mt-1 text-xs font-semibold text-(--mr-accent-text)">{it.reason}</span>}
      {it.canAdd && <AddButton item={item} onAdd={it.add} className="mt-2 size-8 rounded-(--mr-r-btn) bg-(--mr-primary) text-(--mr-on-primary) shadow" />}
    </div>
  );
}

/*
 * Five-star: words only, generous space.
 */
function TextLine({ item, index }: Item) {
  const it = useItem(item, index);

  return (
    <div {...it.cardProps} className={`cursor-pointer py-4 ${dim(item)}`}>
      <div className="flex items-baseline gap-3">
        <h3 className="text-lg tracking-wide" style={itemFont}>
          {item.name}
        </h3>
        <span className="mr-leader opacity-60" aria-hidden="true" />
        <PriceLine it={it} className="font-normal whitespace-nowrap text-(--mr-primary-text)" />
      </div>
      {it.badge && <p className="mt-0.5 text-[0.62rem] tracking-[0.3em] text-(--mr-primary-text) uppercase">{it.badge}</p>}
      {it.description && <p className="mt-1 text-sm leading-relaxed text-(--mr-muted) italic">{it.description}</p>}
      <Meta item={item} className="mt-1 text-(--mr-muted)" />
      {it.canAdd && (
        <AddButton item={item} onAdd={it.add} className="mt-2 h-7 gap-1 rounded-(--mr-r-btn) border border-(--mr-primary)/50 px-3 text-xs text-(--mr-primary-text)">
          <span className="text-base leading-none">+</span>
        </AddButton>
      )}
    </div>
  );
}

/*
 * Street food: dishes along a winding dotted
 * path, the picture switching sides.
 */
function PathStop({ item, index }: Item) {
  const it = useItem(item, index);
  const flip = index % 2 === 1;

  return (
    <div {...it.cardProps} className={`relative flex cursor-pointer items-center gap-4 py-4 ${flip ? "flex-row-reverse" : ""} ${dim(item)}`}>
      {it.showImages && <Pic item={item} sizes="96px" className="size-24 shrink-0 rounded-full shadow-[0_14px_22px_-10px_rgba(0,0,0,0.7)] ring-2 ring-(--mr-primary)/70" />}
      <div className="min-w-0 flex-1">
        <h3 className="text-2xl leading-none tracking-wide text-(--mr-primary-text) uppercase" style={itemFont}>
          {item.name}
        </h3>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="mr-leader" aria-hidden="true" />
          <PriceLine it={it} className="whitespace-nowrap" />
        </div>
        {it.description && <p className="mt-1 line-clamp-2 text-xs text-(--mr-muted)">{it.description}</p>}
        {it.badge && <span className="mt-1 inline-block rounded-full bg-(--mr-accent) px-2 py-0.5 text-[0.6rem] font-bold text-(--mr-on-accent)">{it.badge}</span>}
        {it.canAdd && <AddButton item={item} onAdd={it.add} className="mt-2 size-8 rounded-(--mr-r-btn) bg-(--mr-primary) text-(--mr-on-primary)" />}
      </div>
    </div>
  );
}

function Path({ items }: { items: SellableItem[] }) {
  return (
    <div className="relative">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 size-full text-(--mr-primary)">
        <path
          d="M50 0 C 95 12, 5 30, 50 50 S 95 80, 50 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeDasharray="3 5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          opacity="0.45"
        />
      </svg>
      {items.map((item, index) => (
        <PathStop key={item.id} item={item} index={index} />
      ))}
    </div>
  );
}

/*
 * Columns follow the room the dishes really
 * get: the menu column is a @container (the
 * order panel beside it is not counted), never
 * the screen, so the builder's phone preview
 * keeps two. 2 under 40rem, 3 up to 60rem, 4
 * beyond (the column stops at 80rem), so a
 * card stays about 160-320px wide.
 */
export function SectionItems({ section }: { section: SectionView }) {
  const { look, display } = useDigital();
  const showImages = display.showImages;
  const items = section.items;

  switch (look.card) {
    case "board":
      return <Board section={section} />;

    case "grid":
      return (
        <div className={`grid gap-(--mr-gap) ${CARD_COLUMNS}`}>
          {items.map((item, index) => (
            <GridCard key={item.id} item={item} index={index} />
          ))}
        </div>
      );

    case "list":
      return (
        <div className="grid grid-cols-1 gap-(--mr-gap) @min-[44rem]:grid-cols-2 @min-[72rem]:grid-cols-3">
          {items.map((item, index) => (
            <ListRow key={item.id} item={item} index={index} />
          ))}
        </div>
      );

    /*
     * The round photo sits 40px above each card:
     * the rows keep that much room (plus air)
     * so it never covers the card above or the
     * section title.
     */
    case "feature":
      return (
        <div className={`grid gap-x-(--mr-gap) ${CARD_COLUMNS} ${showImages ? "gap-y-14 pt-12" : "gap-y-(--mr-gap)"}`}>
          {items.map((item, index) => (
            <FeatureCard key={item.id} item={item} index={index} />
          ))}
        </div>
      );

    case "circle":
      return (
        <div className="grid grid-cols-2 gap-x-3 gap-y-7 pt-2 @min-[30rem]:grid-cols-3 @min-[40rem]:grid-cols-4 @min-[60rem]:grid-cols-5">
          {items.map((item, index) => (
            <CircleCard key={item.id} item={item} index={index} />
          ))}
        </div>
      );

    case "text":
      return (
        <div className={`grid grid-cols-1 gap-x-12 ${TWO_UP}`}>
          {items.map((item, index) => (
            <div key={item.id} className={ROW_RULE}>
              <TextLine item={item} index={index} />
            </div>
          ))}
        </div>
      );

    case "path":
      return (
        <div className="mx-auto max-w-3xl">
          <Path items={items} />
        </div>
      );

    default:
      return (
        <div className={`grid grid-cols-1 gap-x-10 ${TWO_UP}`}>
          {items.map((item, index) => (
            <div key={item.id} className={ROW_RULE}>
              <ZigzagRow item={item} index={index} float={look.card === "float"} />
            </div>
          ))}
        </div>
      );
  }
}

/* ------------------------------------------
 * PICKS AND MEAL DEALS (above the sections)
 * ------------------------------------------ */

export function PickCard({ item, index }: Item) {
  const { look } = useDigital();
  const it = useItem(item, index);

  if (look.card === "feature") {
    // room above for the round photo, inside the scrolling row
    return (
      <div className={`h-full ${it.showImages ? "pt-11" : ""}`}>
        <FeatureCard item={item} index={index} />
      </div>
    );
  }

  if (look.card === "text" || !it.showImages) {
    return (
      <div {...it.cardProps} className="flex h-full cursor-pointer flex-col rounded-(--mr-r) border border-(--mr-primary)/40 p-4 text-center">
        <h3 className="text-lg leading-tight" style={itemFont}>
          {item.name}
        </h3>
        {it.description && <p className="mt-1 line-clamp-2 text-xs text-(--mr-muted) italic">{it.description}</p>}
        <span className="mt-auto pt-2">
          <PriceLine it={it} className="text-(--mr-primary-text)" />
        </span>
      </div>
    );
  }

  return <GridCard item={item} index={index} />;
}

export function DealCard({ combo, index }: { combo: ComboView; index: number }) {
  const { t } = useDigital();
  const it = useItem(combo, index);

  return (
    <div
      {...it.cardProps}
      className={`relative flex cursor-pointer items-center gap-4 overflow-hidden rounded-(--mr-r) p-4 text-(--mr-on-accent) shadow-[0_14px_30px_-16px_rgba(0,0,0,0.55)] ${dim(combo)}`}
      style={{ ...it.cardProps.style, background: `linear-gradient(135deg, var(--mr-accent), ${TINTS[0]})` }}
    >
      <div aria-hidden="true" className="absolute -end-10 -bottom-14 size-44 rounded-full bg-(--mr-primary) opacity-20" />
      <div className="relative min-w-0 flex-1">
        <p className="text-lg" style={accent}>
          {it.badge ?? t("combos.title")}
        </p>
        <h3 className="text-2xl leading-tight font-extrabold" style={itemFont}>
          {combo.name}
        </h3>
        {it.description && <p className="mt-1 line-clamp-2 text-sm opacity-90">{it.description}</p>}
        <div className="mt-2 flex items-center gap-3">
          <span className="text-xl font-extrabold" style={priceFont}>
            {it.price}
          </span>
          {it.canAdd && <span className="rounded-(--mr-r-btn) bg-(--mr-primary) px-3 py-1 text-xs font-bold text-(--mr-on-primary)">{t("combos.build")}</span>}
        </div>
      </div>
      {it.showImages && <Pic item={combo} sizes="112px" className="relative size-28 shrink-0 rounded-(--mr-r-pic) shadow-lg" />}
    </div>
  );
}
