import type {
  Allergen,
  BranchMenuCategoryDto,
  BranchMenuComboDto,
  BranchMenuDto,
  BranchMenuItemDto,
  BranchMenuModifierGroupDto,
  ComboUnavailableReason,
  ItemUnavailableReason,
} from "./branch-menu.types";

import {
  pickText,
} from "./localized";

import {
  toUnits,
} from "./money";

import {
  SAMPLE_ART,
} from "./sample-menu";

import type {
  SampleArt,
} from "./sample-menu";


import {
  BUILDER_KINDS,
  isLayerArt,
} from "../builder/layer-art";

import type {
  BuilderKind,
  LayerArt,
} from "../builder/layer-art";

/*
 * ==========================================
 * BRANCH MENU → WHAT THE SCREENS DRAW
 * ==========================================
 *
 * One pass that picks the reader's language,
 * turns prices into units and flattens the
 * category tree into sections, so the
 * templates only lay things out.
 */

export interface OptionLayer {
  art: LayerArt | null;
  imageUrl: string | null;
  count: number;
}

export interface OptionView {
  id: string;
  name: string;
  delta: bigint;
  isDefault: boolean;
  available: boolean;

  /*
   * What the option adds to a dish being
   * built (null: nothing to draw).
   */
  layer: OptionLayer | null;
}

export interface GroupView {
  id: string;
  name: string;
  min: number;
  max: number;
  required: boolean;
  options: OptionView[];
}

interface SellableView {
  id: string;
  name: string;
  description: string;
  imageUrl: string | null;
  available: boolean;
  badge: string | null;
  featured: boolean;
  calories: number | null;
  allergens: Allergen[];
  art: SampleArt | null;
}

export interface ItemView extends SellableView {
  kind: "item";
  categoryId: string;
  price: bigint | null;
  isOpenPrice: boolean;
  minAmount: bigint | null;
  maxAmount: bigint | null;
  unavailableReason: ItemUnavailableReason | null;
  groups: GroupView[];

  /*
   * Shown being built while options are
   * picked ("build your order").
   */
  builder: BuilderKind | null;
}

export interface SlotItemView {
  itemId: string;
  name: string;
  delta: bigint;
  available: boolean;
  groups: GroupView[];
}

export interface SlotView {
  id: string;
  name: string;
  min: number;
  max: number;
  items: SlotItemView[];
}

export interface ComboView extends SellableView {
  kind: "combo";
  price: bigint | null;
  unavailableReason: ComboUnavailableReason | null;
  slots: SlotView[];
}

export type SellableItem = ItemView | ComboView;

export interface SectionView {
  id: string;
  name: string;

  /*
   * A sub-category shows under its parent's
   * name ("Drinks · Hot").
   */
  parentName: string | null;
  imageUrl: string | null;
  art: SampleArt | null;
  items: ItemView[];
}

export interface MenuView {
  language: string;
  dir: "rtl" | "ltr";
  currency: string;
  menuLanguages: string[];
  sections: SectionView[];
  combos: ComboView[];

  /*
   * Featured items and combos, for the top
   * carousel / the print cover.
   */
  featured: SellableItem[];
}

const RTL = new Set(["ar", "he", "fa", "ur"]);

export function directionOf(language: string): "rtl" | "ltr" {
  return RTL.has(language.split("-")[0]) ? "rtl" : "ltr";
}

const bySort = <T extends { sort_order: number }>(list: readonly T[]) => [...list].sort((a, b) => a.sort_order - b.sort_order);

function groupView(group: BranchMenuModifierGroupDto, language: string, languages: string[]): GroupView {
  return {
    id: group.id,
    name: pickText(group.names, language, languages, group.name),
    min: group.min_select,
    max: Math.max(group.max_select, 1),
    required: group.is_required || group.min_select > 0,
    options: bySort(group.options).map((option) => ({
      id: option.id,
      name: pickText(option.names, language, languages, option.name),
      delta: toUnits(option.price_delta) ?? 0n,
      isDefault: option.is_default,
      available: true,
      layer:
        isLayerArt(option.layer_art) || option.layer_image_url
          ? { art: isLayerArt(option.layer_art) ? option.layer_art : null, imageUrl: option.layer_image_url ?? null, count: Math.min(Math.max(option.layer_count ?? 1, 1), 4) }
          : null,
    })),
  };
}

function itemView(item: BranchMenuItemDto, categoryId: string, language: string, languages: string[]): ItemView {
  return {
    kind: "item",
    id: item.id,
    categoryId,
    name: pickText(item.names, language, languages, item.name),
    description: pickText(item.descriptions, language, languages, item.description ?? ""),
    imageUrl: item.image_url,
    available: item.available,
    unavailableReason: item.unavailable_reason,
    badge: item.badge_label ?? null,
    featured: item.is_featured ?? false,
    calories: item.calories,
    allergens: item.allergens ?? [],
    art: SAMPLE_ART[item.id] ?? null,
    price: toUnits(item.price),
    isOpenPrice: item.is_open_price,
    minAmount: toUnits(item.min_amount),
    maxAmount: toUnits(item.max_amount),
    groups: [...item.modifier_groups].sort((a, b) => a.display_order - b.display_order).map((group) => groupView(group, language, languages)),
    builder: item.builder && (BUILDER_KINDS as readonly string[]).includes(item.builder) ? item.builder : null,
  };
}

function comboView(combo: BranchMenuComboDto, language: string, languages: string[]): ComboView {
  return {
    kind: "combo",
    id: combo.id,
    name: pickText(combo.names, language, languages, combo.name),
    description: pickText(combo.descriptions, language, languages, combo.description ?? ""),
    imageUrl: combo.image_url,
    available: combo.available,
    unavailableReason: combo.unavailable_reason,
    badge: combo.badge_label,
    featured: combo.is_featured,
    calories: combo.calories,
    allergens: combo.allergens ?? [],
    art: SAMPLE_ART[combo.id] ?? null,
    // Menu v2.0 §2.14: `price` carries channel / branch / currency
    price: toUnits(combo.price ?? combo.base_price),
    slots: combo.slots.map((slot) => ({
      id: slot.id,
      name: pickText(slot.names, language, languages, slot.name),
      min: slot.min_select,
      max: Math.max(slot.max_select, 1),
      items: slot.items.map((entry) => ({
        itemId: entry.item_id,
        name: pickText(entry.names, language, languages, entry.name),
        delta: toUnits(entry.price_delta) ?? 0n,
        available: entry.available,
        groups: entry.modifier_groups.map((group) => groupView(group, language, languages)),
      })),
    })),
  };
}

function flatten(
  categories: readonly BranchMenuCategoryDto[],
  language: string,
  languages: string[],
  parentName: string | null,
  out: SectionView[],
): SectionView[] {
  for (const category of bySort(categories)) {
    const name = pickText(category.names, language, languages, category.name);
    // items come in the server's order (sort_order applied there)
    const items = category.items.map((item) => itemView(item, category.id, language, languages));

    if (items.length) {
      out.push({
        id: category.id,
        name,
        parentName,
        imageUrl: category.image_url,
        art: SAMPLE_ART[category.id] ?? null,
        items,
      });
    }

    flatten(category.children ?? [], language, languages, name, out);
  }

  return out;
}

export interface BuildMenuOptions {
  /*
   * Unavailable items stay on the screen,
   * greyed with the reason (default). Print
   * leaves them out.
   */
  includeUnavailable?: boolean;
}

export function buildMenuView(menu: BranchMenuDto, language: string, { includeUnavailable = true }: BuildMenuOptions = {}): MenuView {
  const languages = menu.menu_languages.length ? menu.menu_languages : [language];
  const keep = <T extends { available: boolean }>(list: T[]) => (includeUnavailable ? list : list.filter((entry) => entry.available));

  const sections = flatten(menu.categories, language, languages, null, [])
    .map((section) => ({ ...section, items: keep(section.items) }))
    .filter((section) => section.items.length > 0);

  const combos = keep(bySort(menu.combos).map((combo) => comboView(combo, language, languages)));

  const featured: SellableItem[] = [
    ...combos.filter((combo) => combo.featured && combo.available),
    ...sections.flatMap((section) => section.items).filter((item) => item.featured && item.available),
  ];

  return {
    language,
    dir: directionOf(language),
    currency: menu.currency_code,
    menuLanguages: languages,
    sections,
    combos,
    featured,
  };
}
