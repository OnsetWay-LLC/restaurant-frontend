/*
 * ==========================================
 * PRINT ON THIS DEVICE (USB / Bluetooth)
 * ==========================================
 *
 * A USB / Bluetooth printer hangs on a device:
 * the server never reaches it, the device's
 * browser prints to it. So the tests of such a
 * printer print here, from a hidden frame with
 * the page's own styles, sized to the paper.
 *
 * Browsers show their print window unless the
 * kiosk runs Edge with --kiosk-printing (then
 * it goes straight to the Windows default
 * printer).
 */
// the printable width of the roll (the head is narrower than the paper)
export const THERMAL_WIDTH_MM: Record<string, number> = { "58mm": 48, "80mm": 72 };

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export function testSheetHtml({ title, body, name, paper, time }: { title: string; body: string; name: string; paper: string; time: string }): string {
  return `<div class="sheet"><p class="big">${escapeHtml(title)}</p><p>${escapeHtml(name)}</p><p>${escapeHtml(paper)} · ${escapeHtml(time)}</p><hr/><p>${escapeHtml(body)}</p><p class="ruler">1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ</p><p class="ruler">||||||||||||||||||||||||||||||||||||||||||||||||</p></div>`;
}

export function printOnDevice({ html, paper, dir }: { html: string; paper: string; dir: "rtl" | "ltr" }): Promise<void> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    const width = THERMAL_WIDTH_MM[paper];
    const page = width ? `@page { margin: 0; }` : `@page { size: ${paper === "a5" ? "A5" : "A4"}; margin: 10mm; }`;
    const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((node) => node.outerHTML)
      .join("");

    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;inset-inline-start:-10000px;top:0;width:0;height:0;border:0;";
    document.body.appendChild(frame);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      frame.remove();
      resolve();
    };

    const doc = frame.contentDocument;

    if (!doc || !frame.contentWindow) {
      finish();

      return;
    }

    doc.open();
    doc.write(
      `<!doctype html><html dir="${dir}"><head><meta charset="utf-8"/>${styles}<style>${page}
html,body{margin:0;background:#fff;color:#000;}
body{width:${width ? `${width}mm` : "auto"};max-width:100%;margin:0 auto;box-sizing:border-box;padding:${width ? "2mm 1mm" : "0"};overflow-wrap:anywhere;font-family:ui-monospace,Consolas,monospace;font-size:12px;}
figure{margin:0 !important;} figure > div{max-width:none !important;box-shadow:none !important;}
.sheet{text-align:center;} .sheet p{margin:2mm 0;} .sheet .big{font-size:18px;font-weight:700;} .sheet .ruler{word-break:break-all;font-size:10px;}
</style></head><body>${html}</body></html>`,
    );
    doc.close();

    const win = frame.contentWindow;

    win.addEventListener("afterprint", finish);
    // fonts / stylesheet links need a moment
    window.setTimeout(() => {
      try {
        win.focus();
        win.print();
      } finally {
        // print() blocks in Chrome / Edge; Safari returns at once
        window.setTimeout(finish, 1000);
      }
    }, 300);
  });
}

/*
 * The sample receipt on screen (SetupPreview
 * marks it), printed as it looks.
 */
export const sampleReceiptHtml = (): string | null => document.querySelector("[data-print-sample] figure")?.outerHTML ?? null;
