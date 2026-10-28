

import type {
  ItemView,
  SectionView,
} from "../menu/menu-model";

import {
  PrintBrand,
  PrintPic,
  PrintSectionPic,
  PrintText,
} from "../print/print-context";

import {
  MM,
  pSection,
  PT,
} from "../print/print-style";

import type {
  PrintCtx,
} from "../print/print-context";

/*
 * ==========================================
 * EDITORIAL — bold blue, waves, cut-out plates
 * ==========================================
 *
 * After the "Blue Apron" reference: a deep
 * color band that ends in a wave, plates that
 * float without a box (cut-out photos), titles
 * on a ribbon, rows that zig-zag.
 */

/* ------------------------------------------
 * PRINT
 * ------------------------------------------ */

function Masthead({ ctx, tagline }: { ctx: PrintCtx; name: string; tagline: string }) {
  return (
    <div className="relative -mx-[var(--mr-margin)] -mt-[var(--mr-margin)] mb-[5mm] text-(--mr-on-primary)">
      <div className="bg-(--mr-primary)" style={{ padding: `${MM(12)} var(--mr-margin) ${MM(4)}` }}>
        <div aria-hidden="true" className="absolute rounded-full border-(--mr-on-primary) opacity-10" style={{ width: MM(70), height: MM(70), insetInlineEnd: MM(-20), top: MM(-28), borderWidth: MM(7) }} />
        <PrintBrand ctx={ctx} logoMm={20} nameSize={36} className="relative flex items-center gap-[5mm]" nameClass="leading-none" />
        {tagline && (
          <p className="relative mt-[2mm] opacity-85" style={{ fontSize: PT(11) }}>
            {tagline}
          </p>
        )}
      </div>
      <svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true" className="block w-full" style={{ height: MM(10) }}>
        <path d="M0 0 H400 V14 C 330 40, 260 40, 200 20 S 70 2, 0 22 Z" fill="var(--mr-primary)" />
      </svg>
    </div>
  );
}

function SectionHeading({ ctx, section, continued }: { ctx: PrintCtx; section: SectionView; continued: boolean }) {
  const name = continued ? ctx.t("print.continued", { name: section.name }) : section.name;
  const withImage = ctx.branding.print.categoryStyle === "title_image" && !continued;

  return (
    <div className="mb-[2.5mm] flex items-center gap-[2.5mm]">
      <span className="-skew-x-6 bg-(--mr-primary) px-[3mm] py-[0.8mm] text-(--mr-on-primary)" style={pSection({ fontSize: PT(continued ? 10 : 14) })}>
        <span className="inline-block skew-x-6">{name}</span>
      </span>
      {withImage && <PrintSectionPic ctx={ctx} section={section} cutout className="size-[12mm]" />}
      <span aria-hidden="true" className="h-px flex-1 bg-(--mr-primary) opacity-30" />
    </div>
  );
}

function Item({ ctx, item }: { ctx: PrintCtx; item: ItemView }) {
  return (
    <div className="flex items-center gap-[3mm]" style={{ breakInside: "avoid", paddingBottom: MM(3.2) }}>
      {ctx.branding.print.showImages && (
        <div className="shrink-0" style={{ width: MM(16), height: MM(16) }}>
          <PrintPic ctx={ctx} item={item} cutout className="size-full" />
        </div>
      )}
      <PrintText ctx={ctx} item={item} nameClass="text-(--mr-primary-text)" />
    </div>
  );
}

export {
  SectionHeading as EditorialHeading,
  Item as EditorialItem,
  Masthead as EditorialMasthead,
};
