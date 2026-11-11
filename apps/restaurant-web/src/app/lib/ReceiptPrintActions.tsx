import {
  useState,
} from "react";

import {
  FileDown,
  Printer,
} from "lucide-react";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  RowActionsMenu,
} from "@onsetway/ui";

import {
  downloadServerReceipt,
  printServerReceipt,
  receiptLang,
  type ReceiptDoc,
  type ReceiptPaper,
} from "./server-receipt";

/*
 * ==========================================
 * PRINT FROM THE SERVER (X5 §1)
 * ==========================================
 *
 * "Print" uses the server's default paper; the
 * menu beside it picks 72 mm or A4, or saves a
 * PDF. The page is printed as the server made
 * it.
 */
export function ReceiptPrintActions({
  doc,
  id,
  fileName,
}: {
  doc: ReceiptDoc;
  id: string;
  fileName: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/common",
    );

  const showError =
    useErrorToast();

  const [
    busy,
    setBusy,
  ] =
    useState(false);

  const lang =
    receiptLang(i18n.resolvedLanguage);

  const run =
    (task: () => Promise<void>) => {
      if (busy) return;

      setBusy(true);
      task()
        .catch(showError)
        .finally(() => setBusy(false));
    };

  const print =
    (paper?: ReceiptPaper) => run(() => printServerReceipt(doc, id, { paper, lang }));

  const pdf =
    (paper: ReceiptPaper) => run(() => downloadServerReceipt(doc, id, { paper, lang, fileName: `${fileName}.pdf` }));

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="outline"
        isLoading={busy}
        loadingText={t("receiptPrint.printing")}
        onClick={() => print()}
      >
        <Printer
          aria-hidden="true"
          className="size-4"
        />
        {t("receiptPrint.print")}
      </Button>
      <RowActionsMenu
        label={t("receiptPrint.more")}
        dir={i18n.dir()}
        items={[
          { id: "72mm", label: t("receiptPrint.print72"), icon: <Printer aria-hidden="true" className="size-4" />, disabled: busy, onSelect: () => print("72mm") },
          { id: "a4", label: t("receiptPrint.printA4"), icon: <Printer aria-hidden="true" className="size-4" />, disabled: busy, onSelect: () => print("a4") },
          { id: "pdf-a4", label: t("receiptPrint.pdfA4"), icon: <FileDown aria-hidden="true" className="size-4" />, disabled: busy, separatorBefore: true, onSelect: () => pdf("a4") },
          { id: "pdf-72mm", label: t("receiptPrint.pdf72"), icon: <FileDown aria-hidden="true" className="size-4" />, disabled: busy, onSelect: () => pdf("72mm") },
        ]}
      />
    </div>
  );
}
