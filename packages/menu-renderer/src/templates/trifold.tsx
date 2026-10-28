import type {
  ItemView,
  SectionView,
} from "../menu/menu-model";

import {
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
 * TRIFOLD — teal curves, a folded brochure
 * ==========================================
 *
 * After "Toshi Sushi": white and a deep teal
 * meeting in big S-curves, condensed capitals,
 * a hand-written accent in the second color.
 * On paper it is a landscape sheet folded in
 * three: cover, back (visit us + QR) and the
 * inner flap (specials) outside; the menu
 * flows across the three inside panels.
 */

/* ------------------------------------------
 * PRINT — inside panels
 * ------------------------------------------ */

function InsideDecor() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0">
      <svg viewBox="0 0 400 60" preserveAspectRatio="none" className="block w-full" style={{ height: MM(14) }}>
        <path d="M0 60 V30 C 90 -10, 190 70, 290 26 C 340 6, 375 10, 400 18 V60 Z" fill="var(--mr-primary)" opacity="0.9" />
      </svg>
    </div>
  );
}

function SectionHeading({ ctx, section, continued }: { ctx: PrintCtx; section: SectionView; continued: boolean }) {
  const withImage = ctx.branding.print.categoryStyle === "title_image" && !continued;

  return (
    <div className="mb-[2mm] flex items-center gap-[2mm]">
      {withImage && <PrintSectionPic ctx={ctx} section={section} className="size-[10mm] rounded-full" />}
      <p className="tracking-wide text-(--mr-primary-text) uppercase" style={pSection({ fontSize: PT(continued ? 11 : 18) })}>
        {continued ? ctx.t("print.continued", { name: section.name }) : section.name}
      </p>
    </div>
  );
}

function Item({ ctx, item }: { ctx: PrintCtx; item: ItemView }) {
  const info = printItemInfo(ctx, item);

  return (
    <div className="flex items-start gap-[2.5mm]" style={{ breakInside: "avoid", paddingBottom: MM(3) }}>
      {info.showImages && (
        <div className="shrink-0 overflow-hidden rounded-[1mm] shadow" style={{ width: MM(14), height: MM(14) }}>
          <PrintPic ctx={ctx} item={item} className="size-full" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-[1.5mm]">
          <span className="flex-1 tracking-wide uppercase" style={pItem({ fontSize: PT(11.5) })}>
            {item.name}
          </span>
          <span className="font-extrabold whitespace-nowrap text-(--mr-accent-text)" style={pPrice({ fontSize: PT(10) })}>
            {info.price}
          </span>
        </div>
        {info.secondName && <p className="text-(--mr-muted)" style={{ fontSize: PT(8) }}>{info.secondName}</p>}
        {info.description && <p className="line-clamp-2 text-(--mr-muted)" style={{ fontSize: PT(7.5) }}>{info.description}</p>}
        {info.meta.length > 0 && <p className="text-(--mr-muted)" style={{ fontSize: PT(6.5) }}>{info.meta.join(" · ")}</p>}
      </div>
    </div>
  );
}

export {
  InsideDecor as TrifoldDecor,
  SectionHeading as TrifoldHeading,
  Item as TrifoldItem,
};
