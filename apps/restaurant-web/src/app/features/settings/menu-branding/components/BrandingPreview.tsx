import {
  useRef,
  useState,
} from "react";

import type {
  RefObject,
} from "react";

import {
  Download,
  FileText,
  Loader2,
  Maximize2,
  Printer,
  RotateCcw,
  Smartphone,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  DigitalMenu,
  downloadMenuPdf,
  languageName,
  pdfFileName,
  PrintMenu,
  PrintPreview,
  printMenu,
  printStyleOf,
  printsAsTrifold,
} from "@onsetway/menu-renderer";

import {
  Button,
  DeviceFrame,
  SegmentedControl,
  ZoomViewer,
} from "@onsetway/ui";

import {
  useBrandingPage,
} from "../branding-page-context";

import {
  printLanguageChoices,
  printLanguageProps,
} from "../menu-branding-logic";

import type {
  PrintLanguageChoice,
} from "../menu-branding-logic";

import {
  useRealMenu,
  useSampleMenu,
} from "./use-sample-menu";

import {
  publicOrigin,
} from "../../../dining/dining-common";

/*
 * ==========================================
 * LIVE PREVIEW (always next to the steps)
 * ==========================================
 *
 * The real QR menu in a phone, or the real
 * printed pages — the same code guests get,
 * fed the owner's working copy. Until the
 * owner has items, it shows the sample menu
 * in the restaurant's languages and currency.
 */
export type PreviewMedium = "digital" | "print";

export interface BrandingPreviewProps {
  medium: PreviewMedium;
  onMediumChange: (medium: PreviewMedium) => void;
  className?: string;
}

/*
 * Where the printed QR leads: the guests'
 * menu address (public route proposed with
 * the branding requests).
 */
function guestMenuUrl(): string {
  return `${publicOrigin()}/menu`;
}

export function BrandingPreview({ medium, onMediumChange, className }: BrandingPreviewProps) {
  const { t, i18n } = useTranslation("restaurant/menu-branding");
  const { branding, languages, restaurantName, displayName, currency, mediaBase } = useBrandingPage();
  const [replay, setReplay] = useState(0);
  const [printChoice, setPrintChoice] = useState<PrintLanguageChoice>("both");

  const menu = useSampleMenu(languages, i18n.language, currency);
  const real = useRealMenu();
  const menuLanguages = menu.menu_languages;
  const choices = printLanguageChoices(menuLanguages);
  const choice = choices.includes(printChoice) ? printChoice : choices[0];
  const printProps = printLanguageProps(choice, menuLanguages);

  const pages = useRef<HTMLDivElement>(null);
  const zoomPages = useRef<HTMLDivElement>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

  /*
   * Prints exactly the pages shown (language
   * choice included), at the paper's size and
   * direction (the tri-fold is landscape).
   */
  const print = (from: HTMLElement | null) =>
    void printMenu(from, { pageSize: branding.print.pageSize, landscape: printsAsTrifold(printStyleOf(branding)) });

  /*
   * The same pages as a PDF file, downloaded
   * at once (the progress shows on the button).
   */
  const [pdf, setPdf] = useState<{ done: number; total: number } | null>(null);
  const [pdfFailed, setPdfFailed] = useState(false);

  const download = async (from: HTMLElement | null) => {
    setPdfFailed(false);
    setPdf({ done: 0, total: 0 });

    try {
      await downloadMenuPdf(from, {
        pageSize: branding.print.pageSize,
        landscape: printsAsTrifold(printStyleOf(branding)),
        fileName: pdfFileName(displayName, printProps.singleLanguage ? (printProps.language ?? null) : null),
        onPage: (done, total) => setPdf({ done, total }),
      });
    } catch {
      setPdfFailed(true);
    } finally {
      setPdf(null);
    }
  };

  const pdfButton = (from: RefObject<HTMLDivElement | null>) => (
    <Button size="sm" variant="primary" disabled={pdf !== null} onClick={() => void download(from.current)}>
      {pdf ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
      <span className="max-sm:sr-only">{pdf ? t("preview.pdfWorking", { done: pdf.done, total: pdf.total || "…" }) : t("preview.pdf")}</span>
    </Button>
  );

  const printMenuProps = {
    branding,
    menu,
    language: printProps.language,
    singleLanguage: printProps.singleLanguage,
    restaurantName,
    mediaBase,
    qrUrl: branding.print.includeQr ? guestMenuUrl() : null,
  };

  return (
    <div className={className}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SegmentedControl
          aria-label={t("preview.which")}
          size="sm"
          tone="primary"
          value={medium}
          onValueChange={(value) => onMediumChange(value as PreviewMedium)}
          options={[
            { value: "digital", label: t("preview.digital"), icon: <Smartphone /> },
            { value: "print", label: t("preview.print"), icon: <FileText /> },
          ]}
        />
        <span className="flex-1" />
        {medium === "digital" ? (
          <Button size="sm" variant="ghost" onClick={() => setReplay((value) => value + 1)}>
            <RotateCcw aria-hidden="true" />
            {t("preview.replay")}
          </Button>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={() => setZoomOpen(true)}>
              <Maximize2 aria-hidden="true" />
              {t("preview.zoom.open")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => print(pages.current)}>
              <Printer aria-hidden="true" />
              {t("preview.printNow")}
            </Button>
            {pdfButton(pages)}
          </>
        )}
      </div>

      {pdfFailed && <p role="alert" className="mb-3 type-caption text-danger">{t("preview.pdfFailed")}</p>}

      {medium === "print" && choices.length > 1 && (
        <div className="mb-3">
          <SegmentedControl
            aria-label={t("preview.printLanguage")}
            size="sm"
            value={choice}
            onValueChange={setPrintChoice}
            options={choices.map((value) => ({
              value,
              label: value === "both" ? t("preview.bothLanguages") : t("preview.onlyLanguage", { language: languageName(value) }),
            }))}
          />
        </div>
      )}

      {medium === "digital" ? (
        <DeviceFrame label={t("preview.digital")}>
          <DigitalMenu
            branding={branding}
            menu={menu}
            language={i18n.language}
            restaurantName={restaurantName}
            mediaBase={mediaBase}
            preview
            introKey={replay}
          />
        </DeviceFrame>
      ) : (
        <div ref={pages} className="max-h-[75vh] overflow-y-auto rounded-card bg-surface-muted p-4">
          <button type="button" onClick={() => setZoomOpen(true)} aria-label={t("preview.zoom.open")} className="block w-full cursor-zoom-in rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
            <PrintPreview {...printMenuProps} />
          </button>
        </div>
      )}

      <ZoomViewer
        open={zoomOpen}
        onOpenChange={setZoomOpen}
        title={t("preview.zoom.title")}
        labels={{ close: t("preview.zoom.close"), zoomIn: t("preview.zoom.in"), zoomOut: t("preview.zoom.out"), fit: t("preview.zoom.fit") }}
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => print(zoomPages.current)}>
              <Printer aria-hidden="true" />
              <span className="max-sm:sr-only">{t("preview.printNow")}</span>
            </Button>
            {pdfButton(zoomPages)}
          </>
        }
      >
        <div ref={zoomPages}>
          <PrintMenu {...printMenuProps} />
        </div>
      </ZoomViewer>

      <p className="mt-3 type-caption text-fg-muted">{real.menu ? t("preview.realNote", { branch: real.branchName }) : t("preview.sampleNote")}</p>
    </div>
  );
}
