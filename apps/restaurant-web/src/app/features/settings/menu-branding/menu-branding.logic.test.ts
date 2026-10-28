import { describe, expect, it } from "vitest";

import {
  createDefaultBranding,
} from "@onsetway/menu-renderer";

import type {
  MenuBrandingVersion,
} from "@onsetway/menu-renderer";

import {
  brandingStatus,
  canPublish,
  isBrandingStep,
  makeMainLanguage,
  printLanguageChoices,
  printLanguageProps,
  publishChecks,
  sameLanguages,
  stepStatuses,
  toggleMenuLanguage,
} from "./menu-branding-logic";

const version = (status: "draft" | "published", number: number): MenuBrandingVersion => ({
  branding: createDefaultBranding(),
  version: number,
  status,
  updatedAt: "2026-10-22T10:00:00Z",
  updatedByName: "Owner",
  publishedAt: status === "published" ? "2026-10-22T10:00:00Z" : null,
  publishedByName: null,
});

describe("menu languages", () => {
  it("picks up to two, in the order tapped", () => {
    let list = toggleMenuLanguage([], "ar");

    list = toggleMenuLanguage(list, "en");
    expect(list).toEqual(["ar", "en"]);

    // a third waits until one is removed
    expect(toggleMenuLanguage(list, "tr")).toEqual(["ar", "en"]);
    expect(toggleMenuLanguage(list, "ar")).toEqual(["en"]);
  });

  it("any picked language can become the main one", () => {
    expect(makeMainLanguage(["ar", "en"], "en")).toEqual(["en", "ar"]);
    expect(makeMainLanguage(["ar", "en"], "de")).toEqual(["ar", "en"]);
    expect(sameLanguages(["ar", "en"], ["ar", "en"])).toBe(true);
    expect(sameLanguages(["ar", "en"], ["en", "ar"])).toBe(false);
  });
});

describe("steps and publishing", () => {
  it("flags what needs a look", () => {
    const branding = createDefaultBranding();

    expect(stepStatuses(branding, ["ar"])).toMatchObject({ languages: "done", colors: "done", identity: "todo", contact: "todo" });
    expect(stepStatuses(branding, []).languages).toBe("attention");

    branding.colorCount = 4;
    branding.colors.text = "#F0F0F0";
    expect(stepStatuses(branding, ["ar"]).colors).toBe("attention");

    expect(isBrandingStep("colors")).toBe(true);
    expect(isBrandingStep("nope")).toBe(false);
  });

  it("needs languages and a draft; logo, contact and readability only recommended", () => {
    const branding = createDefaultBranding();
    const checks = publishChecks(branding, ["ar", "en"]);

    expect(checks.find((check) => check.key === "logo")).toMatchObject({ ok: false, optional: true });
    expect(canPublish(checks, true)).toBe(true);
    expect(canPublish(checks, false)).toBe(false);
    expect(canPublish(publishChecks(branding, []), true)).toBe(false);
  });

  it("knows where the menu stands", () => {
    expect(brandingStatus({ menuLanguages: ["ar"], published: null, draft: null })).toEqual({ kind: "new" });
    expect(brandingStatus({ menuLanguages: ["ar"], published: version("published", 3), draft: null })).toEqual({ kind: "published", version: 3 });
    expect(brandingStatus({ menuLanguages: ["ar"], published: version("published", 3), draft: version("draft", 4) })).toEqual({ kind: "draft", version: 3 });
  });
});

describe("printing", () => {
  it("both languages, or each one alone", () => {
    expect(printLanguageChoices(["ar", "en"])).toEqual(["both", "ar", "en"]);
    expect(printLanguageChoices(["ar"])).toEqual(["ar"]);
    expect(printLanguageProps("both", ["ar", "en"])).toEqual({ language: "ar", singleLanguage: false });
    expect(printLanguageProps("en", ["ar", "en"])).toEqual({ language: "en", singleLanguage: true });
    expect(printLanguageProps("ar", ["ar"])).toEqual({ language: "ar", singleLanguage: true });
  });
});
