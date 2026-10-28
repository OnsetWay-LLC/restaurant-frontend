import type {
  PageSize,
} from "../branding/branding.types";

export interface PrintMenuOptions {
  pageSize: PageSize;
  landscape?: boolean;
}

/*
 * ==========================================
 * PRINT JUST THE MENU
 * ==========================================
 *
 * The pages are copied into a hidden frame
 * with the app's styles and nothing else, so
 * the app around them (dialogs, sheets, the
 * small previews in the design cards) never
 * reaches the paper. Printing waits for the
 * fonts and the photos.
 */
export async function printMenu(root: HTMLElement | null, { pageSize, landscape = false }: PrintMenuOptions): Promise<void> {
  const source = root?.matches(".mr-print-root") ? root : root?.querySelector<HTMLElement>(".mr-print-root");

  if (!source) {
    return;
  }

  const frame = document.createElement("iframe");

  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:fixed;inset-inline-start:-10000px;top:0;width:1px;height:1px;border:0;opacity:0;";
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  const win = frame.contentWindow;

  if (!doc || !win) {
    frame.remove();
    return;
  }

  const copy = source.cloneNode(true) as HTMLElement;

  copy.querySelectorAll(".mr-measure").forEach((node) => node.remove());

  const styles = [...document.querySelectorAll<HTMLElement>('style, link[rel="stylesheet"]')].map((node) => node.outerHTML).join("\n");
  const size = `${pageSize === "letter" ? "letter" : pageSize.toUpperCase()} ${landscape ? "landscape" : "portrait"}`;

  doc.open();
  doc.write(`<!doctype html>
<html lang="${document.documentElement.lang}" dir="${document.documentElement.dir || "ltr"}" class="${document.documentElement.className}">
<head>
<meta charset="utf-8">
<base href="${document.baseURI}">
<title>${document.title}</title>
${styles}
<style>
  @page { size: ${size}; margin: 0; }
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  .mr-print-root { display: block !important; gap: 0 !important; background: transparent !important; }
  .mr-print-page { box-shadow: none !important; margin: 0 !important; break-after: page; page-break-after: always; }
  .mr-print-page:last-child { break-after: auto; page-break-after: auto; }
</style>
</head>
<body></body>
</html>`);
  doc.close();
  doc.body.appendChild(doc.importNode(copy, true));

  await whenReady(doc);

  const cleanUp = () => {
    window.setTimeout(() => frame.remove(), 500);
  };

  win.addEventListener("afterprint", cleanUp, { once: true });
  win.focus();
  win.print();

  // some browsers never fire afterprint for a frame
  window.setTimeout(() => frame.isConnected && frame.remove(), 60_000);
}

async function whenReady(doc: Document): Promise<void> {
  const sheets = [...doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map(
    (link) => new Promise<void>((resolve) => (link.sheet ? resolve() : link.addEventListener("load", () => resolve(), { once: true }))),
  );
  const images = [...doc.images].map((image) => (image.complete ? Promise.resolve() : image.decode().catch(() => undefined)));

  await Promise.race([Promise.all([...sheets, ...images]), wait(4000)]);
  await Promise.race([doc.fonts?.ready ?? Promise.resolve(), wait(3000)]);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
