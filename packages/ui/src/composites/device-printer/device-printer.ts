/*
 * ==========================================
 * DEVICE PRINTER & PAPER (per device)
 * ==========================================
 *
 * The device (POS / KDS screen) is what is
 * physically connected to the printer, so the
 * choice lives on the device (localStorage),
 * not on the server.
 *
 * Every print still goes through the browser's
 * print dialog: it reaches any USB, Bluetooth
 * or network printer installed on the device.
 * Bluetooth / USB direct printing would need a
 * driver per printer model (raw ESC/POS), so
 * the choice is kept and the dialog is used —
 * the card says so.
 */
export const PRINTER_CONNECTIONS = ["system", "network", "bluetooth", "usb"] as const;

export type PrinterConnection = (typeof PRINTER_CONNECTIONS)[number];

export const DEVICE_PAPER_SIZES = ["80mm", "58mm", "A4", "A5"] as const;

export type DevicePaper = (typeof DEVICE_PAPER_SIZES)[number];

export interface DevicePrinterSettings {
  connection: PrinterConnection;
  paper: DevicePaper;
  copies: number;
  autoPrint: boolean;
  host: string;
  port: string;
}

export const DEFAULT_PRINTER_SETTINGS: DevicePrinterSettings = {
  connection: "system",
  paper: "80mm",
  copies: 1,
  autoPrint: false,
  host: "",
  port: "9100",
};

export const MAX_PRINT_COPIES = 5;

/*
 * Paper → page size, margins, the printable
 * width and font sizes. Thermal rolls print on
 * a narrower area than the roll itself.
 */
export interface DevicePaperSpec {
  page: string;
  margin: string;
  width: string | null;
  font: number;
  heading: number;
  thermal: boolean;
}

export const DEVICE_PAPER_SPECS: Record<DevicePaper, DevicePaperSpec> = {
  "80mm": { page: "80mm 297mm", margin: "2mm 4mm", width: "72mm", font: 12, heading: 15, thermal: true },
  "58mm": { page: "58mm 297mm", margin: "2mm 5mm", width: "48mm", font: 10, heading: 13, thermal: true },
  A4: { page: "A4", margin: "12mm", width: null, font: 12, heading: 18, thermal: false },
  A5: { page: "A5", margin: "10mm", width: null, font: 11, heading: 16, thermal: false },
};

export const isDevicePaper = (value: unknown): value is DevicePaper => (DEVICE_PAPER_SIZES as readonly unknown[]).includes(value);

export const isPrinterConnection = (value: unknown): value is PrinterConnection => (PRINTER_CONNECTIONS as readonly unknown[]).includes(value);

/*
 * The CSS that fits a page to the paper. It is
 * added last in <head>, so it wins over the
 * page's own sizes.
 */
export function paperCss(paper: DevicePaper): string {
  const spec = DEVICE_PAPER_SPECS[paper] ?? DEVICE_PAPER_SPECS["80mm"];
  const body = spec.width
    ? `html body{width:${spec.width};max-width:${spec.width};margin:0 auto;padding:0;font-size:${spec.font}px;line-height:1.35}`
    : `html body{width:auto;max-width:none;margin:0;padding:0;font-size:${spec.font}px}`;
  const thermal = spec.thermal ? `html body h1{font-size:${spec.heading}px}html body .strong td{font-size:${spec.font + 2}px}html body img,html body svg{max-width:100%;height:auto}` : `html body h1{font-size:${spec.heading}px}`;

  return `@page{size:${spec.page};margin:${spec.margin}}${body}${thermal}.ow-copy{break-after:page;page-break-after:always}.ow-copy:last-child{break-after:auto;page-break-after:auto}`;
}

export const clampCopies = (value: unknown): number => {
  const number = Math.trunc(Number(value));

  return Number.isFinite(number) ? Math.min(MAX_PRINT_COPIES, Math.max(1, number)) : 1;
};

/*
 * A full HTML page → the same page fitted to the
 * paper, its body repeated once per copy (one
 * page each).
 */
export function applyPaper(html: string, settings: Pick<DevicePrinterSettings, "paper" | "copies">): string {
  const style = `<style data-ow-paper>${paperCss(settings.paper)}</style>`;
  const copies = clampCopies(settings.copies);
  let out = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${style}</head>`) : `${style}${html}`;

  if (copies > 1) {
    const match = /(<body[^>]*>)([\s\S]*?)(<\/body>)/i.exec(out);

    if (match) {
      const inner = match[2] ?? "";
      const repeated = Array.from({ length: copies }, () => `<div class="ow-copy">${inner}</div>`).join("");

      out = out.replace(match[0], `${match[1]}${repeated}${match[3]}`);
    }
  }

  return out;
}

/*
 * ---------- storage ----------
 */
type StorageLike = Pick<Storage, "getItem" | "setItem">;

const defaultStorage = (): StorageLike | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

export function normalizePrinterSettings(raw: unknown): DevicePrinterSettings {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof DevicePrinterSettings, unknown>>;

  return {
    connection: isPrinterConnection(value.connection) ? value.connection : DEFAULT_PRINTER_SETTINGS.connection,
    paper: isDevicePaper(value.paper) ? value.paper : DEFAULT_PRINTER_SETTINGS.paper,
    copies: clampCopies(value.copies ?? 1),
    autoPrint: value.autoPrint === true,
    host: typeof value.host === "string" ? value.host.trim().slice(0, 120) : "",
    port: typeof value.port === "string" && /^\d{1,5}$/.test(value.port) ? value.port : DEFAULT_PRINTER_SETTINGS.port,
  };
}

export function loadPrinterSettings(key: string, storage: StorageLike | null = defaultStorage()): DevicePrinterSettings {
  try {
    const raw = storage?.getItem(key);

    return normalizePrinterSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULT_PRINTER_SETTINGS };
  }
}

export function savePrinterSettings(key: string, settings: DevicePrinterSettings, storage: StorageLike | null = defaultStorage()): boolean {
  try {
    if (!storage) return false;

    storage.setItem(key, JSON.stringify(normalizePrinterSettings(settings)));

    return true;
  } catch {
    return false;
  }
}

/*
 * IP / host name and port of a network printer.
 */
export function networkProblem(settings: Pick<DevicePrinterSettings, "host" | "port">): "host" | "port" | null {
  const host = settings.host.trim();

  if (!host || !/^[A-Za-z0-9.-]{1,120}$/.test(host)) return "host";

  const port = Number(settings.port);

  if (!/^\d{1,5}$/.test(settings.port) || port < 1 || port > 65535) return "port";

  return null;
}

/*
 * Can this browser talk to the printer by
 * itself? (Chrome / Edge on desktop and Android.)
 */
export function directSupport(connection: PrinterConnection, nav: unknown = typeof navigator === "undefined" ? undefined : navigator): boolean {
  const box = (nav ?? {}) as { bluetooth?: unknown; usb?: unknown };

  if (connection === "bluetooth") return Boolean(box.bluetooth);
  if (connection === "usb") return Boolean(box.usb);

  return true;
}

/*
 * ---------- printing ----------
 *
 * A hidden frame gets the page and prints it;
 * the screen stays as it is.
 */
export function printDocument(html: string): void {
  if (typeof document === "undefined") return;

  const frame = document.createElement("iframe");

  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:fixed;inset-inline-start:-10000px;top:0;width:0;height:0;border:0;opacity:0;";
  document.body.appendChild(frame);

  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } finally {
      window.setTimeout(() => frame.remove(), 1000);
    }
  };

  frame.srcdoc = html;
}

const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/*
 * A test page: the title, a few lines and a
 * ruler, to check width and cutting.
 */
export function testPageHtml({ title, lines, language, dir }: { title: string; lines: string[]; language: string; dir: "rtl" | "ltr" }): string {
  const rows = lines.map((line) => `<p>${escape(line)}</p>`).join("");

  return `<!doctype html><html lang="${escape(language)}" dir="${dir}"><head><meta charset="utf-8"><title>${escape(title)}</title><style>body{font-family:system-ui,sans-serif;color:#000}h1{text-align:center;margin:0 0 6px}p{margin:2px 0}.ruler{border-top:2px solid #000;border-bottom:2px dashed #000;height:6px;margin:8px 0}.big{font-size:1.6em;font-weight:700;text-align:center;direction:ltr}</style></head><body><h1>${escape(title)}</h1><div class="ruler"></div>${rows}<div class="big">0123456789</div><div class="ruler"></div></body></html>`;
}
