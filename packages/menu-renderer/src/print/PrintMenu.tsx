import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  CSSProperties,
} from "react";

import type {
  LocalizedText,
  MenuBranding,
} from "../branding/branding.types";

import {
  printsAsTrifold,
} from "../branding/templates";

import {
  useMenuText,
} from "../i18n/use-menu-text";

import type {
  BranchMenuDto,
} from "../menu/branch-menu.types";

import {
  pickText,
} from "../menu/localized";

import {
  buildMenuView,
} from "../menu/menu-model";

import type {
  ItemView,
  SectionView,
} from "../menu/menu-model";

import {
  formatMenuPrice,
} from "../menu/money";

import {
  CONTACT_ICONS,
  contactFor,
  contactLines,
  hasContact,
} from "../shared/contact";

import type {
  ContactLine,
} from "../shared/contact";

import {
  MenuThemeRoot,
} from "../shared/MenuThemeRoot";

import {
  PRINT_TEMPLATES,
} from "../templates/registry";

import type {
  PrintPieces,
} from "../templates/template-types";

import {
  TrifoldOutside,
} from "../templates/trifold-outside";

import {
  paginate,
  printLayout,
} from "./paginate";

import type {
  MeasuredSizes,
  PrintBlock,
  PrintPage,
} from "./paginate";

import {
  PrintBrand,
} from "./print-context";

import {
  MM,
  pBrand,
  PT,
} from "./print-style";

import type {
  PrintCtx,
} from "./print-context";

import {
  QrCode,
} from "./QrCode";


import {
  printStyleOf,
} from "../branding/design-recipes";

import {
  coverPhoto,
  withSectionPhotos,
} from "../photos/menu-photos";

/*
 * ==========================================
 * THE PRINTED MENU
 * ==========================================
 *
 * True-size pages (millimetres), cut by
 * paginate() with the real heights measured
 * in the browser. With two menu languages,
 * each item shows its name in the second one
 * too — one sheet serves every guest. Sold-out
 * items are left off paper.
 *
 * The design gives the masthead, section
 * titles, items and page decoration; the
 * tri-fold adds its outside sheet (cover,
 * back, flap).
 */
export interface PrintMenuProps {
  branding: MenuBranding;
  menu: BranchMenuDto;

  /*
   * Main language of the sheet (default: the
   * menu's first).
   */
  language?: string;

  /*
   * One language only ("print in English
   * alone"): the second-language line under
   * each name goes away. Default: both.
   */
  singleLanguage?: boolean;
  restaurantName: string | LocalizedText;
  mediaBase?: string;

  /*
   * Where the QR leads (the branch's QR menu).
   * null → no QR even if enabled.
   */
  qrUrl?: string | null;
  className?: string;
  style?: CSSProperties;
}

/* ---------- contact + QR band ---------- */

function ContactRow({ line, icon }: { line: ContactLine; icon: string }) {
  return (
    <span className="inline-flex items-center gap-[1.2mm]">
      {line.icons.map((Icon, index) => (
        <Icon key={index} className={icon} aria-hidden />
      ))}
      <span dir="ltr">{line.text}</span>
    </span>
  );
}

/*
 * Across the page (wide) or at the foot of a
 * column (narrow: smaller QR and text, so it
 * stays short).
 */
function FooterBand({ ctx, narrow = false }: { ctx: PrintCtx; narrow?: boolean }) {
  const contact = ctx.branding.contact;
  const address = pickText(contact.address, ctx.language, ctx.menu.menu_languages);
  const footer = pickText(ctx.branding.texts.footer, ctx.language, ctx.menu.menu_languages);
  const qr = ctx.branding.print.includeQr && ctx.qrUrl;
  const lines = contactLines(contact);

  if (!hasContact(contact) && !qr && !footer) {
    return null;
  }

  const icon = narrow ? "size-[2.6mm] shrink-0" : "size-[3mm] shrink-0";

  return (
    <div
      className={`flex items-center rounded-[3mm] bg-(--mr-surface) ring-1 ring-(--mr-border) ${narrow ? "gap-[3mm] p-[3mm]" : "mt-auto gap-[4mm] p-[4mm]"}`}
      style={{ breakInside: "avoid" }}
    >
      <div className="min-w-0 flex-1 space-y-[1.2mm]" style={{ fontSize: PT(narrow ? 7.5 : 8.5) }}>
        <p className="font-bold" style={pBrand({ fontSize: PT(narrow ? 10.5 : 12) })}>
          {ctx.name}
        </p>
        <div className="flex flex-wrap gap-x-[3mm] gap-y-[0.8mm]">
          {lines.map((line) => (
            <ContactRow key={line.key} line={line} icon={icon} />
          ))}
        </div>
        {address && (
          <span className="inline-flex items-center gap-[1.2mm]">
            <CONTACT_ICONS.address className={icon} aria-hidden="true" />
            {address}
          </span>
        )}
        {footer && <p className="italic opacity-80">{footer}</p>}
      </div>
      {qr && (
        <div className="flex shrink-0 flex-col items-center gap-[1mm]">
          <div className="overflow-hidden rounded-[1.5mm] bg-white p-[1mm]">
            <QrCode value={qr} label={ctx.t("print.scanToOrder")} className={`block ${narrow ? "size-[17mm]" : "size-[22mm]"}`} />
          </div>
          <span className="font-bold tracking-wide uppercase" style={{ fontSize: PT(narrow ? 6 : 7) }}>
            {ctx.t("print.scanToOrder")}
          </span>
        </div>
      )}
    </div>
  );
}

/* ---------- back cover ---------- */

/*
 * When the contact band gets a page to
 * itself, the page becomes a back cover:
 * the restaurant's mark, a big QR and the
 * ways to reach it, centred.
 */
function BackCover({ ctx }: { ctx: PrintCtx }) {
  const contact = ctx.branding.contact;
  const address = pickText(contact.address, ctx.language, ctx.menu.menu_languages);
  const footer = pickText(ctx.branding.texts.footer, ctx.language, ctx.menu.menu_languages);
  const qr = ctx.branding.print.includeQr && ctx.qrUrl;
  const icon = "size-[3.6mm] shrink-0";

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[7mm] text-center">
      <PrintBrand ctx={ctx} logoMm={26} nameSize={30} className="flex flex-col items-center gap-[3mm]" logoClass="ring-[0.6mm] ring-(--mr-accent)" nameClass="text-(--mr-primary-text)" />
      {ctx.tagline && <p className="-mt-[5mm] text-(--mr-muted)" style={{ fontSize: PT(11) }}>{ctx.tagline}</p>}

      {qr && (
        <div className="flex flex-col items-center gap-[2mm]">
          <div className="rounded-[3mm] bg-white p-[2mm] shadow-sm ring-1 ring-(--mr-border)">
            <QrCode value={qr} label={ctx.t("print.scanToOrder")} className="block size-[48mm]" />
          </div>
          <span className="rounded-full bg-(--mr-primary) px-[4mm] py-[1.2mm] font-bold tracking-wide text-(--mr-on-primary) uppercase" style={{ fontSize: PT(10) }}>
            {ctx.t("print.scanToOrder")}
          </span>
        </div>
      )}

      <div className="flex max-w-[140mm] flex-wrap justify-center gap-x-[5mm] gap-y-[2mm] text-(--mr-text)" style={{ fontSize: PT(10) }}>
        {contactLines(contact).map((line) => (
          <ContactRow key={line.key} line={line} icon={icon} />
        ))}
      </div>
      {address && (
        <span className="inline-flex items-center gap-[1.5mm]" style={{ fontSize: PT(10) }}>
          <CONTACT_ICONS.address className={icon} aria-hidden="true" />
          {address}
        </span>
      )}
      {footer && <p className="text-(--mr-muted) italic" style={{ fontSize: PT(11) }}>{footer}</p>}
    </div>
  );
}

/* ---------- one page ---------- */

function pageStyle(ctx: PrintCtx): CSSProperties {
  const { layout } = ctx;

  return {
    width: MM(layout.page.width),
    height: MM(layout.page.height),
    padding: MM(layout.margin),
    paddingInlineStart: layout.panel ? MM(layout.panel + layout.margin) : MM(layout.margin),
    ["--mr-margin" as string]: MM(layout.margin),
  };
}

const PAGE_CLASS = "mr-print-page relative flex flex-col overflow-hidden bg-(--mr-bg) text-(--mr-text) shadow-[0_6px_30px_rgba(0,0,0,0.18)]";

function Page({
  ctx,
  pieces,
  page,
  index,
  count,
  sections,
}: {
  ctx: PrintCtx;
  pieces: PrintPieces;
  page: PrintPage;
  index: number;
  count: number;
  sections: Map<string, SectionView>;
}) {
  const { layout } = ctx;
  const backCover = !page.first && page.footer !== null && page.columns.every((column) => column.blocks.length === 0);
  const { Masthead, SectionHeading, Item, Decor } = pieces;

  const block = (entry: PrintBlock) => {
    const section = sections.get(entry.sectionId);

    if (!section) {
      return null;
    }

    if (entry.kind === "title") {
      return <SectionHeading key={`${entry.sectionId}-title-${entry.continued}`} ctx={ctx} section={section} continued={entry.continued} />;
    }

    const item = section.items.find((candidate) => candidate.id === entry.itemId);

    return item ? <Item key={item.id} ctx={ctx} item={item} /> : null;
  };

  return (
    <section className={PAGE_CLASS} style={pageStyle(ctx)}>
      {Decor && <Decor ctx={ctx} first={page.first} />}

      {page.first && layout.masthead ? (
        <Masthead ctx={ctx} name={ctx.name} tagline={ctx.tagline} />
      ) : (
        !backCover &&
        !layout.panel && (
          <p className="relative mb-[4mm] text-center tracking-[0.2em] text-(--mr-muted) uppercase" style={pBrand({ fontSize: PT(8) })}>
            {ctx.name}
          </p>
        )
      )}

      {backCover && <BackCover ctx={ctx} />}

      <div className="relative grid min-h-0 items-start" style={{ gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`, columnGap: MM(layout.gap) }}>
        {page.columns.map((column, columnIndex) => (
          <div key={columnIndex} className="flex min-w-0 flex-col">
            {column.blocks.map(block)}
            {layout.footer && page.footer?.placement === "column" && page.footer.column === columnIndex && (
              <div className="mt-[3mm]">
                <FooterBand ctx={ctx} narrow />
              </div>
            )}
          </div>
        ))}
      </div>

      {layout.footer && page.footer?.placement === "wide" && !backCover && <FooterBand ctx={ctx} />}

      <div className="relative mt-auto flex items-center justify-between pt-[3mm] text-(--mr-muted)" style={{ fontSize: PT(7) }}>
        <span>{ctx.t("print.pricesIn", { currency: ctx.menu.currency_code })}</span>
        {count > 1 && <span dir="ltr">{ctx.t("print.page", { page: index + 1, pages: count })}</span>}
      </div>
    </section>
  );
}

/* ---------- measuring pass ---------- */

const PX_PER_MM = 96 / 25.4;

/*
 * Every block drawn once, hidden, at its real
 * width, so the pages are cut with the true
 * heights of the owner's words, fonts and
 * photos. Read again when the fonts arrive
 * (the box changes size).
 */
function Measurer({
  ctx,
  pieces,
  sections,
  onMeasured,
}: {
  ctx: PrintCtx;
  pieces: PrintPieces;
  sections: SectionView[];
  onMeasured: (sizes: MeasuredSizes) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { layout } = ctx;
  const { Masthead, SectionHeading, Item } = pieces;

  useLayoutEffect(() => {
    const node = box.current;

    if (!node) {
      return;
    }

    let cancelled = false;

    const read = () => {
      if (cancelled) {
        return;
      }

      const mm = (px: number) => Math.round((px / PX_PER_MM) * 10) / 10;
      const one = (key: string) => node.querySelector<HTMLElement>(`[data-measure="${key}"]`)?.offsetHeight ?? 0;
      const all = (attribute: string) =>
        Object.fromEntries(
          [...node.querySelectorAll<HTMLElement>(`[${attribute}]`)].map((element) => [element.getAttribute(attribute)!, mm(element.offsetHeight)]),
        );

      onMeasured({
        // the masthead box starts after the page's top margin
        masthead: Math.max(0, mm(one("masthead")) - layout.margin),
        continued: mm(one("continued")),
        titles: all("data-measure-title"),
        items: all("data-measure-item"),
        footerWide: mm(one("footer-wide")),
        footerColumn: mm(one("footer-column")),
      });
    };

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(read);

    observer?.observe(node);
    void document.fonts?.ready.then(read);
    read();

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [onMeasured, layout.margin]);

  const inner = MM(layout.page.width - layout.margin * 2 - (layout.panel ? layout.panel + layout.margin * 0.5 : 0));
  const column = MM(layout.columnWidth);
  const flow = { display: "flow-root" } as const;

  return (
    <div ref={box} aria-hidden="true" className="mr-measure pointer-events-none invisible absolute start-0 top-0 -z-10">
      {layout.masthead && (
        <div data-measure="masthead" style={{ ...flow, width: MM(layout.page.width), padding: `${MM(layout.margin)} ${MM(layout.margin)} 0`, ["--mr-margin" as string]: MM(layout.margin) }}>
          <Masthead ctx={ctx} name={ctx.name} tagline={ctx.tagline} />
        </div>
      )}
      {layout.footer && (
        <>
          <div data-measure="footer-wide" style={{ ...flow, width: inner }}>
            <FooterBand ctx={ctx} />
          </div>
          <div data-measure="footer-column" style={{ ...flow, width: column }}>
            <div className="mt-[3mm]">
              <FooterBand ctx={ctx} narrow />
            </div>
          </div>
        </>
      )}
      <div style={{ width: column }}>
        {sections[0] && (
          <div data-measure="continued" style={flow}>
            <SectionHeading ctx={ctx} section={sections[0]} continued />
          </div>
        )}
        {sections.map((section) => (
          <div key={section.id}>
            <div data-measure-title={section.id} style={flow}>
              <SectionHeading ctx={ctx} section={section} continued={false} />
            </div>
            {section.items.map((item) => (
              <div key={item.id} data-measure-item={item.id} style={flow}>
                <Item ctx={ctx} item={item} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/*
 * The tri-fold's flap: featured dishes, else
 * the first ones.
 */
function specialsOf(sections: SectionView[]): ItemView[] {
  const items = sections.flatMap((section) => section.items);
  const featured = items.filter((item) => item.featured);

  return (featured.length ? featured : items).slice(0, 4);
}

export function PrintMenu({ branding: given, menu, language, singleLanguage = false, restaurantName, mediaBase, qrUrl = null, className = "", style }: PrintMenuProps) {
  const branding = useMemo(() => ({ ...given, contact: contactFor(given.contact, "print") }), [given]);
  const main = language && menu.menu_languages.includes(language) ? language : (menu.menu_languages[0] ?? "en");
  const second = singleLanguage ? null : (menu.menu_languages.find((code) => code !== main) ?? null);
  const { t, ready } = useMenuText(main);

  const view = useMemo(() => withSectionPhotos(buildMenuView(menu, main, { includeUnavailable: false }), branding), [menu, main, branding]);
  const printStyle = printStyleOf(branding);
  const layout = useMemo(() => printLayout(printStyle, branding.print), [printStyle, branding.print]);
  const pieces = PRINT_TEMPLATES[printStyle];
  const [sizes, setSizes] = useState<MeasuredSizes | null>(null);

  // only a real change re-cuts the pages (the observer fires often)
  const onMeasured = useCallback((next: MeasuredSizes) => {
    setSizes((current) => (current && JSON.stringify(current) === JSON.stringify(next) ? current : next));
  }, []);

  const pages = useMemo(
    () => paginate(view.sections, layout, { ...branding.print, secondLanguage: second !== null }, sizes),
    [view.sections, layout, branding.print, second, sizes],
  );
  const sections = useMemo(() => new Map(view.sections.map((section) => [section.id, section])), [view.sections]);

  const ctx: PrintCtx = {
    template: branding.template,
    branding,
    t,
    language: main,
    second,
    menu,
    price: (units) => formatMenuPrice(units, view.currency, main),
    mediaBase,
    layout,
    name:
      pickText(branding.texts.name, main, view.menuLanguages) ||
      (typeof restaurantName === "string" ? restaurantName : pickText(restaurantName, main, view.menuLanguages)),
    tagline: pickText(branding.texts.tagline, main, view.menuLanguages),
    qrUrl,
    coverUrl: coverPhoto(branding, mediaBase),
  };

  const trifold = printsAsTrifold(printStyle);

  return (
    <MenuThemeRoot branding={branding} medium="print" language={main} dir={view.dir} className={`mr-print-root relative flex flex-col items-center gap-[8mm] bg-transparent! ${className}`} style={style}>
      {ready && <Measurer ctx={ctx} pieces={pieces} sections={view.sections} onMeasured={onMeasured} />}
      {ready && sizes && trifold && (
        <section className={PAGE_CLASS} style={{ width: MM(layout.page.width), height: MM(layout.page.height) }}>
          <TrifoldOutside ctx={ctx} specials={specialsOf(view.sections)} />
        </section>
      )}
      {ready &&
        sizes &&
        pages.map((page, index) => <Page key={index} ctx={ctx} pieces={pieces} page={page} index={index} count={pages.length} sections={sections} />)}
    </MenuThemeRoot>
  );
}

/*
 * ==========================================
 * ON SCREEN: PAGES SCALED TO THE BOX
 * ==========================================
 */
export function PrintPreview(props: PrintMenuProps) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const outer = box.current;
    const content = inner.current;

    if (!outer || !content || typeof ResizeObserver === "undefined") {
      return;
    }

    const measure = () => {
      // the pages' own width (the hidden measuring pass is absolute, so
      // it doesn't count); the box is the space we have
      const natural = content.offsetWidth || 1;
      const next = Math.min(1, outer.clientWidth / natural);

      setScale(next);
      setHeight(content.offsetHeight * next);
    };

    const observer = new ResizeObserver(measure);

    observer.observe(outer);
    observer.observe(content);
    measure();

    return () => observer.disconnect();
  }, []);

  /*
   * Pinned to the box's middle by physical
   * left / translate, so right-to-left pages
   * don't spill out of the box.
   */
  return (
    <div ref={box} className="mr-print-box relative w-full overflow-hidden" style={{ height }}>
      <div
        ref={inner}
        className="mr-print-scaler absolute top-0 w-max"
        style={{ left: "50%", transform: `translateX(-50%) scale(${scale})`, transformOrigin: "top center" }}
      >
        <PrintMenu {...props} />
      </div>
    </div>
  );
}
