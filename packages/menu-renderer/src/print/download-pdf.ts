import type {
  PageSize,
} from "../branding/branding.types";

export interface DownloadPdfOptions {
  pageSize: PageSize;
  landscape?: boolean;
  fileName: string;

  /*
   * Called after each page (1-based), for a
   * progress label.
   */
  onPage?: (done: number, total: number) => void;
}

/*
 * ==========================================
 * THE PRINTED MENU AS A PDF FILE
 * ==========================================
 *
 * Each page shown is captured as a picture
 * at print resolution (~240 dpi) and placed
 * on a PDF page of the same paper size; the
 * file downloads at once. Both libraries load
 * only when the owner asks for a PDF.
 */
const PAPER_MM: Record<PageSize, [number, number]> = {
  a4: [210, 297],
  a5: [148, 210],
  letter: [215.9, 279.4],
};

export async function downloadMenuPdf(root: HTMLElement | null, { pageSize, landscape = false, fileName, onPage }: DownloadPdfOptions): Promise<void> {
  const source = root?.matches(".mr-print-root") ? root : root?.querySelector<HTMLElement>(".mr-print-root");
  const pages = source ? [...source.querySelectorAll<HTMLElement>(".mr-print-page")].filter((page) => !page.closest(".mr-measure")) : [];

  if (!pages.length) {
    return;
  }

  const [{ toJpeg }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const [short, long] = PAPER_MM[pageSize];
  const width = landscape ? long : short;
  const height = landscape ? short : long;
  const orientation = landscape ? "landscape" : "portrait";
  const pdf = new jsPDF({ orientation, unit: "mm", format: [short, long], compress: true });

  // fonts must be ready, or the picture falls back to system fonts
  await document.fonts?.ready;

  for (const [index, page] of pages.entries()) {
    const picture = await toJpeg(page, {
      quality: 0.92,
      pixelRatio: 2.5,
      cacheBust: false,
      backgroundColor: getComputedStyle(page).backgroundColor || "#ffffff",
      style: { boxShadow: "none", margin: "0", transform: "none" },
    });

    if (index > 0) {
      pdf.addPage([short, long], orientation);
    }

    pdf.addImage(picture, "JPEG", 0, 0, width, height, undefined, "FAST");
    onPage?.(index + 1, pages.length);
  }

  pdf.save(fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`);
}

/*
 * "Al Reef — menu (ar).pdf" without
 * characters files can't hold.
 */
export function pdfFileName(name: string, language: string | null): string {
  const safe = name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() || "menu";

  return `${safe} - menu${language ? ` (${language})` : ""}.pdf`;
}
