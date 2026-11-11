import {
  FileCheck2,
  Send,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  QrCode,
} from "@onsetway/menu-renderer";

import {
  Button,
  SectionCard,
  Skeleton,
  StatusBadge,
  toast,
} from "@onsetway/ui";

import {
  EIN_DOC,
  type EinSourceType,
} from "./ein-documents";

import {
  useSaleQr,
  useSubmitFor,
} from "./ein.api";

import {
  canSubmitFor,
  effectiveEinvoice,
  printableQr,
  saleStatusKey,
  saleStatusTone,
  sourceRef,
  type SaleEinvoice,
} from "./sale-einvoice";

/*
 * ==========================================
 * E-INVOICE CARD — on a sale's own page (EIN §4.5, §6–§7)
 * ==========================================
 *
 * The status, the QR (a placeholder until the
 * authority answers) and, for a sale the queue
 * missed, "submit for e-invoicing". The sale's
 * id is used inside the request only.
 */
export function SaleEinvoiceCard({
  sourceType,
  sourceId,
  field,
  fallbackStatus,
}: {
  sourceType: EinSourceType;
  sourceId: string;
  field: SaleEinvoice | null;
  fallbackStatus?: string | null;
}) {
  const { t } = useTranslation("restaurant/tax");
  const showError = useErrorToast();
  const canSubmit = useCan(EIN_DOC.submit);
  const canView = useCan(EIN_DOC.view);
  const live = useSaleQr(sourceType, sourceId);
  const submit = useSubmitFor();
  const einvoice = effectiveEinvoice(field, live.data);
  const qr = printableQr(einvoice);
  const status = einvoice?.status ?? fallbackStatus ?? null;
  const documentId = live.data?.document_id ?? null;

  // nothing known about this sale (no field, no access to the QR)
  if (live.isError && !field && !fallbackStatus) return null;

  if (live.isPending && !field) {
    return (
      <SectionCard title={t("saleEin.title")}>
        <Skeleton className="h-24 w-full" />
      </SectionCard>
    );
  }

  return (
    <SectionCard title={t("saleEin.title")} icon={<FileCheck2 aria-hidden="true" className="size-4" />}>
      {!einvoice?.enabled ? (
        <p className="type-body-sm text-fg-secondary">{t("saleEin.off")}</p>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          {qr && <QrCode value={qr.payload} label={t("saleEin.qr")} className="size-36 shrink-0 rounded-control border border-border" />}
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={saleStatusTone(status)}>{t(`saleEin.statuses.${saleStatusKey(status)}`)}</StatusBadge>
              {qr && <StatusBadge status={qr.placeholder ? "warning" : "success"}>{t(qr.placeholder ? "einDocs.qr.placeholder" : "einDocs.qr.final")}</StatusBadge>}
            </div>
            {qr?.placeholder && <p className="type-body-sm text-fg-secondary">{t("saleEin.placeholderHint")}</p>}
            {!qr && <p className="type-body-sm text-fg-secondary">{t(status === "accepted" ? "einDocs.qr.noneAccepted" : "einDocs.qr.none")}</p>}
            {(status === "rejected" || status === "failed") && <p className="type-body-sm text-danger">{t("saleEin.attention")}</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              {canSubmitFor(live.data, canSubmit) && (
                <Button
                  size="sm"
                  isLoading={submit.isPending}
                  onClick={() => {
                    void submit
                      .mutateAsync(sourceRef(sourceType, sourceId))
                      .then(() => toast.success(t("saleEin.submitted")))
                      .catch(showError);
                  }}
                >
                  <Send aria-hidden="true" className="size-4" />
                  {t("saleEin.submit")}
                </Button>
              )}
              {documentId && canView && (
                <Link to={`/tax/einvoicing/documents/${documentId}`} className="inline-flex items-center type-body-sm font-medium text-brand-primary underline-offset-4 hover:underline">
                  {t("saleEin.open")}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
