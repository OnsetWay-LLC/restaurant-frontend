import {
  currentReportPaper,
  withReportPaper,
} from "../../lib/report-paper";

/*
 * Print a self-contained HTML page (a receipt,
 * an invoice, a statement) through a hidden
 * iframe, then remove it. The page takes the
 * paper size chosen on the letterhead (current
 * branch, else the restaurant, else A4).
 */
export function printHtml(html: string): void {
  void currentReportPaper().then((paper) => printNow(withReportPaper(html, paper)));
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
