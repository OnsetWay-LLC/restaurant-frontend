import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/*
 * ==========================================
 * EVERY ACCOUNTING TEXT IN THE 9 LANGUAGES
 * ==========================================
 *
 * Reads the accounting screens (m1–m6) and
 * collects every key they pass to t():
 *   t("books.title")                → the key must exist
 *   t(`books.modes.${mode}`)        → "books.modes" must be an object
 *   t("x", { count })               → x, or x_one / x_other …
 * …then checks each one in restaurant/accounting
 * for ar, en, zh, de, es, pt, it, fr, tr. Also
 * the menu labels and the server error
 * messages the accounting contract adds.
 */
const LANGS = ["ar", "en", "zh", "de", "es", "pt", "it", "fr", "tr"] as const;

const ROOT = join(__dirname, "..", "..", "..", "..", "..", "..");
const LOCALES = join(ROOT, "packages", "i18n", "src", "locales");
const FEATURE = __dirname;

type Json = Record<string, unknown>;

const load = (lang: string, file: string): Json => JSON.parse(readFileSync(join(LOCALES, lang, file), "utf-8")) as Json;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);

    if (statSync(path).isDirectory()) return walk(path);

    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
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

/*
 * Keys of the restaurant/accounting namespace:
 * every `t(` (the accounting translator) in
 * files that load it. Other namespaces use
 * their own names (tCommon, tErrors …).
 */
function collect() {
  const exact = new Set<string>();
  const prefixes = new Set<string>();

  for (const file of walk(FEATURE)) {
    const source = readFileSync(file, "utf-8");

    if (!source.includes('"restaurant/accounting"')) continue;

    for (const match of source.matchAll(/(?<![\w.])t\(\s*"([A-Za-z0-9_.]+)"/g)) exact.add(match[1]!);
    for (const match of source.matchAll(/(?<![\w.])t\(\s*`([^`]*)`/g)) {
      const template = match[1]!;
      const dollar = template.indexOf("${");

      if (dollar === -1) exact.add(template);
      else prefixes.add(template.slice(0, dollar).replace(/\.$/, ""));
    }
  }

  return { exact: [...exact].sort(), prefixes: [...prefixes].filter(Boolean).sort() };
}

const { exact, prefixes } = collect();

describe("accounting texts exist in every language", () => {
  it("finds the screens' keys", () => {
    expect(exact.length).toBeGreaterThan(300);
  });

  it.each(LANGS)("%s has every key the accounting screens use", (lang) => {
    const json = load(lang, "restaurant/accounting.json");
    const missing = exact.filter((key) => !hasKey(json, key));
    const missingGroups = prefixes.filter((prefix) => {
      const node = lookup(json, prefix);

      return !node || typeof node !== "object";
    });

    expect(missing, `${lang}: missing keys`).toEqual([]);
    expect(missingGroups, `${lang}: missing key groups`).toEqual([]);
  });

  it.each(LANGS)("%s has the same accounting keys as English (nothing left untranslated)", (lang) => {
    const flat = (node: unknown, path = ""): string[] =>
      node && typeof node === "object"
        ? Object.entries(node as Json).flatMap(([key, value]) => flat(value, path ? `${path}.${key}` : key))
        : [path.replace(/_(zero|one|two|few|many|other)$/, "")];
    const english = new Set(flat(load("en", "restaurant/accounting.json")));
    const mine = new Set(flat(load(lang, "restaurant/accounting.json")));

    expect([...english].filter((key) => !mine.has(key)), `${lang}: keys missing vs English`).toEqual([]);
  });

  it.each(LANGS)("%s names the accounting menu items", (lang) => {
    const common = load(lang, "restaurant/common.json");
    const items = ["accountingBooks", "accountingSettings", "cashVouchers", "partyBalances", "financialStatements", "consolidated", "yearClose", "taxReturn", "incomeTax"];

    for (const item of items) {
      expect(typeof lookup(common, `navigation.${item}`), `${lang}: navigation.${item}`).toBe("string");
      expect(typeof lookup(common, `features.${item}`), `${lang}: features.${item}`).toBe("string");
    }
  });

  it.each(LANGS)("%s explains the accounting server errors and why a screen couldn't load", (lang) => {
    const errors = load(lang, "errors.json");
    const codes = [
      "ACC_BOOK_NOT_INITIALIZED", "ACC_MOTHER_BOOK_REQUIRED", "ACC_ROOT_CODES_INVALID", "ACC_MAPPING_LOCKED", "CFO_ASSIGNED_BY_OWNER",
      "JOURNAL_ENTRY_MIXED_BOOKS", "OPENING_ENTRY_EXISTS", "INVALID_CASH_ACCOUNT", "VOUCHER_HAS_INVOICE_ALLOCATIONS", "EXPORT_TOO_LARGE",
      "YEAR_CLOSE_CHECKLIST_FAILED", "LATER_YEAR_CLOSED", "TAX_RETURN_INCOMPLETE", "AMENDMENT_EXISTS", "FISCAL_YEAR_CLOSED",
      "FISCAL_YEAR_NOT_CONFIGURED", "SELF_APPROVAL_NOT_ALLOWED",
      "SESSION_EXPIRED", "ENDPOINT_MISSING", "REQUEST_INVALID", "SERVER_ERROR",
    ];

    for (const code of codes) expect(typeof lookup(errors, `server.${code}`), `${lang}: server.${code}`).toBe("string");
    for (const key of ["session", "network", "missing", "invalid", "server", "details"]) expect(typeof lookup(errors, `load.${key}`), `${lang}: load.${key}`).toBe("string");
  });
});
