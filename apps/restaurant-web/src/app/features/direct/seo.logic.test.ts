import {
  describe,
  expect,
  it,
} from "vitest";

import {
  keywordList,
  sameSeo,
  seoBody,
  seoMapOf,
  seoProblems,
  seoValues,
  slugify,
  type SeoValues,
} from "./seo-common";

const blank: SeoValues = { title: "", description: "", slug: "", keywords: "", noindex: false };

describe("online store SEO (C1 §7)", () => {
  it("reads current values from the public menu", () => {
    const map = seoMapOf({ seo: { b1: { ar: { title: "مطعم", description: "وصف", slug: "مطعم", keywords: ["شاورما", "غداء"], noindex: true } } } });

    expect(seoValues(map, "b1", "ar")).toEqual({ title: "مطعم", description: "وصف", slug: "مطعم", keywords: "شاورما, غداء", noindex: true });
    expect(seoValues(map, "b1", "en")).toEqual(blank);
    expect(seoMapOf({ seo: [] })).toEqual({});
  });

  it("makes slugs and keyword lists", () => {
    expect(slugify("  Mixed Grill Plate! ")).toBe("mixed-grill-plate");
    expect(slugify("مشاوي مشكلة")).toBe("مشاوي-مشكلة");
    expect(keywordList("grill, Grill،  kebab\n , ")).toEqual(["grill", "kebab"]);
  });

  it("checks the limits", () => {
    expect(seoProblems(blank)).toEqual({ title: "seo.errors.empty" });
    expect(seoProblems({ ...blank, title: "x".repeat(71) }).title).toBe("seo.errors.title");
    expect(seoProblems({ ...blank, description: "x".repeat(171) }).description).toBe("seo.errors.description");
    expect(seoProblems({ ...blank, slug: "Bad Slug" }).slug).toBe("seo.errors.slug");
    expect(seoProblems({ ...blank, slug: "good-slug-1" })).toEqual({});
    expect(seoProblems({ ...blank, noindex: true })).toEqual({});
    expect(seoProblems({ ...blank, keywords: Array.from({ length: 21 }, (_, index) => `k${index}`).join(",") }).keywords).toBe("seo.errors.keywordsMany");
  });

  it("builds the body and compares", () => {
    expect(seoBody({ title: " T ", description: "D", slug: "s", keywords: "a, b", noindex: false }, "en")).toEqual({ locale: "en", title: "T", description: "D", slug: "s", keywords: ["a", "b"], noindex: false });
    expect(sameSeo({ ...blank, keywords: "a,b" }, { ...blank, keywords: " a , b " })).toBe(true);
    expect(sameSeo(blank, { ...blank, noindex: true })).toBe(false);
  });
});
