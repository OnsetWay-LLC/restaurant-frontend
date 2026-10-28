import { describe, expect, it } from "vitest";

import {
  formatPhone,
  isLegacyPhone,
  isValidPhone,
  normalizePhone,
  splitPhone,
} from "./phone";

describe("normalizePhone (contract B)", () => {
  it("removes spaces, dashes and brackets", () => {
    expect(normalizePhone("+962 79-123 (4567)", "JO")).toBe("+962791234567");
  });

  it("turns 00… into +…", () => {
    expect(normalizePhone("00962 79-123-4567", "JO")).toBe("+962791234567");
  });

  it("adds the country code to a local number, without its leading 0", () => {
    expect(normalizePhone("0791234567", "JO")).toBe("+962791234567");
    expect(normalizePhone("791234567", "JO")).toBe("+962791234567");
    expect(normalizePhone("0501234567", "SA")).toBe("+966501234567");
  });

  it("keeps an international number as typed, whatever the country", () => {
    expect(normalizePhone("+966501234567", "JO")).toBe("+966501234567");
  });

  it("empty stays empty (clears the number)", () => {
    expect(normalizePhone("   ", "JO")).toBe("");
    expect(normalizePhone("0", "JO")).toBe("");
  });
});

describe("isValidPhone", () => {
  it("+ and 7–15 digits", () => {
    expect(isValidPhone("+962791234567")).toBe(true);
    expect(isValidPhone("+1234567")).toBe(true);
    expect(isValidPhone("+123456")).toBe(false);
    expect(isValidPhone("+1234567890123456")).toBe(false);
    expect(isValidPhone("0791234567")).toBe(false);
  });
});

describe("isLegacyPhone", () => {
  it("spots numbers saved before the rule", () => {
    expect(isLegacyPhone("0790000000")).toBe(true);
    expect(isLegacyPhone("+962 79 000 0000")).toBe(false);
    expect(isLegacyPhone("+962790000000")).toBe(false);
    expect(isLegacyPhone(null)).toBe(false);
    expect(isLegacyPhone("")).toBe(false);
  });
});

describe("splitPhone / formatPhone", () => {
  it("finds the country from the longest code", () => {
    expect(splitPhone("+962791234567")).toEqual({ country: "JO", national: "791234567" });
    expect(splitPhone("+12025550123")).toEqual({ country: "US", national: "2025550123" });
    expect(splitPhone("+447700900123").country).toBe("GB");
  });

  it("reads nicely", () => {
    expect(formatPhone("+962791234567")).toBe("+962 79 123 4567");
    expect(formatPhone("0790000000")).toBe("0790000000");
    expect(formatPhone(null)).toBe("");
  });
});
