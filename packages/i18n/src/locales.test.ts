/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { SUPPORTED_LANGUAGE_CODES } from "./languages";

/*
 * ==========================================
 * EVERY LANGUAGE HAS EVERY TEXT
 * ==========================================
 *
 * English is the reference. Each of the 9
 * languages must have the same files and the
 * same keys — no missing text (it would show
 * the English fallback) and no leftovers.
 *
 * Plural forms differ per language (Arabic
 * has zero / one / two / few / many / other),
 * so "_one", "_few"… are compared as one key.
 * Placeholders ({{name}}) must match too.
 */
const files = import.meta.glob<{ default: unknown }>("./locales/**/*.json", {
  eager: true,
});

const PLURAL = /_(zero|one|two|few|many|other)$/;

function flatten(value: unknown, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();

  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      const path = prefix ? `${prefix}.${key}` : key;

      for (const [k, v] of flatten(child, path)) {
        out.set(k, v);
      }
    }
  } else {
    out.set(prefix, String(value));
  }

  return out;
}

function byFile(language: string): Map<string, Map<string, string>> {
  const result = new Map<string, Map<string, string>>();
  const start = `./locales/${language}/`;

  for (const [path, module] of Object.entries(files)) {
    if (path.startsWith(start)) {
      result.set(path.slice(start.length), flatten(module.default));
    }
  }

  return result;
}

function keySet(keys: Map<string, string>): Set<string> {
  return new Set([...keys.keys()].map((key) => key.replace(PLURAL, "")));
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)]
    .map((match) => match[1])
    .filter((name) => name !== "count")
    .sort();
}

const reference = byFile("en");

describe("translations", () => {
  it("English has the files we expect", () => {
    expect(reference.has("restaurant/inventory.json")).toBe(true);
    expect(reference.has("restaurant/uom.json")).toBe(true);
  });

  for (const language of SUPPORTED_LANGUAGE_CODES.filter((code) => code !== "en")) {
    describe(language, () => {
      const target = byFile(language);

      it("has every file", () => {
        expect([...target.keys()].sort()).toEqual([...reference.keys()].sort());
      });

      for (const [file, keys] of reference) {
        it(`${file}: same keys as English`, () => {
          const mine = target.get(file) ?? new Map<string, string>();
          const expected = keySet(keys);
          const actual = keySet(mine);

          const missing = [...expected].filter((key) => !actual.has(key));
          const extra = [...actual].filter((key) => !expected.has(key));

          expect({ missing, extra }).toEqual({ missing: [], extra: [] });
        });

        it(`${file}: same placeholders as English`, () => {
          const mine = target.get(file) ?? new Map<string, string>();
          const wrong: string[] = [];

          for (const [key, text] of keys) {
            const base = key.replace(PLURAL, "");
            const translated =
              mine.get(key) ??
              [...mine.entries()].find(([k]) => k.replace(PLURAL, "") === base)?.[1];

            if (translated === undefined) {
              continue;
            }

            const want = placeholders(text);
            const got = placeholders(translated);

            if (want.some((name) => !got.includes(name))) {
              wrong.push(`${key}: needs {{${want.join("}}, {{")}}}`);
            }
          }

          expect(wrong).toEqual([]);
        });
      }
    });
  }
});
