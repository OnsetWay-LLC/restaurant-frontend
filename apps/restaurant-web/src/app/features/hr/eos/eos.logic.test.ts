import { readFileSync } from "node:fs";
import { join } from "node:path";

import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";

import {
  eosMonthProblem,
  eosProblem,
  namesById,
  normalizeEosRows,
  normalizeRunResult,
  totalPosted,
} from "./eos-logic";

const refusal = (status: number, body: Record<string, unknown>) =>
  new AxiosError("refused", "ERR", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: body,
  });

describe("end-of-service provision", () => {
  it("a month: this one or earlier", () => {
    expect(eosMonthProblem("2026-11", "2026-11-17")).toBeNull();
    expect(eosMonthProblem("2026-10", "2026-11-17")).toBeNull();
    expect(eosMonthProblem("2026-12", "2026-11-17")).toBe("future");
    expect(eosMonthProblem("", "2026-11-17")).toBe("required");
    expect(eosMonthProblem("2026-13", "2026-11-17")).toBe("required");
  });

  it("rows from an array or a page", () => {
    const row = { employee_id: "e1", period: "2026-11", required_amount: "500.0000", booked_before: 400, posted_amount: "100.0000", journal_entry_id: "j1" };
    const expected = [{ employeeId: "e1", period: "2026-11", required: "500.0000", bookedBefore: "400", posted: "100.0000", entryId: "j1" }];

    expect(normalizeEosRows([row])).toEqual(expected);
    expect(normalizeEosRows({ items: [row] })).toEqual(expected);
    expect(normalizeEosRows(null)).toEqual([]);
  });

  it("run result", () => {
    expect(normalizeRunResult({ period: "2026-11", employees_processed: 4, employees_skipped: 2, total_posted: "250.5", journal_entry_ids: ["j1", "", 3, "j2"] }, "2026-11")).toEqual({
      period: "2026-11",
      processed: 4,
      skipped: 2,
      totalPosted: "250.5",
      entryIds: ["j1", "j2"],
    });
    expect(normalizeRunResult({}, "2026-10")).toEqual({ period: "2026-10", processed: 0, skipped: 0, totalPosted: null, entryIds: [] });
  });

  it("total posted without float noise", () => {
    expect(totalPosted(normalizeEosRows([{ posted_amount: "0.1" }, { posted_amount: "0.2" }, { posted_amount: null }]))).toBe("0.3000");
  });

  it("explains a future month and missing account mappings in place", () => {
    expect(eosProblem(refusal(422, { code: "EOS_PERIOD_IN_FUTURE", message: "x" }))).toEqual({ code: "EOS_PERIOD_IN_FUTURE", fixHref: null });
    expect(eosProblem(refusal(422, { code: "ACCOUNT_MAPPING_MISSING", message: "x" }))).toEqual({ code: "ACCOUNT_MAPPING_MISSING", fixHref: "/accounting/mappings" });
    expect(eosProblem(refusal(500, { code: "SERVER_ERROR", message: "x" }))).toBeNull();
  });

  it("names by employee ID", () => {
    const names = namesById([{ id: "e1", fullName: "Sara Ali" }, { id: "e2", fullName: "" }]);

    expect(names.get("e1")).toBe("Sara Ali");
    expect(names.has("e2")).toBe(false);
  });
});

/*
 * Every text of the screen in the 9 languages.
 */
const LANGS = ["ar", "en", "zh", "de", "es", "pt", "it", "fr", "tr"] as const;
const LOCALES = join(__dirname, "..", "..", "..", "..", "..", "..", "..", "packages", "i18n", "src", "locales");

type Json = Record<string, unknown>;

const load = (lang: string, file: string): Json => JSON.parse(readFileSync(join(LOCALES, lang, "restaurant", file), "utf-8")) as Json;

const flat = (node: unknown, path = ""): string[] =>
  node && typeof node === "object" ? Object.entries(node as Json).flatMap(([key, value]) => flat(value, path ? `${path}.${key}` : key)) : [path];

const lookup = (json: Json, path: string): unknown =>
  path.split(".").reduce<unknown>((node, part) => (node && typeof node === "object" ? (node as Json)[part] : undefined), json);

describe("end-of-service provision texts", () => {
  const source = readFileSync(join(__dirname, "EosProvisionsPage.tsx"), "utf-8");
  const used = [...source.matchAll(/(?<![\w.])t\(\s*"([A-Za-z0-9_.]+)"/g)].map((match) => match[1]!);
  const english = flat(load("en", "payroll.json").eosProvision, "eosProvision");

  it("finds the screen's keys", () => {
    expect(used.length).toBeGreaterThan(20);
  });

  it.each(LANGS)("%s has every key", (lang) => {
    const json = load(lang, "payroll.json");

    expect(used.filter((key) => typeof lookup(json, key) !== "string")).toEqual([]);
    expect(english.filter((key) => typeof lookup(json, key) !== "string")).toEqual([]);
  });

  it.each(LANGS)("%s names the menu items", (lang) => {
    const common = load(lang, "common.json");

    for (const item of ["eosProvisions", "integrityCheck"]) {
      expect(typeof lookup(common, `navigation.${item}`)).toBe("string");
      expect(typeof lookup(common, `features.${item}`)).toBe("string");
    }
  });
});
