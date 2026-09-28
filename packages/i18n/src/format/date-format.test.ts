import { describe, expect, it } from "vitest";

import { formatDate, formatDateTime, formatRelativeTime } from "./date-format";

const NOW = new Date("2026-09-27T10:00:00Z");

describe("formatRelativeTime", () => {
  it.each([
    ["2026-09-27T09:59:30Z", "now"],
    ["2026-09-27T08:00:00Z", "2 hours ago"],
    ["2026-09-26T10:00:00Z", "yesterday"],
    ["2026-09-17T10:00:00Z", "last week"],
    ["2026-07-27T10:00:00Z", "2 months ago"],
    ["2026-09-30T10:00:00Z", "in 3 days"],
  ])("%s → %s (en)", (value, expected) => {
    expect(formatRelativeTime(value, "en", NOW)).toBe(expected);
  });

  it("formats in Arabic", () => {
    expect(formatRelativeTime("2026-09-27T08:00:00Z", "ar", NOW)).toContain("ساعت");
  });

  it("invalid input → empty", () => {
    expect(formatRelativeTime("not a date", "en", NOW)).toBe("");
  });
});

describe("formatDateTime / formatDate", () => {
  it("formats a valid date and ignores invalid ones", () => {
    expect(formatDate("2026-09-27T10:00:00Z", "en")).toContain("2026");
    expect(formatDateTime("2026-09-27T10:00:00Z", "en")).toContain("2026");
    expect(formatDate("", "en")).toBe("");
  });
});
