import type {
  CSSProperties,
  ReactNode,
} from "react";

import type {
  ItemView,
} from "../menu/menu-model";

import {
  pickText,
} from "../menu/localized";

import {
  PrintBrand,
  PrintPic,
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
  QrCode,
} from "../print/QrCode";

import {
  CONTACT_ICONS,
  contactLines,
} from "../shared/contact";

/* ------------------------------------------
 * PRINT — the outside sheet
 * ------------------------------------------ */

function Panel({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`relative flex flex-1 flex-col overflow-hidden ${className}`} style={{ padding: MM(9), ...style }}>
      {children}
    </div>
  );
}

/*
 * flap (specials) · back (visit us) · cover —
 * in reading order, so a right-to-left menu
 * folds the other way, cover on the left.
 */
export function TrifoldOutside({ ctx, specials }: { ctx: PrintCtx; specials: ItemView[] }) {
  const contact = ctx.branding.contact;
  const lines = contactLines(contact);
  const address = pickText(contact.address, ctx.language, ctx.menu.menu_languages);
  const footer = pickText(ctx.branding.texts.footer, ctx.language, ctx.menu.menu_languages);
  const qr = ctx.branding.print.includeQr && ctx.qrUrl;

  return (
    <div className="flex size-full">
      <Panel>
        <p className="text-(--mr-accent-text)" style={pa({ fontSize: PT(20) })}>
          {ctx.t("print.specials")}
        </p>
        <div className="mt-[4mm] flex flex-col gap-[5mm]">
          {specials.slice(0, 4).map((item) => {
            const info = printItemInfo(ctx, item);

            return (
              <div key={item.id} className="flex items-center gap-[3mm]">
                <div className="shrink-0 overflow-hidden rounded-[1.5mm] shadow" style={{ width: MM(22), height: MM(22) }}>
                  <PrintPic ctx={ctx} item={item} className="size-full" />
                </div>
                <div className="min-w-0">
                  <p className="tracking-wide uppercase" style={pItem({ fontSize: PT(13) })}>
                    {item.name}
                  </p>
                  {info.description && <p className="line-clamp-2 text-(--mr-muted)" style={{ fontSize: PT(7.5) }}>{info.description}</p>}
                  <p className="font-extrabold text-(--mr-accent-text)" style={pPrice({ fontSize: PT(10.5) })}>
                    {info.price}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel className="bg-(--mr-primary) text-(--mr-on-primary)">
        <p className="text-center text-(--mr-surface)" style={pa({ fontSize: PT(22) })}>
          {ctx.t("print.visitUs")}
        </p>
        <div className="mt-[5mm] flex flex-col gap-[2.5mm]" style={{ fontSize: PT(9) }}>
          {address && (
            <p className="flex items-start gap-[2mm]">
              <CONTACT_ICONS.address className="mt-[0.5mm] size-[3.4mm] shrink-0" aria-hidden="true" />
              {address}
            </p>
          )}
          {lines.map((line) => (
            <p key={line.key} className="flex items-center gap-[2mm]">
              {line.icons.map((Icon, index) => (
                <Icon key={index} className="size-[3.4mm] shrink-0" aria-hidden />
              ))}
              <span dir="ltr">{line.text}</span>
            </p>
          ))}
        </div>
        {qr && (
          <div className="mt-auto flex flex-col items-center gap-[1.5mm]">
            <div className="rounded-[2mm] bg-white p-[1.5mm]">
              <QrCode value={qr} label={ctx.t("print.scanToOrder")} className="block size-[32mm]" />
            </div>
            <span className="font-bold tracking-wide uppercase" style={{ fontSize: PT(8) }}>
              {ctx.t("print.scanToOrder")}
            </span>
          </div>
        )}
        {footer && (
          <p className="mt-[4mm] text-center opacity-90" style={pa({ fontSize: PT(13) })}>
            {footer}
          </p>
        )}
      </Panel>

      <Panel className="items-center text-center">
        <svg viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full">
          <path d="M0 170 C 60 120, 120 230, 200 160 V300 H0 Z" fill="var(--mr-primary)" />
          <path d="M0 0 H200 V40 C 140 70, 70 10, 0 50 Z" fill="var(--mr-surface)" />
        </svg>
        <PrintBrand ctx={ctx} logoMm={22} nameSize={40} className="relative mt-[8mm] flex flex-col items-center gap-[3mm]" nameClass="tracking-wide uppercase leading-none text-(--mr-primary-text)" />
        {ctx.tagline && (
          <p className="relative mt-[2mm] text-(--mr-accent-text)" style={pa({ fontSize: PT(16) })}>
            {ctx.tagline}
          </p>
        )}
        <div className="relative mt-auto overflow-hidden rounded-full shadow-xl ring-[1.5mm] ring-(--mr-surface)" style={{ width: MM(58), height: MM(58) }}>
          <img src={ctx.coverUrl} alt="" className="size-full object-cover" />
        </div>
        <p className="relative mt-[4mm] tracking-[0.3em] text-(--mr-on-primary) uppercase" style={pSection({ fontSize: PT(14) })}>
          {ctx.t("print.menuWord")}
        </p>
      </Panel>
    </div>
  );
}
