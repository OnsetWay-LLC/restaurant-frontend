import {
  i18n,
} from "@onsetway/i18n";

import {
  currentReportPaper,
  withReportPaper,
} from "../../lib/report-paper";

import {
  withReportFooter,
} from "../../lib/report-footer";

/*
 * Print a self-contained HTML page (a receipt,
 * an invoice, a statement) through a hidden
 * iframe, then remove it. The page takes the
 * paper size chosen on the letterhead (current
 * branch, else the restaurant, else A4), and
 * ends with the report footer (the system line
 * + when it was issued, in the reader's
 * language and the branch's zone) unless the
 * page already has it (backend reports).
 */
export function printHtml(html: string, footer: { lang?: string; timeZone?: string | null } = {}): void {
  const withFooter = withReportFooter(html, {
    lang: footer.lang ?? i18n.resolvedLanguage ?? "en",
    timeZone: footer.timeZone,
  });

  void currentReportPaper().then((paper) => printNow(withReportPaper(withFooter, paper)));
}

function printNow(html: string): void {
  const frame = document.createElement("iframe");

  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:fixed;inset-inline-start:-10000px;top:0;width:1px;height:1px;border:0;opacity:0;";
  document.body.appendChild(frame);

  const win = frame.contentWindow;
  const doc = frame.contentDocument;

  if (!win || !doc) {
    frame.remove();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  window.setTimeout(() => {
    win.focus();
    win.print();
    window.setTimeout(() => frame.remove(), 1000);
  }, 150);
}
