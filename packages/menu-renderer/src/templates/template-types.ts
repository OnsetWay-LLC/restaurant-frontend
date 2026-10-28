import type {
  ComponentType,
} from "react";

import type {
  ComboView,
  SectionView,
  SellableItem,
} from "../menu/menu-model";

import type {
  PrintCtx,
} from "../print/print-context";

/*
 * ==========================================
 * WHAT A DESIGN PROVIDES
 * ==========================================
 *
 * The QR menu's behaviour (cart, sheets,
 * scroll spy, language switch, opening) is
 * shared; a design supplies how it LOOKS.
 */
export interface NavProps {
  sections: { id: string; name: string; section: SectionView | null }[];
  activeId: string | null;
  onPick: (id: string) => void;
}

export interface DigitalTemplate {
  /*
   * Top of the menu, above the sticky bar.
   */
  Hero: ComponentType;

  /*
   * Section switcher inside the sticky bar
   * (chips by default; the app design uses
   * round picture icons).
   */
  Nav?: ComponentType<NavProps>;
  chip: (active: boolean) => string;

  /*
   * Under the bar: picks, meal deals, search…
   */
  Lead: ComponentType<{ featured: SellableItem[]; combos: ComboView[] }>;
  Section: ComponentType<{ section: SectionView; index: number }>;

  /*
   * Drawn behind the whole menu (patterns).
   */
  Backdrop?: ComponentType;

  /*
   * Item sheet header: a framed photo, or the
   * picture standing on a color stage.
   */
  sheet: "photo" | "stage";
}

export interface PrintPieces {
  /*
   * First page head (logo / name / tagline).
   */
  Masthead: ComponentType<{ ctx: PrintCtx; name: string; tagline: string }>;
  SectionHeading: ComponentType<{ ctx: PrintCtx; section: SectionView; continued: boolean }>;
  Item: ComponentType<{ ctx: PrintCtx; item: import("../menu/menu-model").ItemView }>;

  /*
   * Decoration over the page (frames, corner
   * shapes), drawn under the content.
   */
  Decor?: ComponentType<{ ctx: PrintCtx; first: boolean }>;

  /*
   * Estimated masthead height (mm) before the
   * real one is measured.
   */
  mastheadMm: number;
}
