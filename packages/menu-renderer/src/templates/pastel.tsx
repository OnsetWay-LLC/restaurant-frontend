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
  pa,
  pItem,
  pPrice,
  printItemInfo,
  pSection,
  PT,
} from "../print/print-style";

import type {
  PrintCtx,
} from "../print/print-context";

import {
  TINTS,
} from "./kit-logic";

/*
 * ==========================================
 * PASTEL — soft dessert cards
 * ==========================================
 *
 * After the "Sweet moments" reference: a soft
 * band ending in torn paper, centred serif
 * names, cards in three gentle tints of the
 * owner's colors, prices hand-written.
 */

/* ------------------------------------------
 * PRINT
 * ------------------------------------------ */

function Masthead({ ctx, tagline }: { ctx: PrintCtx; name: string; tagline: string }) {
  return (
    <div className="relative -mx-[var(--mr-margin)] -mt-[var(--mr-margin)] mb-[5mm] text-center" style={{ background: TINTS[0] }}>
      <div className="flex flex-col items-center" style={{ padding: `${MM(12)} var(--mr-margin) ${MM(5)}` }}>
        <PrintBrand ctx={ctx} logoMm={20} nameSize={32} className="flex flex-col items-center gap-[2.5mm]" nameClass="text-(--mr-primary-text)" />
        {tagline && (
          <p className="text-(--mr-accent-text)" style={pa({ fontSize: PT(16) })}>
            {tagline}
          </p>
        )}
      </div>
      <svg viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true" className="block w-full" style={{ height: MM(5) }}>
        <polygon
          points={`0,24 ${Array.from({ length: 41 }, (_, index) => `${index * 10},${index % 2 ? 6 : 14 + ((index * 7) % 5)}`).join(" ")} 400,24`}
          fill="var(--mr-bg)"
        />
      </svg>
    </div>
  );
}

function SectionHeading({ ctx, section, continued }: { ctx: PrintCtx; section: SectionView; continued: boolean }) {
  const withImage = ctx.branding.print.categoryStyle === "title_image" && !continued;

  return (
    <div className="mb-[2.5mm] flex flex-col items-center text-center">
      {withImage && <PrintSectionPic ctx={ctx} section={section} className="mb-[1mm] size-[12mm] rounded-full" />}
      <p className="text-(--mr-primary-text)" style={pSection({ fontSize: PT(continued ? 10 : 17) })}>
        {continued ? ctx.t("print.continued", { name: section.name }) : section.name}
      </p>
    </div>
  );
}

function Item({ ctx, item }: { ctx: PrintCtx; item: ItemView }) {
  const info = printItemInfo(ctx, item);
  const tint = TINTS[item.name.length % TINTS.length];

  return (
    <div style={{ breakInside: "avoid", paddingBottom: MM(2.6) }}>
      <div className="flex items-center gap-[3mm] rounded-[4mm] p-[2.5mm]" style={{ background: tint }}>
        {info.showImages && (
          <div className="shrink-0 overflow-hidden rounded-[3mm]" style={{ width: MM(15), height: MM(15) }}>
            <PrintPic ctx={ctx} item={item} className="size-full" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p style={pItem({ fontSize: PT(11) })}>{item.name}</p>
          {info.secondName && <p className="text-(--mr-muted)" style={{ fontSize: PT(8) }}>{info.secondName}</p>}
          {info.description && <p className="line-clamp-2 text-(--mr-muted)" style={{ fontSize: PT(7.5) }}>{info.description}</p>}
          {info.meta.length > 0 && <p className="text-(--mr-muted)" style={{ fontSize: PT(6.5) }}>{info.meta.join(" · ")}</p>}
        </div>
        {info.price && (
          <span className="shrink-0 text-(--mr-primary-text)" style={pPrice({ fontSize: PT(15) })}>
            {info.price}
          </span>
        )}
      </div>
    </div>
  );
}

export {
  SectionHeading as PastelHeading,
  Item as PastelItem,
  Masthead as PastelMasthead,
};
