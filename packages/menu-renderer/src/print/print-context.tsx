import type {
  ReactNode,
} from "react";

import type {
  MenuBranding,
  MenuTemplate,
} from "../branding/branding.types";

import type {
  MenuT,
} from "../i18n/use-menu-text";

import type {
  BranchMenuDto,
} from "../menu/branch-menu.types";

import type {
  ItemView,
  SectionView,
} from "../menu/menu-model";

import {
  ItemPicture,
} from "../shared/ItemPicture";

import {
  MenuArt,
} from "../shared/MenuArt";

import {
  mediaUrl,
} from "../shared/media";

import type {
  PrintLayout,
} from "./paginate";

import {
  MM,
  pBrand,
  pItem,
  pPrice,
  printItemInfo,
  PT,
} from "./print-style";


import {
  brandLayout,
  logoZoom,
} from "../shared/brand-layout";

/*
 * ==========================================
 * WHAT EVERY PRINTED PIECE READS
 * ==========================================
 */
export interface PrintCtx {
  template: MenuTemplate;
  branding: MenuBranding;
  t: MenuT;
  language: string;
  second: string | null;
  menu: BranchMenuDto;
  price: (units: bigint | null) => string;
  mediaBase?: string;
  layout: PrintLayout;
  name: string;
  tagline: string;
  qrUrl: string | null;

  /*
   * The design's cover photo.
   */
  coverUrl: string;
}

export function PrintPic({ ctx, item, cutout = false, className = "" }: { ctx: PrintCtx; item: ItemView; cutout?: boolean; className?: string }) {
  return <ItemPicture name={item.name} imageUrl={item.imageUrl} art={item.art} mediaBase={ctx.mediaBase} cutout={cutout} className={className} />;
}

export function PrintSectionPic({ ctx, section, cutout = false, className = "" }: { ctx: PrintCtx; section: SectionView; cutout?: boolean; className?: string }) {
  const src = mediaUrl(section.imageUrl, ctx.mediaBase);

  if (src) {
    return <img src={src} alt="" className={`${cutout ? "object-contain" : "object-cover"} ${className}`} />;
  }

  return section.art ? <MenuArt art={section.art} backdrop={!cutout} className={className} /> : null;
}

/*
 * The restaurant's mark on paper, honouring
 * the owner's "logo / name / both".
 */
export function PrintBrand({
  ctx,
  logoMm,
  nameSize,
  onDark = false,
  logoClass = "",
  nameClass = "",
  className = "",
  frame = true,
  after,
}: {
  ctx: PrintCtx;
  logoMm: number;
  nameSize: number;
  onDark?: boolean;
  logoClass?: string;
  nameClass?: string;
  className?: string;
  frame?: boolean;
  after?: ReactNode;
}) {
  const src = mediaUrl(onDark && ctx.branding.logoDarkUrl ? ctx.branding.logoDarkUrl : ctx.branding.logoUrl, ctx.mediaBase);
  const mark = ctx.branding.brandMark;
  const showLogo = Boolean(src) && mark !== "name";
  const showName = mark !== "logo" || !src;
  const layout = brandLayout(ctx.branding.logoPlacement, "mm");
  const round = frame && !layout.wide;

  return (
    <div className={layout.className ?? className}>
      {showLogo && (
        <div
          className={`flex shrink-0 items-center justify-center overflow-hidden ${round ? "rounded-full bg-(--mr-surface)" : ""} ${layout.wide ? "" : logoClass}`}
          style={{ ...(layout.logoStyle ?? { width: MM(logoMm), height: MM(logoMm) }), ...logoZoom(ctx.branding.logoScale) }}
        >
          <img src={src!} alt="" className={`size-full object-contain ${round ? "p-[12%]" : ""}`} />
        </div>
      )}
      {showName && (
        <p className={nameClass} style={pBrand({ fontSize: PT(nameSize) })}>
          {ctx.name}
        </p>
      )}
      {after}
    </div>
  );
}

/*
 * name ……… price, the second-language name,
 * the description and the meta line — the
 * text block most designs share.
 */
export function PrintText({
  ctx,
  item,
  nameClass = "",
  nameSize = 11,
  priceClass = "text-(--mr-primary-text)",
  leader = true,
}: {
  ctx: PrintCtx;
  item: ItemView;
  nameClass?: string;
  nameSize?: number;
  priceClass?: string;
  leader?: boolean;
}) {
  const info = printItemInfo(ctx, item);

  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline gap-[1.5mm]">
        <span className={`font-bold ${nameClass}`} style={pItem({ fontSize: PT(nameSize) })}>
          {item.name}
        </span>
        {info.badge && (
          <span className="font-bold tracking-wide text-(--mr-accent-text) uppercase" style={{ fontSize: PT(6.5) }}>
            {info.badge}
          </span>
        )}
        {leader ? <span className="mr-leader" aria-hidden="true" /> : <span className="flex-1" />}
        <span className={`font-bold whitespace-nowrap ${priceClass}`} style={pPrice({ fontSize: PT(10.5) })}>
          {info.price}
        </span>
      </div>
      {info.secondName && (
        <p lang={ctx.second ?? undefined} className="text-(--mr-muted)" style={{ fontSize: PT(8.5) }}>
          {info.secondName}
        </p>
      )}
      {info.description && (
        <p className="line-clamp-3 text-(--mr-muted)" style={{ fontSize: PT(8.5), lineHeight: 1.35 }}>
          {info.description}
        </p>
      )}
      {info.meta.length > 0 && (
        <p className="text-(--mr-muted)" style={{ fontSize: PT(7) }}>
          {info.meta.join(" · ")}
        </p>
      )}
    </div>
  );
}
