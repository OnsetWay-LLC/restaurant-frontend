import { describe, expect, it } from "vitest";

import {
  countryName,
  countryOptions,
  currencyName,
  currencyOptions,
  timeZoneLabel,
  timeZoneOffset,
  timeZoneOptions,
  withCurrentValue,
} from "./locale-names";

describe("countryName / currencyName", () => {
  it("names follow the language", () => {
    expect(countryName("JO", "en")).toBe("Jordan");
    expect(countryName("JO", "ar")).toBe("الأردن");
    expect(currencyName("JOD", "en")).toBe("Jordanian Dinar");
  });

  it("accepts lower case and spaces", () => {
    expect(countryName(" jo ", "en")).toBe("Jordan");
  });

  it("unknown or empty code never leaves a blank", () => {
    expect(countryName("", "en")).toBe("");
    expect(currencyName("zzz", "en")).toBe("ZZZ");
  });
});

describe("time zones", () => {
  it("readable label", () => {
    expect(timeZoneLabel("America/Argentina/Buenos_Aires")).toBe(
      "America / Argentina / Buenos Aires",
    );
  });

  it("offset for a known zone, empty for an unknown one", () => {
    expect(timeZoneOffset("Asia/Amman", new Date("2026-01-15T12:00:00Z"))).toBe(
      "GMT+3",
    );
    expect(timeZoneOffset("Not/AZone")).toBe("");
  });

  it("the list has Amman", () => {
    expect(timeZoneOptions().some((option) => option.value === "Asia/Amman")).toBe(
      true,
    );
  });
});

describe("options", () => {
  it("countries sorted by the translated name, searchable by code", () => {
    const options = countryOptions("en");
    const jordan = options.find((option) => option.value === "JO");

    expect(jordan?.keywords).toContain("JO");
    expect(options[0].label.localeCompare(options[1].label)).toBeLessThanOrEqual(0);
  });

  it("currencies show the code", () => {
    expect(currencyOptions("en").find((option) => option.value === "JOD")?.label).toBe(
      "Jordanian Dinar (JOD)",
    );
  });

  it("keeps a saved value missing from the list", () => {
    const options = withCurrentValue([], "XX");

    expect(options.map((option) => option.value)).toEqual(["XX"]);
    expect(withCurrentValue(options, "XX")).toHaveLength(1);
  });
});
