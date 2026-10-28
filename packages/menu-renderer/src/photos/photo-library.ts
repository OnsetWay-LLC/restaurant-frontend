import type {
  MenuTemplate,
} from "../branding/branding.types";

/*
 * ==========================================
 * REAL PHOTOS THAT COME WITH THE MENU
 * ==========================================
 *
 * Free photos (Unsplash License, see
 * assets/photos/SOURCES.md) for:
 *
 * - the sample dishes in the preview
 * - "automatic" section pictures, matched by
 *   the section's name
 * - each design's cover, until the owner
 *   uploads one
 *
 * Each URL is written out in full so the
 * bundler finds the file and only loads it
 * when a menu shows it.
 */
export const PHOTO_URLS = {
  espresso: new URL("../assets/photos/espresso.webp", import.meta.url).href,
  cappuccino: new URL("../assets/photos/cappuccino.webp", import.meta.url).href,
  vanilla_latte: new URL("../assets/photos/vanilla_latte.webp", import.meta.url).href,
  spanish_latte: new URL("../assets/photos/spanish_latte.webp", import.meta.url).href,
  iced_caramel: new URL("../assets/photos/iced_caramel.webp", import.meta.url).href,
  mojito: new URL("../assets/photos/mojito.webp", import.meta.url).href,
  lemonade: new URL("../assets/photos/lemonade.webp", import.meta.url).href,
  classic_burger: new URL("../assets/photos/classic_burger.webp", import.meta.url).href,
  chicken_burger: new URL("../assets/photos/chicken_burger.webp", import.meta.url).href,
  mushroom_burger: new URL("../assets/photos/mushroom_burger.webp", import.meta.url).href,
  caesar: new URL("../assets/photos/caesar.webp", import.meta.url).href,
  fattoush: new URL("../assets/photos/fattoush.webp", import.meta.url).href,
  quinoa: new URL("../assets/photos/quinoa.webp", import.meta.url).href,
  lava_cake: new URL("../assets/photos/lava_cake.webp", import.meta.url).href,
  cheesecake: new URL("../assets/photos/cheesecake.webp", import.meta.url).href,
  kunafa: new URL("../assets/photos/kunafa.webp", import.meta.url).href,
  burger_meal: new URL("../assets/photos/burger_meal.webp", import.meta.url).href,
  pizza: new URL("../assets/photos/pizza.webp", import.meta.url).href,
  pizza_oven: new URL("../assets/photos/pizza_oven.webp", import.meta.url).href,
  grill: new URL("../assets/photos/grill.webp", import.meta.url).href,
  steak: new URL("../assets/photos/steak.webp", import.meta.url).href,
  breakfast: new URL("../assets/photos/breakfast.webp", import.meta.url).href,
  pasta: new URL("../assets/photos/pasta.webp", import.meta.url).href,
  shawarma: new URL("../assets/photos/shawarma.webp", import.meta.url).href,
  seafood: new URL("../assets/photos/seafood.webp", import.meta.url).href,
  sushi: new URL("../assets/photos/sushi.webp", import.meta.url).href,
  soup: new URL("../assets/photos/soup.webp", import.meta.url).href,
  mezze: new URL("../assets/photos/mezze.webp", import.meta.url).href,
  juice: new URL("../assets/photos/juice.webp", import.meta.url).href,
  fried_chicken: new URL("../assets/photos/fried_chicken.webp", import.meta.url).href,
  bakery: new URL("../assets/photos/bakery.webp", import.meta.url).href,
  indian: new URL("../assets/photos/indian.webp", import.meta.url).href,
  moroccan: new URL("../assets/photos/moroccan.webp", import.meta.url).href,
  chinese: new URL("../assets/photos/chinese.webp", import.meta.url).href,
  fine_dining: new URL("../assets/photos/fine_dining.webp", import.meta.url).href,
  interior: new URL("../assets/photos/interior.webp", import.meta.url).href,
} as const;

export type PhotoKey = keyof typeof PHOTO_URLS;

export function photoUrl(key: PhotoKey): string {
  return PHOTO_URLS[key];
}

/*
 * Words that tell what a section serves, in
 * the nine languages (lower case; Arabic
 * without the article). First match wins, so
 * the specific topics come before the broad
 * ones ("cold drinks" before "drinks").
 */
const TOPICS: { photo: PhotoKey; words: string[] }[] = [
  { photo: "iced_caramel", words: ["مشروبات باردة", "مشروبات مثلجة", "ايس", "آيس", "cold drink", "iced", "kalte getränke", "bebidas frías", "boissons fraîches", "bevande fredde", "bebidas frias", "soğuk içecek", "冷饮"] },
  { photo: "juice", words: ["عصير", "عصائر", "سموذي", "juice", "smoothie", "saft", "zumo", "jugo", "jus", "succo", "suco", "meyve suyu", "果汁"] },
  { photo: "mojito", words: ["موهيتو", "كوكتيل", "mojito", "mocktail", "cocktail", "cóctel", "kokteyl", "鸡尾酒"] },
  { photo: "cappuccino", words: ["قهوة", "كافيه", "اسبريسو", "إسبريسو", "مشروبات ساخنة", "coffee", "espresso", "hot drink", "kaffee", "café", "caffè", "cafe", "kahve", "咖啡"] },
  { photo: "lemonade", words: ["ليمون", "مشروبات", "lemonade", "drink", "beverage", "getränke", "bebidas", "boissons", "bevande", "içecek", "饮料"] },
  { photo: "classic_burger", words: ["برغر", "برجر", "همبرغر", "burger", "hamburguesa", "hambúrguer", "汉堡"] },
  { photo: "pizza", words: ["بيتزا", "pizza", "披萨", "比萨"] },
  { photo: "pasta", words: ["باستا", "معكرونة", "مكرونة", "pasta", "spaghetti", "nudeln", "pâtes", "massa", "makarna", "意面"] },
  { photo: "shawarma", words: ["شاورما", "سندويش", "ساندويش", "عرايس", "wrap", "sandwich", "shawarma", "döner", "doner", "bocadillo", "panino", "sanduíche", "dürüm", "三明治"] },
  { photo: "fried_chicken", words: ["بروستد", "دجاج مقلي", "كرسبي", "broasted", "fried chicken", "wings", "chicken", "hähnchen", "pollo", "poulet", "frango", "tavuk", "炸鸡", "鸡"] },
  { photo: "steak", words: ["ستيك", "لحوم", "steak", "beef", "rind", "carne", "boeuf", "bistecca", "biftek", "牛排"] },
  { photo: "grill", words: ["مشاوي", "مشويات", "كباب", "شيش", "grill", "bbq", "kebab", "barbecue", "parrilla", "grillades", "griglia", "churrasco", "ızgara", "kebap", "烧烤"] },
  { photo: "seafood", words: ["بحري", "سمك", "أسماك", "اسماك", "seafood", "fish", "fisch", "mariscos", "pescado", "poisson", "fruits de mer", "pesce", "frutti di mare", "peixe", "deniz ürün", "balık", "海鲜", "鱼"] },
  { photo: "sushi", words: ["سوشي", "sushi", "japan", "寿司"] },
  { photo: "chinese", words: ["صيني", "دمبلنغ", "chinese", "dumpling", "dim sum", "noodle", "chinesisch", "china", "chino", "chinois", "cinese", "chinês", "çin", "中餐", "饺子", "面"] },
  { photo: "indian", words: ["هندي", "كاري", "برياني", "indian", "curry", "biryani", "indisch", "india", "indien", "indiano", "hint mutfağı", "印度"] },
  { photo: "moroccan", words: ["مغربي", "طاجين", "كسكس", "moroccan", "tagine", "couscous", "marokk", "marroquí", "marocain", "marocchino", "marroquino", "fas mutfağı", "摩洛哥"] },
  { photo: "mezze", words: ["مقبلات", "مازة", "مزة", "حمص", "متبل", "appetizer", "starter", "mezze", "meze", "hummus", "vorspeise", "entrante", "entrée", "antipast", "entrada", "开胃"] },
  { photo: "soup", words: ["شوربة", "شوربات", "حساء", "soup", "suppe", "sopa", "soupe", "zuppa", "çorba", "汤"] },
  { photo: "caesar", words: ["سلطة", "سلطات", "salad", "salat", "ensalada", "salade", "insalat", "salada", "salata", "沙拉"] },
  { photo: "breakfast", words: ["فطور", "إفطار", "افطار", "breakfast", "brunch", "frühstück", "desayuno", "petit-déjeuner", "colazione", "pequeno-almoço", "café da manhã", "kahvaltı", "早餐"] },
  { photo: "bakery", words: ["مخبوزات", "معجنات", "كرواسون", "فطائر", "bakery", "pastr", "croissant", "bread", "bäckerei", "panadería", "boulangerie", "viennoiserie", "forno", "padaria", "fırın", "烘焙", "面包"] },
  { photo: "kunafa", words: ["كنافة", "حلويات عربية", "بقلاوة", "kunafa", "knafeh", "baklava", "künefe"] },
  { photo: "lava_cake", words: ["حلويات", "حلو", "كيك", "dessert", "sweet", "cake", "nachtisch", "postre", "dolce", "sobremesa", "tatlı", "甜点", "蛋糕"] },
  { photo: "burger_meal", words: ["وجبات", "وجبة", "كومبو", "meal", "combo", "套餐"] },
];

const clean = (text: string) => text.toLocaleLowerCase().replace(/(^|\s)ال/g, "$1").replace(/\s+/g, " ").trim();

/*
 * The photo that fits a section, from its
 * names (any language), or null when nothing
 * matches (the owner's own picture is used).
 */
export function sectionPhoto(names: readonly (string | null | undefined)[]): PhotoKey | null {
  const text = clean(names.filter(Boolean).join(" | "));

  if (!text) {
    return null;
  }

  for (const topic of TOPICS) {
    if (topic.words.some((word) => text.includes(clean(word)))) {
      return topic.photo;
    }
  }

  return null;
}

/*
 * The photo each design opens with until the
 * owner uploads a cover.
 */
export const TEMPLATE_COVERS: Record<MenuTemplate, PhotoKey> = {
  burger: "classic_burger",
  pizza: "pizza_oven",
  cafe: "cappuccino",
  fine: "fine_dining",
  world: "interior",
  levantine: "mezze",
  grill: "steak",
  street: "shawarma",
  healthy: "quinoa",
  app: "burger_meal",
  pastel: "cheesecake",
  luxe: "spanish_latte",
  split: "vanilla_latte",
  trifold: "sushi",
  editorial: "classic_burger",
};
