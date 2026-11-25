import {
  Printer as PrinterIcon,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
} from "@onsetway/ui";

import {
  usePrinters,
} from "./printers.api";

/*
 * The kiosk settings' link to the printer
 * setup wizard: the kiosk receipt printer(s)
 * of the branch by name, or a "set up" button.
 */
export function KioskPrinterLink({ branchId }: { branchId: string }) {
  const { t } = useTranslation("printer-setup");
  const printers = usePrinters(branchId);
  const kiosk = (printers.data ?? []).filter((row) => row.purpose === "kiosk_receipts" && row.is_active);
  const first = kiosk[0];
  const names = new Intl.ListFormat(i18n.language).format(kiosk.map((row) => row.name));

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface-muted p-3">
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
          <PrinterIcon className="size-4" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <p className="type-body-sm font-semibold text-fg">{t("kioskLink.title")}</p>
          <p className="type-caption text-fg-secondary">{first ? <bdi>{t("kioskLink.current", { name: names })}</bdi> : t("kioskLink.none")}</p>
        </div>
      </div>
      {first ? (
        <Link to={`/settings/printers/${encodeURIComponent(first.id)}?branch=${encodeURIComponent(branchId)}`} className={buttonVariants({ size: "sm", variant: "outline" })}>
          {t("kioskLink.edit")}
        </Link>
      ) : (
        <Link to={`/settings/printers/new?purpose=kiosk_receipts&branch=${encodeURIComponent(branchId)}`} className={buttonVariants({ size: "sm" })}>
          {t("kioskLink.setup")}
        </Link>
      )}
    </div>
  );
}
