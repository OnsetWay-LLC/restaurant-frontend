import {
  menuFont,
} from "./font-catalog";

import type {
  MenuFontId,
} from "./font-catalog";

/*
 * ==========================================
 * LOAD A MENU FONT ON DEMAND
 * ==========================================
 *
 * Each pair's CSS (Latin + Arabic subsets,
 * 400 / 700) is its own chunk: the app only
 * downloads the faces the owner looks at.
 * Paths are written out so the bundler can
 * see them.
 */
const LOADERS: Record<MenuFontId, () => Promise<unknown>> = {
  playfair: () =>
    Promise.all([
      import("@fontsource/playfair-display/latin-400.css"),
      import("@fontsource/playfair-display/latin-700.css"),
      import("@fontsource/amiri/arabic-400.css"),
      import("@fontsource/amiri/arabic-700.css"),
    ]),
  "dm-serif": () =>
    Promise.all([
      import("@fontsource/dm-serif-display/latin-400.css"),
      import("@fontsource/el-messiri/arabic-400.css"),
      import("@fontsource/el-messiri/arabic-700.css"),
    ]),
  lora: () =>
    Promise.all([
      import("@fontsource/lora/latin-400.css"),
      import("@fontsource/lora/latin-700.css"),
      import("@fontsource/noto-naskh-arabic/arabic-400.css"),
      import("@fontsource/noto-naskh-arabic/arabic-700.css"),
    ]),
  poppins: () =>
    Promise.all([
      import("@fontsource/poppins/latin-400.css"),
      import("@fontsource/poppins/latin-700.css"),
      import("@fontsource/cairo/arabic-400.css"),
      import("@fontsource/cairo/arabic-700.css"),
    ]),
  montserrat: () =>
    Promise.all([
      import("@fontsource/montserrat/latin-400.css"),
      import("@fontsource/montserrat/latin-700.css"),
      import("@fontsource/tajawal/arabic-400.css"),
      import("@fontsource/tajawal/arabic-700.css"),
    ]),
  bebas: () =>
    Promise.all([
      import("@fontsource/bebas-neue/latin-400.css"),
      import("@fontsource/lalezar/arabic-400.css"),
    ]),
  nunito: () =>
    Promise.all([
      import("@fontsource/nunito/latin-400.css"),
      import("@fontsource/nunito/latin-700.css"),
      import("@fontsource/readex-pro/arabic-400.css"),
      import("@fontsource/readex-pro/arabic-700.css"),
    ]),
  script: () =>
    Promise.all([
      import("@fontsource/dancing-script/latin-400.css"),
      import("@fontsource/dancing-script/latin-700.css"),
      import("@fontsource/aref-ruqaa/arabic-400.css"),
      import("@fontsource/aref-ruqaa/arabic-700.css"),
    ]),
  plex: () =>
    Promise.all([
      import("@fontsource/inter/latin-400.css"),
      import("@fontsource/inter/latin-700.css"),
      import("@fontsource/ibm-plex-sans-arabic/arabic-400.css"),
      import("@fontsource/ibm-plex-sans-arabic/arabic-700.css"),
    ]),
};

const loading = new Map<string, Promise<void>>();

/*
 * Resolves once the faces are usable, so the
 * preview doesn't flash the fallback font.
 * Failing to load is not an error the owner
 * can act on: the fallback stays.
 */
export function loadMenuFont(id: string): Promise<void> {
  const font = menuFont(id);
  const cached = loading.get(font.id);

  if (cached) {
    return cached;
  }

  const task = LOADERS[font.id as MenuFontId]()
    .then(async () => {
      if (typeof document === "undefined" || !document.fonts) {
        return;
      }

      const weights = font.weights.length > 1 ? [400, 700] : [400];

      await Promise.all(
        weights.flatMap((weight) => [
          document.fonts.load(`${weight} 1em "${font.latinFamily}"`, "Aa"),
          document.fonts.load(`${weight} 1em "${font.arabicFamily}"`, "أب"),
        ]),
      );
    })
    .catch(() => undefined);

  loading.set(font.id, task);

  return task;
}

export function loadMenuFonts(ids: readonly string[]): Promise<void> {
  return Promise.all([...new Set(ids)].map(loadMenuFont)).then(() => undefined);
}
