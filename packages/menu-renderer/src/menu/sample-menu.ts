import type {
  Allergen,
  BranchMenuCategoryDto,
  BranchMenuComboDto,
  BranchMenuDto,
  BranchMenuItemDto,
  BranchMenuModifierGroupDto,
} from "./branch-menu.types";

import type {
  BuilderOffer,
  LocalizedText,
} from "../branding/branding.types";

import {
  builderGroupDtos,
  BUILDER_DISHES,
} from "../builder/ingredients";

import {
  BUILDER_KINDS,
} from "../builder/layer-art";


import {
  photoUrl,
} from "../photos/photo-library";

import type {
  PhotoKey,
} from "../photos/photo-library";

/*
 * ==========================================
 * SAMPLE MENU (preview before any item)
 * ==========================================
 *
 * The owner picks a look BEFORE adding items,
 * so the preview needs something to show: a
 * small café-restaurant in Arabic and
 * English, in the real branch-menu shape.
 *
 * Real photos (photos/photo-library.ts), a
 * drawing as fallback (SAMPLE_ART), two dishes
 * to build ("build your order"); the screens
 * say clearly that it's an example.
 */

export const SAMPLE_ART_KINDS = ["coffee", "cold-drink", "burger", "salad", "dessert", "combo"] as const;

export type SampleArt = (typeof SAMPLE_ART_KINDS)[number];

type Bi = { ar: string; en: string };

interface SampleItem {
  id: string;
  name: Bi;
  description: Bi;
  price: string;
  calories?: number;
  allergens?: Allergen[];
  badge?: Bi;
  featured?: boolean;

  /*
   * Shown being built ("build your order").
   */
  builder?: "burger" | "pizza";
  modifiers?: BranchMenuModifierGroupDto[];
}

interface SampleCategory {
  id: string;
  art: SampleArt;
  name: Bi;
  items: SampleItem[];
}

const SIZE_GROUP: BranchMenuModifierGroupDto = {
  id: "sample-group-size",
  name: "Size",
  names: { ar: "الحجم", en: "Size" },
  min_select: 1,
  max_select: 1,
  is_required: true,
  display_order: 0,
  options: [
    { id: "sample-size-s", name: "Small", names: { ar: "صغير", en: "Small" }, price_delta: "0.0000", is_default: false, sort_order: 0 },
    { id: "sample-size-m", name: "Medium", names: { ar: "وسط", en: "Medium" }, price_delta: "0.5000", is_default: true, sort_order: 1 },
    { id: "sample-size-l", name: "Large", names: { ar: "كبير", en: "Large" }, price_delta: "1.0000", is_default: false, sort_order: 2 },
  ],
};

const MILK_GROUP: BranchMenuModifierGroupDto = {
  id: "sample-group-milk",
  name: "Milk",
  names: { ar: "نوع الحليب", en: "Milk" },
  min_select: 0,
  max_select: 1,
  is_required: false,
  display_order: 1,
  options: [
    { id: "sample-milk-oat", name: "Oat milk", names: { ar: "حليب الشوفان", en: "Oat milk" }, price_delta: "0.5000", is_default: false, sort_order: 0 },
    { id: "sample-milk-almond", name: "Almond milk", names: { ar: "حليب اللوز", en: "Almond milk" }, price_delta: "0.5000", is_default: false, sort_order: 1 },
  ],
};

const DONENESS_GROUP: BranchMenuModifierGroupDto = {
  id: "sample-group-doneness",
  name: "Doneness",
  names: { ar: "درجة الاستواء", en: "Doneness" },
  min_select: 1,
  max_select: 1,
  is_required: true,
  display_order: 0,
  options: [
    { id: "sample-done-medium", name: "Medium", names: { ar: "متوسط", en: "Medium" }, price_delta: "0.0000", is_default: true, sort_order: 0 },
    { id: "sample-done-well", name: "Well done", names: { ar: "مستوٍ جيدًا", en: "Well done" }, price_delta: "0.0000", is_default: false, sort_order: 1 },
  ],
};

const EXTRAS_GROUP: BranchMenuModifierGroupDto = {
  id: "sample-group-extras",
  name: "Extras",
  names: { ar: "إضافات", en: "Extras" },
  min_select: 0,
  max_select: 3,
  is_required: false,
  display_order: 1,
  options: [
    { id: "sample-extra-cheese", name: "Extra cheese", names: { ar: "جبنة إضافية", en: "Extra cheese" }, price_delta: "0.5000", is_default: false, sort_order: 0 },
    { id: "sample-extra-jalapeno", name: "Jalapeño", names: { ar: "هالبينو", en: "Jalapeño" }, price_delta: "0.2500", is_default: false, sort_order: 1 },
    { id: "sample-extra-no-onion", name: "No onion", names: { ar: "بدون بصل", en: "No onion" }, price_delta: "0.0000", is_default: false, sort_order: 2 },
  ],
};

const BESTSELLER: Bi = { ar: "الأكثر مبيعًا", en: "Bestseller" };
const NEW: Bi = { ar: "جديد", en: "New" };

const CATEGORIES: SampleCategory[] = [
  {
    id: "sample-cat-coffee",
    art: "coffee",
    name: { ar: "القهوة", en: "Coffee" },
    items: [
      { id: "sample-espresso", name: { ar: "إسبريسو", en: "Espresso" }, description: { ar: "جرعة مركّزة من حبوب محمّصة يوميًا.", en: "A rich shot of beans roasted daily." }, price: "1.7500", calories: 5, modifiers: [SIZE_GROUP] },
      { id: "sample-cappuccino", name: { ar: "كابتشينو", en: "Cappuccino" }, description: { ar: "إسبريسو مع حليب مبخّر ورغوة كثيفة.", en: "Espresso, steamed milk and a thick foam." }, price: "2.7500", calories: 120, allergens: ["dairy"], badge: BESTSELLER, featured: true, modifiers: [SIZE_GROUP, MILK_GROUP] },
      { id: "sample-latte", name: { ar: "لاتيه بالفانيلا", en: "Vanilla latte" }, description: { ar: "حليب ناعم وإسبريسو ولمسة فانيلا.", en: "Smooth milk, espresso and a touch of vanilla." }, price: "3.2500", calories: 190, allergens: ["dairy"], modifiers: [SIZE_GROUP, MILK_GROUP] },
      { id: "sample-spanish", name: { ar: "سبانيش لاتيه", en: "Spanish latte" }, description: { ar: "إسبريسو مع حليب مكثّف محلّى.", en: "Espresso with sweet condensed milk." }, price: "3.5000", calories: 240, allergens: ["dairy"], badge: NEW, modifiers: [SIZE_GROUP] },
    ],
  },
  {
    id: "sample-cat-cold",
    art: "cold-drink",
    name: { ar: "مشروبات باردة", en: "Cold drinks" },
    items: [
      { id: "sample-iced-latte", name: { ar: "آيس لاتيه بالكراميل", en: "Iced caramel latte" }, description: { ar: "إسبريسو وحليب بارد وصوص كراميل.", en: "Espresso, cold milk and caramel sauce." }, price: "3.5000", calories: 220, allergens: ["dairy"], badge: BESTSELLER, featured: true },
      { id: "sample-mojito", name: { ar: "موهيتو منعش", en: "Fresh mojito" }, description: { ar: "نعناع وليمون وصودا.", en: "Mint, lime and soda." }, price: "2.5000", calories: 90 },
      { id: "sample-lemonade", name: { ar: "ليموناضة بالنعناع", en: "Mint lemonade" }, description: { ar: "ليمون طازج مع نعناع مطحون.", en: "Fresh lemons blended with mint." }, price: "2.2500", calories: 110 },
    ],
  },
  {
    id: "sample-cat-burgers",
    art: "burger",
    name: { ar: "البرغر", en: "Burgers" },
    items: [
      { id: "sample-classic-burger", name: { ar: "برغر لحم كلاسيك", en: "Classic beef burger" }, description: { ar: "قطعة لحم مشوية مع خس وطماطم ومخلل وصلصة خاصة بخبز البريوش.", en: "Grilled beef, lettuce, tomato, pickles and our sauce in a brioche bun." }, price: "6.5000", calories: 650, allergens: ["gluten", "dairy", "sesame"], badge: BESTSELLER, featured: true, modifiers: [DONENESS_GROUP, EXTRAS_GROUP] },
      { id: "sample-chicken-burger", name: { ar: "برغر دجاج مقرمش", en: "Crispy chicken burger" }, description: { ar: "صدر دجاج مقرمش مع كول سلو.", en: "Crispy chicken breast with coleslaw." }, price: "5.7500", calories: 590, allergens: ["gluten", "eggs"], modifiers: [EXTRAS_GROUP] },
      { id: "sample-mushroom-burger", name: { ar: "برغر الفطر والجبنة", en: "Mushroom & Swiss" }, description: { ar: "لحم مع فطر سوتيه وجبنة سويسرية.", en: "Beef with sautéed mushrooms and Swiss cheese." }, price: "7.2500", calories: 720, allergens: ["gluten", "dairy"], badge: NEW, modifiers: [DONENESS_GROUP, EXTRAS_GROUP] },
    ],
  },
  {
    id: "sample-cat-pizza",
    art: "combo",
    name: { ar: "البيتزا", en: "Pizza" },
    items: [
      { id: "sample-margherita", name: { ar: "مارغريتا", en: "Margherita" }, description: { ar: "طماطم وموزاريلا وريحان.", en: "Tomato, mozzarella and basil." }, price: "5.5000", calories: 820, allergens: ["gluten", "dairy"] },
    ],
  },
  {
    id: "sample-cat-salads",
    art: "salad",
    name: { ar: "السلطات", en: "Salads" },
    items: [
      { id: "sample-caesar", name: { ar: "سلطة سيزر بالدجاج", en: "Chicken Caesar" }, description: { ar: "خس روماني ودجاج مشوي وخبز محمّص وبارميزان.", en: "Romaine, grilled chicken, croutons and parmesan." }, price: "4.7500", calories: 420, allergens: ["gluten", "dairy", "eggs"] },
      { id: "sample-fattoush", name: { ar: "فتوش", en: "Fattoush" }, description: { ar: "خضار طازجة مع خبز مقرمش ودبس رمان.", en: "Fresh greens, crispy bread and pomegranate molasses." }, price: "3.2500", calories: 210, allergens: ["gluten"] },
      { id: "sample-quinoa", name: { ar: "سلطة الكينوا", en: "Quinoa bowl" }, description: { ar: "كينوا وأفوكادو وحمّص وصلصة الليمون.", en: "Quinoa, avocado, chickpeas and lemon dressing." }, price: "4.5000", calories: 380, badge: NEW },
    ],
  },
  {
    id: "sample-cat-desserts",
    art: "dessert",
    name: { ar: "الحلويات", en: "Desserts" },
    items: [
      { id: "sample-lava", name: { ar: "كيكة الشوكولاتة الذائبة", en: "Chocolate lava cake" }, description: { ar: "تُقدَّم دافئة مع آيس كريم الفانيلا.", en: "Served warm with vanilla ice cream." }, price: "3.7500", calories: 480, allergens: ["gluten", "dairy", "eggs"], badge: BESTSELLER },
      { id: "sample-cheesecake", name: { ar: "تشيز كيك", en: "Cheesecake" }, description: { ar: "قاعدة بسكويت وكريمة جبنة وصوص التوت.", en: "Biscuit base, cream cheese and berry sauce." }, price: "3.5000", calories: 430, allergens: ["gluten", "dairy", "eggs"] },
      { id: "sample-kunafa", name: { ar: "كنافة ناعمة", en: "Kunafa" }, description: { ar: "بالجبنة النابلسية والقطر.", en: "Nabulsi cheese and syrup." }, price: "3.0000", calories: 520, allergens: ["gluten", "dairy", "nuts"] },
    ],
  },
];

const SAMPLE_COMBO = {
  id: "sample-combo-burger",
  name: { ar: "وجبة البرغر", en: "Burger meal" },
  description: { ar: "برغر كلاسيك مع بطاطا ومشروب.", en: "Classic burger with fries and a drink." },
  price: "8.5000",
};

/*
 * Category / item / combo id → drawing.
 */
export const SAMPLE_ART: Record<string, SampleArt> = Object.fromEntries([
  ...CATEGORIES.flatMap((category) => [
    [category.id, category.art],
    ...category.items.map((item) => [item.id, category.art]),
  ]),
  [SAMPLE_COMBO.id, "combo"],
]);

const PREFERRED = ["ar", "en"] as const;

/*
 * The sample has Arabic and English. A menu
 * in other languages still gets readable
 * names: the main language falls back to
 * English (sample only — real names come
 * from the owner).
 */
function toLocalized(text: Bi, languages: readonly string[]): LocalizedText {
  const out: LocalizedText = { ar: text.ar, en: text.en };

  for (const language of languages) {
    if (!(PREFERRED as readonly string[]).includes(language)) {
      out[language] = text.en;
    }
  }

  return out;
}

const primaryOf = (text: Bi, languages: readonly string[]) =>
  languages[0] === "ar" ? text.ar : text.en;

/*
 * A real photo for every sample dish and
 * section (see photos/photo-library.ts).
 */
const ITEM_PHOTOS: Record<string, PhotoKey> = {
  "sample-espresso": "espresso",
  "sample-cappuccino": "cappuccino",
  "sample-latte": "vanilla_latte",
  "sample-spanish": "spanish_latte",
  "sample-iced-latte": "iced_caramel",
  "sample-mojito": "mojito",
  "sample-lemonade": "lemonade",
  "sample-classic-burger": "classic_burger",
  "sample-chicken-burger": "chicken_burger",
  "sample-mushroom-burger": "mushroom_burger",
  "sample-caesar": "caesar",
  "sample-fattoush": "fattoush",
  "sample-quinoa": "quinoa",
  "sample-lava": "lava_cake",
  "sample-cheesecake": "cheesecake",
  "sample-kunafa": "kunafa",
  "sample-combo-burger": "burger_meal",
  "sample-cat-coffee": "cappuccino",
  "sample-cat-cold": "iced_caramel",
  "sample-cat-burgers": "classic_burger",
  "sample-cat-salads": "caesar",
  "sample-cat-desserts": "lava_cake",
  "sample-cat-pizza": "pizza",
  "sample-build-burger": "classic_burger",
  "sample-build-pizza": "pizza",
  "sample-build-sandwich": "shawarma",
  "sample-build-bowl": "quinoa",
  "sample-build-drink": "iced_caramel",
  "sample-build-dessert": "lava_cake",
  "sample-build-wrap": "shawarma",
  "sample-build-hotdog": "burger_meal",
  "sample-build-pasta": "pasta",
  "sample-build-manakish": "bakery",
  "sample-build-crepe": "breakfast",
  "sample-build-waffle": "breakfast",
  "sample-build-pancake": "breakfast",
  "sample-build-fries": "burger_meal",
  "sample-build-omelette": "breakfast",
  "sample-build-tacos": "mezze",
  "sample-build-smoothie": "juice",
  "sample-build-coffee": "cappuccino",
  "sample-cat-build": "burger_meal",
  "sample-margherita": "pizza_oven",
};

const samplePhoto = (id: string): string | null => (ITEM_PHOTOS[id] ? photoUrl(ITEM_PHOTOS[id]) : null);

function toItem(item: SampleItem, languages: readonly string[]): BranchMenuItemDto {
  return {
    id: item.id,
    name: primaryOf(item.name, languages),
    names: toLocalized(item.name, languages),
    description: primaryOf(item.description, languages),
    descriptions: toLocalized(item.description, languages),
    sku: null,
    calories: item.calories ?? null,
    allergens: item.allergens ?? [],
    has_image: Boolean(samplePhoto(item.id)),
    image_url: samplePhoto(item.id),
    is_open_price: false,
    price: item.price,
    min_amount: null,
    max_amount: null,
    price_source: "base",
    tax_group_code: null,
    available: true,
    unavailable_reason: null,
    is_featured: item.featured ?? false,
    badge_label: item.badge ? primaryOf(item.badge, languages) : null,
    badge_labels: item.badge ? toLocalized(item.badge, languages) : {},
    modifier_groups: item.modifiers ?? [],
    builder: item.builder ?? null,
  };
}

function toCategory(category: SampleCategory, index: number, languages: readonly string[]): BranchMenuCategoryDto {
  return {
    id: category.id,
    name: primaryOf(category.name, languages),
    names: toLocalized(category.name, languages),
    has_image: Boolean(samplePhoto(category.id)),
    image_url: samplePhoto(category.id),
    level: 1,
    sort_order: index,
    items: category.items.map((item) => toItem(item, languages)),
    children: [],
  };
}

function toCombo(languages: readonly string[]): BranchMenuComboDto {
  const burger = CATEGORIES[2].items[0];
  const drinks = CATEGORIES[1].items;

  return {
    id: SAMPLE_COMBO.id,
    name: primaryOf(SAMPLE_COMBO.name, languages),
    names: toLocalized(SAMPLE_COMBO.name, languages),
    description: primaryOf(SAMPLE_COMBO.description, languages),
    descriptions: toLocalized(SAMPLE_COMBO.description, languages),
    category_id: null,
    sku: null,
    calories: 1050,
    allergens: ["gluten", "dairy", "sesame"],
    has_image: true,
    image_url: samplePhoto(SAMPLE_COMBO.id),
    base_price: SAMPLE_COMBO.price,
    price: SAMPLE_COMBO.price,
    price_source: "base",
    tax_group_code: null,
    sort_order: 0,
    is_featured: true,
    badge_label: primaryOf({ ar: "وفّر 1.5", en: "Save 1.5" }, languages),
    badge_labels: toLocalized({ ar: "وفّر 1.5", en: "Save 1.5" }, languages),
    available: true,
    unavailable_reason: null,
    slots: [
      {
        id: "sample-slot-burger",
        name: primaryOf({ ar: "البرغر", en: "Burger" }, languages),
        names: toLocalized({ ar: "البرغر", en: "Burger" }, languages),
        min_select: 1,
        max_select: 1,
        items: [
          {
            item_id: burger.id,
            name: primaryOf(burger.name, languages),
            names: toLocalized(burger.name, languages),
            price_delta: "0.0000",
            available: true,
            modifier_groups: burger.modifiers ?? [],
          },
        ],
      },
      {
        id: "sample-slot-drink",
        name: primaryOf({ ar: "المشروب", en: "Drink" }, languages),
        names: toLocalized({ ar: "المشروب", en: "Drink" }, languages),
        min_select: 1,
        max_select: 1,
        items: drinks.map((drink, index) => ({
          item_id: drink.id,
          name: primaryOf(drink.name, languages),
          names: toLocalized(drink.name, languages),
          price_delta: index === 0 ? "0.5000" : "0.0000",
          available: true,
          modifier_groups: [],
        })),
      },
    ],
  };
}

export interface SampleMenuOptions {
  menuLanguages?: readonly string[];
  currencyCode?: string;
  channel?: BranchMenuDto["channel"];

  /*
   * "Build your order" dishes to show (the
   * owner's choice of kinds and ingredients),
   * in their own first section.
   */
  builders?: BuilderOffer;
}

const BUILD_SECTION: Bi = { ar: "ركّب طلبك", en: "Build your own" };

function builderCategory(builders: BuilderOffer, languages: readonly string[]): BranchMenuCategoryDto | null {
  const kinds = BUILDER_KINDS.filter((kind) => builders[kind]);

  if (!kinds.length) {
    return null;
  }

  return {
    id: "sample-cat-build",
    name: primaryOf(BUILD_SECTION, languages),
    names: toLocalized(BUILD_SECTION, languages),
    has_image: true,
    image_url: samplePhoto("sample-cat-build"),
    level: 1,
    sort_order: -1,
    children: [],
    items: kinds.map((kind) => {
      const dish = BUILDER_DISHES[kind];

      return {
        ...toItem({ id: `sample-build-${kind}`, name: dish.name, description: dish.description, price: dish.price, badge: NEW, allergens: [] }, languages),
        builder: kind,
        modifier_groups: builderGroupDtos(kind, builders[kind]!).map((group) => ({
          ...group,
          name: primaryOf(group.names as Bi, languages),
          names: toLocalized(group.names as Bi, languages),
          options: group.options.map((option) => ({ ...option, name: primaryOf(option.names as Bi, languages), names: toLocalized(option.names as Bi, languages) })),
        })),
      };
    }),
  };
}

export function createSampleMenu({
  menuLanguages = ["ar", "en"],
  currencyCode = "JOD",
  channel = "qr_order",
  builders = {},
}: SampleMenuOptions = {}): BranchMenuDto {
  const languages = menuLanguages.length ? menuLanguages : ["ar", "en"];

  return {
    branch_id: "sample-branch",
    channel,
    currency_code: currencyCode,
    menu_languages: [...languages],
    menu_version: 1,
    local_time: "12:00",
    local_day_of_week: 4,
    categories: [builderCategory(builders, languages), ...CATEGORIES.map((category, index) => toCategory(category, index, languages))].filter((category): category is BranchMenuCategoryDto => category !== null),
    combos: [toCombo(languages)],
  };
}

export function isSampleId(id: string): boolean {
  return id.startsWith("sample-");
}
