import type {
  PrintStyle,
} from "../branding/branding.types";

import {
  DesignBackdrop,
  DesignLead,
  DesignSection,
} from "./parts/composed";

import {
  DesignHero,
} from "./parts/heroes";

import {
  DesignNav,
} from "./parts/navs";

import type {
  DigitalTemplate,
  PrintPieces,
} from "./template-types";

import {
  EditorialHeading,
  EditorialItem,
  EditorialMasthead,
} from "./editorial";

import {
  SplitDecor,
  SplitHeading,
  SplitItem,
} from "./split";

import {
  AppHeading,
  AppItem,
  AppMasthead,
} from "./app";

import {
  LuxeDecor,
  LuxeHeading,
  LuxeItem,
  LuxeMasthead,
} from "./luxe";

import {
  PastelHeading,
  PastelItem,
  PastelMasthead,
} from "./pastel";

import {
  TrifoldDecor,
  TrifoldHeading,
  TrifoldItem,
} from "./trifold";

/*
 * ==========================================
 * EVERY DESIGN, BY ID
 * ==========================================
 *
 * The QR menu: one composed design for all.
 * Paper: six print styles, each from its
 * design file's print pieces.
 */
const NO_MASTHEAD = () => null;

/*
 * Every design draws its QR menu from the same
 * parts (templates/parts), following its
 * recipe (branding/design-recipes.ts) and the
 * owner's swaps.
 */
export const DESIGN: DigitalTemplate = {
  Hero: DesignHero,
  Nav: DesignNav,
  chip: () => "",
  Lead: DesignLead,
  Section: DesignSection,
  Backdrop: DesignBackdrop,
  sheet: "photo",
};

export const PRINT_TEMPLATES: Record<PrintStyle, PrintPieces> = {
  editorial: {
    Masthead: EditorialMasthead,
    SectionHeading: EditorialHeading,
    Item: EditorialItem,
    mastheadMm: 58,
  },
  split: {
    Masthead: NO_MASTHEAD,
    SectionHeading: SplitHeading,
    Item: SplitItem,
    Decor: SplitDecor,
    mastheadMm: 0,
  },
  app: {
    Masthead: AppMasthead,
    SectionHeading: AppHeading,
    Item: AppItem,
    mastheadMm: 46,
  },
  luxe: {
    Masthead: LuxeMasthead,
    SectionHeading: LuxeHeading,
    Item: LuxeItem,
    Decor: LuxeDecor,
    mastheadMm: 64,
  },
  pastel: {
    Masthead: PastelMasthead,
    SectionHeading: PastelHeading,
    Item: PastelItem,
    mastheadMm: 60,
  },
  trifold: {
    Masthead: NO_MASTHEAD,
    SectionHeading: TrifoldHeading,
    Item: TrifoldItem,
    Decor: TrifoldDecor,
    mastheadMm: 0,
  },
};
