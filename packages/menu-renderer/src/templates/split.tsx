import type {
  ItemView,
  SectionView,
} from "../menu/menu-model";

import {
  pickText,
} from "../menu/localized";

import {
  QrCode,
} from "../print/QrCode";

import {
  contactLines,
} from "../shared/contact";

import {
  PrintBrand,
  PrintSectionPic,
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
 * SPLIT — the café board
 * ==========================================
 *
 * After "Brewed Moments": a brand panel in the
 * dark brand color (script tagline, leaf
 * sprig), then each section as a board tile —
 * a big picture beside a tight list with
 * dotted price lines, alternating sides.
 * On paper the brand panel runs down every
 * page.
 */

/* ------------------------------------------
 * PRINT — brand panel down the start side
 * ------------------------------------------ */

function Panel({ ctx }: { ctx: PrintCtx; first: boolean }) {
  const { layout } = ctx;

  return (
    <aside
      className="absolute inset-y-0 start-0 flex flex-col items-center justify-between bg-(--mr-primary) text-center text-(--mr-on-primary)"
      style={{ width: MM(layout.panel), padding: `${MM(12)} ${MM(6)}` }}
    >
      <div className="flex flex-col items-center">
        <span aria-hidden="true" className="h-px bg-(--mr-accent)" style={{ width: MM(10) }} />
        <PrintBrand ctx={ctx} logoMm={18} nameSize={22} onDark className="mt-[4mm] flex flex-col items-center gap-[3mm]" nameClass="tracking-[0.06em] uppercase leading-tight" />
        {ctx.tagline && (
          <p className="mt-[2mm] text-(--mr-accent)" style={pa({ fontSize: PT(15) })}>
            {ctx.tagline}
          </p>
        )}
        <span aria-hidden="true" className="mt-[3mm] h-px bg-(--mr-accent)" style={{ width: MM(10) }} />
      </div>
      <svg viewBox="0 0 80 120" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true" className="text-(--mr-accent) opacity-70" style={{ width: MM(26) }}>
        <path d="M40 118 C 38 80, 44 46, 40 6" />
        <path d="M40 28 C 22 24, 14 12, 18 6 C 30 10, 38 18, 40 28Z M40 48 C 58 44, 66 32, 62 26 C 50 30, 42 38, 40 48Z M40 68 C 22 64, 14 52, 18 46 C 30 50, 38 58, 40 68Z M40 88 C 58 84, 66 72, 62 66 C 50 70, 42 78, 40 88Z" />
      </svg>
      <SidePanelFoot ctx={ctx} />
    </aside>
  );
}

function SidePanelFoot({ ctx }: { ctx: PrintCtx }) {
  const lines = contactLines(ctx.branding.contact);
  const footer = pickText(ctx.branding.texts.footer, ctx.language, ctx.menu.menu_languages);
  const qr = ctx.branding.print.includeQr && ctx.qrUrl;

  return (
    <div className="flex flex-col items-center gap-[2mm]" style={{ fontSize: PT(7.5) }}>
      {footer && (
        <p className="text-(--mr-accent)" style={pa({ fontSize: PT(13) })}>
          {footer}
        </p>
      )}
      {lines.map((line) => (
        <p key={line.key} className="inline-flex items-center gap-[1mm] opacity-90">
          {line.icons.map((Icon, index) => (
            <Icon key={index} className="size-[2.8mm]" aria-hidden />
          ))}
          <span dir="ltr">{line.text}</span>
        </p>
      ))}
      {qr && (
        <div className="mt-[1mm] flex flex-col items-center gap-[1mm]">
          <div className="rounded-[1.5mm] bg-white p-[1mm]">
            <QrCode value={qr} label={ctx.t("print.scanToOrder")} className="block size-[20mm]" />
          </div>
          <span className="font-bold tracking-wide uppercase" style={{ fontSize: PT(6.5) }}>
            {ctx.t("print.scanToOrder")}
          </span>
        </div>
      )}
    </div>
  );
}

function SectionHeading({ ctx, section, continued }: { ctx: PrintCtx; section: SectionView; continued: boolean }) {
  const name = continued ? ctx.t("print.continued", { name: section.name }) : section.name;
  const withImage = ctx.branding.print.categoryStyle === "title_image" && !continued;

  return (
    <div className="mb-[2mm]">
      {withImage && (
        <div className="mb-[2mm] overflow-hidden rounded-[2mm]" style={{ height: MM(22) }}>
          <PrintSectionPic ctx={ctx} section={section} className="size-full" />
        </div>
      )}
      <p className="tracking-[0.05em] text-(--mr-primary-text) uppercase" style={pSection({ fontSize: PT(continued ? 10 : 15) })}>
        {name}
      </p>
      <span aria-hidden="true" className="mt-[0.8mm] block h-[0.5mm] bg-(--mr-accent)" style={{ width: MM(9) }} />
    </div>
  );
}

function Item({ ctx, item }: { ctx: PrintCtx; item: ItemView }) {
  return (
    <div style={{ breakInside: "avoid", paddingBottom: MM(2.6) }}>
      <PrintText ctx={ctx} item={item} nameSize={10} />
    </div>
  );
}

export {
  Panel as SplitDecor,
  SectionHeading as SplitHeading,
  Item as SplitItem,
};
