import type {
  BrandingPrint,
  PrintStyle,
  PageSize,
} from "../branding/branding.types";

import type {
  SectionView,
} from "../menu/menu-model";

/*
 * ==========================================
 * PRINTED MENU → PAGES
 * ==========================================
 *
 * Paper doesn't scroll: sections are poured
 * into columns and pages of a fixed size.
 * Heights are estimated in millimetres from
 * what each block shows (a description wraps
 * by its length, a photo adds a row), close
 * enough that nothing is cut; a block never
 * splits, and a section title never sits
 * alone at the bottom of a column.
 */

export const PAGE_MM: Record<PageSize, { width: number; height: number }> = {
  a4: { width: 210, height: 297 },
  a5: { width: 148, height: 210 },
  letter: { width: 216, height: 279 },
};

export interface PrintLayout {
  page: { width: number; height: number };
  margin: number;
  columns: number;
  gap: number;

  /*
   * Usable height of a column on the first,
   * middle pages; the first page carries the
   * masthead (when the design has one).
   */
  firstHeight: number;
  height: number;

  /*
   * Contact + QR band at the end: across the
   * page, or (narrower, so taller) at the
   * foot of one column. false = the design
   * places them itself (side panel, back of
   * the brochure).
   */
  footer: boolean;
  footerHeight: number;
  footerColumnHeight: number;
  columnWidth: number;

  /*
   * A brand panel down the page's start side
   * (mm, 0 = none).
   */
  panel: number;
  masthead: boolean;
  landscape: boolean;
}

/*
 * Per design, measured on A4 (the real height
 * replaces it once drawn).
 */
const MASTHEAD_MM: Record<PrintStyle, number> = { editorial: 58, split: 0, app: 46, luxe: 64, pastel: 60, trifold: 0 };

export function printLayout(template: PrintStyle, print: Pick<BrandingPrint, "pageSize" | "includeQr">): PrintLayout {
  const runningFooter = 8;

  /*
   * Tri-fold: a landscape sheet folded in
   * three; inside, the three panels are the
   * columns. Cover, back and flap are on the
   * outside sheet (drawn by the design).
   */
  if (template === "trifold") {
    const size = PAGE_MM[print.pageSize === "letter" ? "letter" : "a4"];
    const page = { width: size.height, height: size.width };
    const margin = 9;
    const gap = 18;
    const inner = page.height - margin * 2 - runningFooter;

    return {
      page,
      margin,
      columns: 3,
      gap,
      firstHeight: inner,
      height: inner,
      footer: false,
      footerHeight: 0,
      footerColumnHeight: 0,
      columnWidth: (page.width - margin * 2 - gap * 2) / 3,
      panel: 0,
      masthead: false,
      landscape: true,
    };
  }

  const page = PAGE_MM[print.pageSize];
  const small = print.pageSize === "a5";
  const margin = small ? 10 : 14;
  const panel = template === "split" ? Math.round(page.width * (small ? 0.3 : 0.28)) : 0;
  const columns = small ? 1 : 2;
  const gap = columns > 1 ? 8 : 0;
  const inner = page.height - margin * 2 - runningFooter;
  const masthead = MASTHEAD_MM[template] * (small ? 0.8 : 1);
  const width = page.width - panel - margin * 2 - (panel ? margin * 0.5 : 0);

  return {
    page,
    margin,
    columns,
    gap,
    firstHeight: inner - masthead,
    height: inner,
    footer: template !== "split",
    footerHeight: template === "split" ? 0 : print.includeQr ? 34 : 22,
    footerColumnHeight: print.includeQr ? 40 : 30,
    columnWidth: (width - gap * (columns - 1)) / columns,
    panel,
    masthead: masthead > 0,
    landscape: false,
  };
}

export interface PrintShow {
  showImages: boolean;
  showDescriptions: boolean;
  showCalories?: boolean;
  showAllergens?: boolean;
  categoryStyle: BrandingPrint["categoryStyle"];

  /*
   * Each item also shows its name in the
   * menu's second language (one more line).
   */
  secondLanguage?: boolean;
}

const ITEM_GAP = 3.2;
const NAME_LINE = 6;
const TEXT_LINE = 4.2;
const SECOND_LINE = 4;
const META_LINE = 3.2;

/*
 * Measured on the rendered sample (an item
 * with a second-language name and one line
 * of description is 17.8 mm); a little over,
 * so a line is never cut.
 */
const SAFETY = 1.03;

/*
 * ~1.9 characters per millimetre of column at
 * the printed body size.
 */
export function itemHeight(description: string, columnWidth: number, show: PrintShow): number {
  const textWidth = show.showImages ? columnWidth - 22 : columnWidth;
  const perLine = Math.max(12, Math.floor(textWidth * 1.9));
  const lines = show.showDescriptions && description ? Math.min(3, Math.ceil(description.length / perLine)) : 0;
  const second = show.secondLanguage ? SECOND_LINE : 0;
  const meta = show.showCalories || show.showAllergens ? META_LINE : 0;
  const text = (NAME_LINE + second + lines * TEXT_LINE + meta) * SAFETY;

  return Math.max(text, show.showImages ? 16 : 0) + ITEM_GAP;
}

export function sectionTitleHeight(show: PrintShow): number {
  return show.categoryStyle === "title_image" ? 17 : 10;
}

/*
 * Real heights (mm) read from the rendered
 * blocks in the browser — exact for the
 * owner's fonts, words and photos. Without
 * them (tests, first frame) the estimates
 * above are used.
 */
export interface MeasuredSizes {
  masthead: number;
  continued: number;
  titles: Record<string, number>;
  items: Record<string, number>;
  footerWide: number;
  footerColumn: number;
}

export function withMeasured(layout: PrintLayout, sizes: MeasuredSizes | null | undefined): PrintLayout {
  if (!sizes) {
    return layout;
  }

  return {
    ...layout,
    firstHeight: layout.masthead ? layout.height - sizes.masthead : layout.height,
    footerHeight: layout.footer ? sizes.footerWide + 3 : 0,
    footerColumnHeight: layout.footer ? sizes.footerColumn : 0,
  };
}

export type PrintBlock =
  | { kind: "title"; sectionId: string; continued: boolean; height: number }
  | { kind: "item"; sectionId: string; itemId: string; height: number };

export interface PrintColumn {
  blocks: PrintBlock[];
  used: number;
}

export interface PrintPage {
  columns: PrintColumn[];
  first: boolean;

  /*
   * Where the contact / QR band sits on this
   * page: across it, at the foot of one
   * column, or not here.
   */
  footer: null | { placement: "wide" } | { placement: "column"; column: number };
}

export function paginate(sections: readonly SectionView[], estimated: PrintLayout, show: PrintShow, sizes?: MeasuredSizes | null): PrintPage[] {
  const layout = withMeasured(estimated, sizes);
  const continuedHeight = sizes?.continued ?? 9;
  const pages: PrintPage[] = [];
  let page: PrintPage | null = null;
  let column = 0;

  const newPage = () => {
    page = { columns: Array.from({ length: layout.columns }, () => ({ blocks: [], used: 0 })), first: pages.length === 0, footer: null };
    pages.push(page);
    column = 0;
  };

  const capacity = () => (page!.first ? layout.firstHeight : layout.height);

  const nextColumn = () => {
    column += 1;

    if (column >= layout.columns) {
      newPage();
    }
  };

  const fits = (height: number) => page!.columns[column].used + height <= capacity() || page!.columns[column].blocks.length === 0;

  const place = (block: PrintBlock) => {
    page!.columns[column].blocks.push(block);
    page!.columns[column].used += block.height;
  };

  newPage();

  for (const section of sections) {
    const titleHeight = sizes?.titles[section.id] ?? sectionTitleHeight(show);

    section.items.forEach((item, index) => {
      const height = sizes?.items[item.id] ?? itemHeight(item.description, layout.columnWidth, show);
      const needsTitle = index === 0;

      // the title travels with its first item
      const needed = needsTitle ? titleHeight + height : height;

      if (!fits(needed)) {
        nextColumn();
      }

      const current = page!.columns[column];
      const startsColumn = current.blocks.length === 0;

      if (needsTitle) {
        place({ kind: "title", sectionId: section.id, continued: false, height: titleHeight });
      } else if (startsColumn) {
        // a section going on in a new column says so
        place({ kind: "title", sectionId: section.id, continued: true, height: continuedHeight });
      }

      place({ kind: "item", sectionId: section.id, itemId: item.id, height });
    });
  }

  /*
   * The contact band, best first:
   * 1. columns poured evenly, band across the
   *    page under them;
   * 2. columns as filled (the last one is
   *    short), band at the foot of the
   *    roomiest one;
   * 3. even columns, band on a page of its own.
   */
  const last = pages[pages.length - 1];
  const height = last.first ? layout.firstHeight : layout.height;
  const filled = last.columns;

  if (!layout.footer) {
    last.columns = balanced(filled, layout.columns, height, continuedHeight) ?? filled;

    return pages;
  }
  const even = balanced(filled, layout.columns, height, continuedHeight) ?? filled;

  if (Math.min(...even.map((entry) => height - entry.used)) >= layout.footerHeight) {
    last.columns = even;
    last.footer = { placement: "wide" };

    return pages;
  }

  const rooms = filled.map((entry) => height - entry.used);
  const roomiest = rooms.indexOf(Math.max(...rooms));

  if (layout.columns > 1 && rooms[roomiest] >= layout.footerColumnHeight) {
    last.footer = { placement: "column", column: roomiest };

    return pages;
  }

  last.columns = even;
  pages.push({ columns: Array.from({ length: layout.columns }, () => ({ blocks: [], used: 0 })), first: false, footer: { placement: "wide" } });

  return pages;
}

/*
 * The last page poured evenly (like a
 * newspaper's last column), so the contact
 * band fits under short columns instead of
 * taking a page of its own. A title still
 * travels with its first item. null = can't
 * (one column, or it would overflow).
 */
function balanced(filled: PrintColumn[], columns: number, capacity: number, continuedHeight: number): PrintColumn[] | null {
  if (columns < 2) {
    return null;
  }

  const units: PrintBlock[][] = [];

  for (const block of filled.flatMap((column) => column.blocks)) {
    if (block.kind === "title" && block.continued) {
      continue;
    }

    const previous = units[units.length - 1];

    if (previous && previous.length === 1 && previous[0].kind === "title") {
      previous.push(block);
    } else {
      units.push([block]);
    }
  }

  const heightOf = (unit: PrintBlock[]) => unit.reduce((sum, block) => sum + block.height, 0);
  const total = units.reduce((sum, unit) => sum + heightOf(unit), 0);
  const target = Math.max(total / columns, ...units.map(heightOf));

  const poured: PrintColumn[] = Array.from({ length: columns }, () => ({ blocks: [], used: 0 }));
  let index = 0;

  for (const unit of units) {
    const height = heightOf(unit);

    if (poured[index].used + height > target + 0.01 && poured[index].blocks.length > 0 && index < columns - 1) {
      index += 1;
    }

    const column = poured[index];
    const first = unit[0];

    if (column.blocks.length === 0 && first.kind === "item") {
      column.blocks.push({ kind: "title", sectionId: first.sectionId, continued: true, height: continuedHeight });
      column.used += continuedHeight;
    }

    column.blocks.push(...unit);
    column.used += height;
  }

  /*
   * Big blocks can make an even pour overflow
   * the last column: keep the filled one then.
   */
  return poured.every((column) => column.used <= capacity) ? poured : null;
}
