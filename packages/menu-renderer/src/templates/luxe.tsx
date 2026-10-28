

import type {
  ItemView,
  SectionView,
} from "../menu/menu-model";

import {
  PrintBrand,
  PrintPic,
  PrintText,
} from "../print/print-context";

import {
  MM,
  pa,
  pSection,
  PT,
} from "../print/print-style";

import type {
  PrintCtx,
} from "../print/print-context";


/*
 * ==========================================
 * LUXE — dark, cinematic, editorial
 * ==========================================
 *
 * After "Brew Haven": a full-height opening
 * picture fading into a dark page, an
 * editorial serif with a hand-written accent,
 * tall dark cards for the picks, quiet gold
 * rules between sections.
 */

/* ------------------------------------------
 * PRINT — dark page, thin gold frame
 * ------------------------------------------ */

function Decor() {
  return <div aria-hidden="true" className="pointer-events-none absolute border-[0.25mm] border-(--mr-primary) opacity-60" style={{ inset: MM(6) }} />;
}

function Masthead({ ctx, tagline }: { ctx: PrintCtx; name: string; tagline: string }) {
  return (
    <div className="mb-[6mm] flex flex-col items-center pt-[4mm] text-center">
      <PrintBrand ctx={ctx} logoMm={20} nameSize={32} onDark className="flex flex-col items-center gap-[3mm]" logoClass="ring-[0.4mm] ring-(--mr-primary)" nameClass="tracking-[0.04em]" />
      {tagline && (
        <p className="mt-[1mm] text-(--mr-primary-text)" style={pa({ fontSize: PT(18) })}>
          {tagline}
        </p>
      )}
      <div aria-hidden="true" className="mt-[3mm] flex items-center gap-[2mm] text-(--mr-primary)">
        <span className="h-px bg-current" style={{ width: MM(22) }} />
        <span className="rotate-45 bg-current" style={{ width: MM(1.6), height: MM(1.6) }} />
        <span className="h-px bg-current" style={{ width: MM(22) }} />
      </div>
    </div>
  );
}

function SectionHeading({ ctx, section, continued }: { ctx: PrintCtx; section: SectionView; continued: boolean }) {
  return (
    <div className="mb-[2.5mm] text-center">
      {!continued && section.parentName && (
        <p className="text-(--mr-primary-text)" style={pa({ fontSize: PT(12) })}>
          {section.parentName}
        </p>
      )}
      <div className="flex items-center gap-[2.5mm]">
        <span aria-hidden="true" className="h-px flex-1 bg-(--mr-primary) opacity-50" />
        <span className="text-(--mr-primary-text)" style={pSection({ fontSize: PT(continued ? 10 : 16) })}>
          {continued ? ctx.t("print.continued", { name: section.name }) : section.name}
        </span>
        <span aria-hidden="true" className="h-px flex-1 bg-(--mr-primary) opacity-50" />
      </div>
    </div>
  );
}

function Item({ ctx, item }: { ctx: PrintCtx; item: ItemView }) {
  return (
    <div className="flex items-start gap-[2.5mm]" style={{ breakInside: "avoid", paddingBottom: MM(3.2) }}>
      {ctx.branding.print.showImages && (
        <div className="shrink-0 overflow-hidden rounded-[1.5mm] ring-[0.3mm] ring-(--mr-primary)/50" style={{ width: MM(15), height: MM(15) }}>
          <PrintPic ctx={ctx} item={item} className="size-full" />
        </div>
      )}
      <PrintText ctx={ctx} item={item} />
    </div>
  );
}

export {
  SectionHeading as LuxeHeading,
  Item as LuxeItem,
  Masthead as LuxeMasthead,
  Decor as LuxeDecor,
};
