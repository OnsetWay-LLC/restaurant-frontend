import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { SUPPORTED_LANGUAGE_CODES } from "./languages";

/*
 * ==========================================
 * THE WHOLE SYSTEM IN THE 9 LANGUAGES
 * ==========================================
 *
 * Reads every screen of every app and package
 * and collects what it passes to its
 * translators:
 *   const { t: tErrors } = useTranslation("errors");
 *   tErrors("server.X")      → errors.json has it
 *   t(`status.${s}`)         → "status" is a group
 *   labelKey: "navigation.x" → the app's common.json
 * …then checks each one in every language, so a
 * raw key can't reach a screen.
 */
const ROOT = join(__dirname, "..", "..", "..");
const LOCALES = join(__dirname, "locales");
const SOURCES = ["apps", "packages"];
const SKIP = new Set(["node_modules", "dist", "locales", ".turbo", "storybook-static"]);

type Json = Record<string, unknown>;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];

    const path = join(dir, name);

    if (statSync(path).isDirectory()) return walk(path);

    return /\.tsx?$/.test(name) && !/\.(test|stories)\.tsx?$/.test(name) ? [path] : [];
  });
}

const cache = new Map<string, Json | null>();

function load(lang: string, namespace: string): Json | null {
  const id = `${lang}/${namespace}`;

  if (!cache.has(id)) {
    try {
      cache.set(id, JSON.parse(readFileSync(join(LOCALES, lang, `${namespace}.json`), "utf-8")) as Json);
    } catch {
      cache.set(id, null);
    }
  }

  return cache.get(id) ?? null;
}

function lookup(json: Json, path: string): unknown {
  return path.split(".").reduce<unknown>((node, part) => (node && typeof node === "object" ? (node as Json)[part] : undefined), json);
}

function hasKey(json: Json, key: string): boolean {
  if (typeof lookup(json, key) === "string") return true;

  const dot = key.lastIndexOf(".");
  const parent = dot > 0 ? lookup(json, key.slice(0, dot)) : json;
  const leaf = key.slice(dot + 1);

  return Boolean(parent && typeof parent === "object" && Object.keys(parent as Json).some((name) => name.startsWith(`${leaf}_`)));
}

interface Use {
  file: string;
  namespaces: string[];
  key: string;
  group: boolean;
}

const HOOK = /(\{[^{}]*\})\s*=\s*useTranslation\(\s*(?:\[\s*)?"([^"]+)"/g;

function collect(): Use[] {
  const uses: Use[] = [];

  for (const source of SOURCES) {
    for (const file of walk(join(ROOT, source))) {
      const text = readFileSync(file, "utf-8");
      const translators = new Map<string, string[]>();

      for (const match of text.matchAll(HOOK)) {
        const binding = /\bt\s*:\s*(\w+)/.exec(match[1]!)?.[1] ?? (/\bt\b/.test(match[1]!) ? "t" : null);

        if (binding) translators.set(binding, [...(translators.get(binding) ?? []), match[2]!]);
      }

      for (const [name, namespaces] of translators) {
        const call = new RegExp(`(?<![\\w.])${name}\\(\\s*(?:"([A-Za-z0-9_.:-]+)"|\`([^\`]*)\`)`, "g");

        for (const match of text.matchAll(call)) {
          const literal = match[1];
          const template = match[2];
          const named = /^\s*,\s*\{\s*ns:\s*"([^"]+)"/.exec(text.slice(match.index + match[0].length, match.index + match[0].length + 60))?.[1];

          if (literal) {
            uses.push({ file, namespaces: named ? [named] : namespaces, key: literal, group: false });
          } else if (template !== undefined) {
            const dollar = template.indexOf("${");

            if (dollar === -1) uses.push({ file, namespaces, key: template, group: false });
            else if (dollar > 0 && template.slice(0, dollar).endsWith(".")) uses.push({ file, namespaces, key: template.slice(0, dollar - 1), group: true });
          }
        }
      }
    }
  }

  return uses;
}

const uses = collect();

function found(use: Use, lang: string): boolean {
  return use.namespaces.some((namespace) => {
    const json = load(lang, namespace);

    if (!json) return false;
    if (use.group) return Boolean(lookup(json, use.key)) && typeof lookup(json, use.key) === "object";

    return hasKey(json, use.key);
  });
}

/*
 * A dynamic form of a key, e.g. a schema message
 * passed by name, may live elsewhere; those are
 * covered by each feature's own tests.
 */
function registryKeys(): string[] {
  const text = readFileSync(join(ROOT, "apps", "restaurant-web", "src", "app", "features", "feature-registry.tsx"), "utf-8");

  return [...text.matchAll(/(?:labelKey|descriptionKey):\s*"([^"]+)"/g)].map((match) => match[1]!);
}

describe("every text on every screen", () => {
  it("finds the system's texts", () => {
    expect(uses.length).toBeGreaterThan(3000);
  });

  it.each(SUPPORTED_LANGUAGE_CODES)("%s has every key the screens use", (lang) => {
    const missing = uses.filter((use) => !found(use, lang)).map((use) => `${use.namespaces.join("|")} → ${use.key}${use.group ? ".*" : ""}  (${use.file.slice(ROOT.length + 1).replace(/\\/g, "/")})`);

    expect([...new Set(missing)], `${lang}: missing`).toEqual([]);
  });

  it.each(SUPPORTED_LANGUAGE_CODES)("%s names every menu item", (lang) => {
    const common = load(lang, "restaurant/common") as Json;

    expect(registryKeys().filter((key) => typeof lookup(common, key) !== "string"), `${lang}: menu`).toEqual([]);
  });
});
