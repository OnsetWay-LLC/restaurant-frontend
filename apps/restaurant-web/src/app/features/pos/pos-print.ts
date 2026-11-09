/*
 * Print a self-contained HTML page (a receipt)
 * through a hidden iframe, then remove it.
 */
export function printHtml(html: string): void {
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
