import { describe, expect, it } from "vitest";

import { formatIssuedAt, REPORT_FOOTER_LINE, reportFooterHtml, reportFooterLines, withReportFooter } from "./report-footer";

const at = new Date("2026-11-19T21:30:00Z");

describe("report footer (2026-11-19)", () => {
  it("keeps the backend's line exactly", () => {
    expect(REPORT_FOOTER_LINE).toBe("onsetwayResturant mangment system@onsetwayL.L.C@2026");
    expect(reportFooterLines({ lang: "ar", at })[0]).toBe(REPORT_FOOTER_LINE);
  });

  it("writes the issue time in the branch's zone and the reader's language", () => {
    const amman = formatIssuedAt(at, "en", "Asia/Amman");
    const utc = formatIssuedAt(at, "en", "UTC");

    // Amman is UTC+3: 21:30 UTC is already the next day there.
    expect(amman).toContain("20");
    expect(amman).not.toBe(utc);
    expect(formatIssuedAt(at, "en", "Not/AZone")).toBe(formatIssuedAt(at, "en"));
    expect(formatIssuedAt(at, "ar", "UTC")).not.toBe(utc);
  });

  it("adds the footer last in <body>, once", () => {
    const html = "<!doctype html><html><head></head><body><h1>Invoice</h1></body></html>";
    const out = withReportFooter(html, { lang: "en", timeZone: "UTC", at });

    expect(out).toContain(`${REPORT_FOOTER_LINE}</div>`);
    expect(out.indexOf(REPORT_FOOTER_LINE)).toBeGreaterThan(out.indexOf("<h1>"));
    expect(out.endsWith("</footer></body></html>")).toBe(true);
    expect(withReportFooter(out, { lang: "en", at })).toBe(out);
  });

  it("leaves a backend report that already has the line; works without <body>", () => {
    const server = `<html><body>x<p>${REPORT_FOOTER_LINE}</p><p>19/11/2026</p></body></html>`;

    expect(withReportFooter(server, { lang: "ar", at })).toBe(server);
    expect(withReportFooter("<p>x</p>", { lang: "en", at }).startsWith("<p>x</p><footer")).toBe(true);
  });

  it("escapes what it writes", () => {
    expect(reportFooterHtml({ lang: '"><script>', at })).not.toContain("<script>");
  });
});
