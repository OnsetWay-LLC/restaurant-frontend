import {
  createContext,
  useContext,
} from "react";

import type {
  BrandingDigital,
  BrandMark,
  LogoPlacement,
  MenuTemplate,
} from "../branding/branding.types";

import type {
  MenuT,
} from "../i18n/use-menu-text";

import type {
  SellableItem,
} from "../menu/menu-model";


import type {
  DesignRecipe,
} from "../branding/design-recipes";

/*
 * What every piece of the QR menu needs:
 * the look, what to show, the guest's
 * language and how to price.
 */
export interface DigitalBrand {
  name: string;
  tagline: string;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  mark: BrandMark;
  placement: LogoPlacement;
  scale: number;
}

export interface DigitalContextValue {
  template: MenuTemplate;
  display: BrandingDigital;
  brand: DigitalBrand;
  language: string;
  currency: string;
  t: MenuT;
  mediaBase?: string;
  price: (units: bigint | null) => string;
  delta: (units: bigint) => string;
  ordering: boolean;
  openItem: (item: SellableItem, source?: HTMLElement | null) => void;
  quickAdd: (item: SellableItem, source: HTMLElement | null) => void;

  /*
   * The guest's search (the app design shows a
   * search box; sections filter by it).
   */
  search: string;
  setSearch: (value: string) => void;

  /*
   * The host draws its own search box (the
   * online store): the design's box stays
   * hidden so the guest sees only one.
   */
  hostSearchBox: boolean;

  /*
   * "first" = the first section.
   */
  goToSection: (id: string) => void;

  /*
   * The menu's show-piece (first featured
   * item, else the first item): opening
   * pictures, covers.
   */
  cover: SellableItem | null;

  /*
   * The design's cover photo (its own, or the
   * owner's upload).
   */
  coverUrl: string;

  /*
   * The design's parts as the owner set them.
   */
  look: DesignRecipe;

  /*
   * Pictures of the first sections (photo
   * mosaics, icons).
   */
  sectionPhotos: string[];
}

export const DigitalContext = createContext<DigitalContextValue | null>(null);

export function useDigital(): DigitalContextValue {
  const value = useContext(DigitalContext);

  if (!value) {
    throw new Error("useDigital() outside <DigitalMenu>");
  }

  return value;
}

/*
 * An item goes straight to the cart only when
 * there is nothing to choose.
 */
export function canQuickAdd(item: SellableItem): boolean {
  if (!item.available || item.price === null) {
    return false;
  }

  return item.kind === "item" ? item.groups.every((group) => !group.required) : false;
}
