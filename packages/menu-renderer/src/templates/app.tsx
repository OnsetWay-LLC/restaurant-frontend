

import type {
  ItemView,
  SectionView,
} from "../menu/menu-model";

import {
  PrintBrand,
  PrintPic,
  PrintSectionPic,
} from "../print/print-context";

import {
  MM,
  pItem,
  pPrice,
  printItemInfo,
  pSection,
  PT,
} from "../print/print-style";

import type {
  PrintCtx,
} from "../print/print-context";

/*
 * ==========================================
 * APP — the ordering app
 * ==========================================
 *
 * After the McDonald's / Bite / delivo apps:
 * a colored header with search, a promo
 * banner with a big cut-out picture, round
 * picture icons for the sections, white cards
 * on soft color tiles, a round "+" on every
 * card, and an item page that puts the dish
 * on a color stage.
 */

/* ------------------------------------------
 * PRINT — the counter flyer
 * ------------------------------------------ */

function Masthead({ ctx, tagline }: { ctx: PrintCtx; name: string; tagline: string }) {
  return (
    <div className="relative -mx-[var(--mr-margin)] -mt-[var(--mr-margin)] mb-[6mm] overflow-hidden bg-(--mr-primary) text-(--mr-on-primary)" style={{ padding: `${MM(10)} var(--mr-margin) ${MM(9)}`, borderEndStartRadius: MM(14), borderEndEndRadius: MM(14) }}>
      <div aria-hidden="true" className="absolute rounded-full bg-(--mr-accent)" style={{ width: MM(56), height: MM(56), insetInlineEnd: MM(-14), bottom: MM(-30) }} />
      <PrintBrand ctx={ctx} logoMm={18} nameSize={34} className="relative flex items-center gap-[4mm]" nameClass="font-extrabold leading-none" />
      {tagline && (
        <p className="relative mt-[2mm] font-semibold opacity-90" style={{ fontSize: PT(11) }}>
          {tagline}
        </p>
      )}
    </div>
  );
}

function SectionHeading({ ctx, section, continued }: { ctx: PrintCtx; section: SectionView; continued: boolean }) {
  const withImage = ctx.branding.print.categoryStyle === "title_image" && !continued;

  return (
    <div className="mb-[2.5mm] flex items-center gap-[2mm]">
      {withImage && (
        <span className="flex items-center justify-center rounded-full bg-(--mr-primary-soft)" style={{ width: MM(11), height: MM(11) }}>
          <PrintSectionPic ctx={ctx} section={section} cutout className="size-[8mm]" />
        </span>
      )}
      <p className="font-extrabold" style={pSection({ fontSize: PT(continued ? 10 : 15) })}>
        {continued ? ctx.t("print.continued", { name: section.name }) : section.name}
      </p>
      <span aria-hidden="true" className="h-[0.6mm] flex-1 rounded-full bg-(--mr-primary) opacity-80" />
    </div>
  );
}

function Item({ ctx, item }: { ctx: PrintCtx; item: ItemView }) {
  const info = printItemInfo(ctx, item);

  return (
    <div style={{ breakInside: "avoid", paddingBottom: MM(2.6) }}>
      <div className="flex items-center gap-[3mm] rounded-[3mm] bg-(--mr-surface) p-[2mm] ring-1 ring-(--mr-border)">
        {info.showImages && (
          <div className="flex shrink-0 items-center justify-center rounded-[2.5mm] bg-(--mr-primary-soft)" style={{ width: MM(15), height: MM(15) }}>
            <PrintPic ctx={ctx} item={item} cutout className="size-[86%]" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-extrabold" style={pItem({ fontSize: PT(10.5) })}>
            {item.name}
            {info.badge && (
              <span className="ms-[1.5mm] rounded-full bg-(--mr-primary) px-[1.5mm] align-middle text-(--mr-on-primary)" style={{ fontSize: PT(6) }}>
                {info.badge}
              </span>
            )}
          </p>
          {info.secondName && <p className="text-(--mr-muted)" style={{ fontSize: PT(8) }}>{info.secondName}</p>}
          {info.description && <p className="line-clamp-2 text-(--mr-muted)" style={{ fontSize: PT(7.5) }}>{info.description}</p>}
          {info.meta.length > 0 && <p className="text-(--mr-muted)" style={{ fontSize: PT(6.5) }}>{info.meta.join(" · ")}</p>}
        </div>
        {info.price && (
          <span className="shrink-0 rounded-full bg-(--mr-primary) px-[2.5mm] py-[0.8mm] font-extrabold text-(--mr-on-primary)" style={pPrice({ fontSize: PT(9.5) })}>
            {info.price}
          </span>
        )}
      </div>
    </div>
  );
}

export {
  SectionHeading as AppHeading,
  Item as AppItem,
  Masthead as AppMasthead,
};
