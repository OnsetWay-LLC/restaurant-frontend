/*
 * ==========================================
 * REPORT FOOTER (2026-11-19)
 * ==========================================
 *
 * Every report the backend makes ends with
 * this line and, under it, when it was
 * issued. Whatever this app prints itself
 * (invoices, statements, receipts…) ends the
 * same way. The line is the backend's exact
 * text: never translated, never "fixed".
 */
export const REPORT_FOOTER_LINE = "onsetwayResturant mangment system@onsetwayL.L.C@2026";

export interface ReportFooterOptions {
  /*
   * The reader's language (date / time words
   * and digits).
   */
  lang: string;

  /*
   * The branch's (else the restaurant's) IANA
   * zone; missing or unknown = this device's.
   */
  timeZone?: string | null;

  /*
   * When it was issued (tests); now by
   * default.
   */
  at?: Date;
}

function escapeText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/*
 * Date + time in the reader's language, in
 * the branch's zone when it is a real one.
 */
export function formatIssuedAt(at: Date, lang: string, timeZone?: string | null): string {
  const options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" };
  const locale = lang || "en";

  if (timeZone) {
    try {
      return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(at);
    } catch {
      // An unknown zone: fall back to this device's.
    }
  }

  try {
    return new Intl.DateTimeFormat(locale, options).format(at);
  } catch {
    return new Intl.DateTimeFormat("en", options).format(at);
  }
}

/*
 * The two lines as plain text (for tests and
 * anything not HTML).
 */
export function reportFooterLines(options: ReportFooterOptions): [string, string] {
  return [REPORT_FOOTER_LINE, formatIssuedAt(options.at ?? new Date(), options.lang, options.timeZone)];
}

/*
 * The footer block, self-styled (works in any
 * printed page, thermal or A4).
 */
export function reportFooterHtml(options: ReportFooterOptions): string {
  const [line, issued] = reportFooterLines(options);

  return (
    `<footer data-ow-report-footer style="margin-top:16px;padding-top:6px;border-top:1px solid #999;text-align:center;font-size:10px;line-height:1.5;color:#444;page-break-inside:avoid;break-inside:avoid">` +
    `<div dir="ltr">${escapeText(line)}</div>` +
    `<div lang="${escapeText(options.lang || "en")}" dir="auto">${escapeText(issued)}</div>` +
    `</footer>`
  );
}

/*
 * The page with the footer added last in
 * <body>. A page that already has the line
 * (the backend's own reports) is left as it
 * is — never two footers.
 */
export function withReportFooter(html: string, options: ReportFooterOptions): string {
  if (html.includes(REPORT_FOOTER_LINE)) {
    return html;
  }

  const footer = reportFooterHtml(options);
  const closing = html.search(/<\/body>/i);

  return closing >= 0 ? `${html.slice(0, closing)}${footer}${html.slice(closing)}` : `${html}${footer}`;
}
