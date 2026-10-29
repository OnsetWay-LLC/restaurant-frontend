import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Check,
  Eye,
  FileText,
  Upload,
  X,
} from "lucide-react";

import {
  useAccessProfile,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  DescriptionItem,
  DescriptionList,
  ErrorState,
  FileDropzone,
  FormField,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Skeleton,
  Textarea,
  formatFileSize,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatMoney,
  currencyDecimals,
} from "../../../lib/money";

import {
  useCanForBranch,
} from "../../../lib/use-head-office-can";

import {
  TAX,
} from "../tax-permissions";

import {
  exemptionActions,
  exemptionFileError,
} from "../tax-logic";

import {
  useDecideExemption,
  useExemption,
  useExemptionFile,
  useUploadExemptionFile,
} from "../tax.queries";

import type {
  Exemption,
} from "../tax.types";

import {
  ExemptionStatusBadge,
} from "./tax-ui";

/*
 * ==========================================
 * ONE EXEMPTION (§13)
 * ==========================================
 *
 * Who it's for, the certificate (shown from
 * a local blob: the file needs the token),
 * how it was approved, and what I may do:
 *
 *   pending  → approve / reject (a reason) —
 *              never my own request
 *   pending / approved → cancel, attach or
 *              replace the certificate photo
 */
function Certificate({
  exemption,
}: {
  exemption: Exemption;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const [
    shown,
    setShown,
  ] =
    useState(false);

  const file =
    useExemptionFile(exemption.id, shown);

  const url =
    useMemo(() => (file.data ? URL.createObjectURL(file.data) : null), [file.data]);

  useEffect(
    () => () => {
      if (url) {
        URL.revokeObjectURL(url);
      }
    },
    [url],
  );

  if (!exemption.hasAttachment) {
    return <p className="type-caption text-fg-muted">{exemption.requiresAttachment ? t("exemptions.detail.fileMissing") : t("exemptions.detail.noFile")}</p>;
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 type-body-sm">
        <FileText
          aria-hidden="true"
          className="size-4 text-brand-primary"
        />
        <bdi className="font-medium text-fg">{exemption.fileName ?? t("exemptions.detail.certificate")}</bdi>
        {exemption.fileSize ? <span className="type-caption text-fg-muted">{formatFileSize(exemption.fileSize, i18n.resolvedLanguage)}</span> : null}
        {!shown && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShown(true)}
          >
            <Eye
              aria-hidden="true"
              className="size-4"
            />
            {t("exemptions.detail.viewFile")}
          </Button>
        )}
      </div>
      {shown &&
        (file.isPending ? (
          <Skeleton className="h-64 w-full" />
        ) : file.isError || !url ? (
          <ErrorState
            title={t("exemptions.detail.fileError")}
            onRetry={() => {
              void file.refetch();
            }}
            retryLabel={t("form.retry")}
          />
        ) : file.data?.type === "application/pdf" ? (
          <iframe
            src={url}
            title={exemption.fileName ?? t("exemptions.detail.certificate")}
            className="h-[50vh] w-full rounded-input border border-border bg-surface"
          />
        ) : (
          <img
            src={url}
            alt={exemption.fileName ?? t("exemptions.detail.certificate")}
            className="mx-auto max-h-[50vh] rounded-input border border-border object-contain"
          />
        ))}
    </div>
  );
}

export function ExemptionSheet({
  exemptionId,
  onOpenChange,
}: {
  exemptionId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const {
    profile,
  } =
    useAccessProfile();

  const query =
    useExemption(exemptionId);

  const exemption =
    query.data ?? null;

  const canRequest =
    useCanForBranch(TAX.exemptionRequest, exemption?.branchId);

  const canApprove =
    useCanForBranch(TAX.exemptionApprove, exemption?.branchId);

  const decide =
    useDecideExemption();

  const upload =
    useUploadExemptionFile();

  const errorToast =
    useErrorToast();

  const [
    acting,
    setActing,
  ] =
    useState<"approve" | "reject" | "cancel" | null>(null);

  const [
    reason,
    setReason,
  ] =
    useState("");

  const [
    file,
    setFile,
  ] =
    useState<File | null>(null);

  const [
    fileError,
    setFileError,
  ] =
    useState<string | null>(null);

  const actions =
    exemption ? exemptionActions(exemption, { request: canRequest, approve: canApprove }, profile?.user.id ?? null) : null;

  const money =
    (value: string) => `${formatMoney(value, locale, currencyDecimals(exemption?.currencyCode))} ${exemption?.currencyCode ?? ""}`.trim();

  const when =
    (value: string | null) => (value ? formatDateTime(value, locale) : null);

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={exemption ? exemption.entityName : t("exemptions.detail.title")}
        description={exemption ? `${exemption.reasonName ?? exemption.reasonCode} · ${exemption.branchName ?? ""}` : undefined}
        closeLabel={t("form.close")}
      >
        <SheetBody className="space-y-5">
          {query.isPending ? (
            <Skeleton className="h-72 w-full" />
          ) : query.isError || !exemption ? (
            <ErrorState
              title={t("exemptions.detail.error")}
              onRetry={() => {
                void query.refetch();
              }}
              retryLabel={t("form.retry")}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface-muted/60 p-3">
                <ExemptionStatusBadge status={exemption.status} />
                <span className="text-end">
                  <span className="block type-caption text-fg-muted">{t("exemptions.fields.taxAmount")}</span>
                  <bdi
                    dir="ltr"
                    className="type-section-title font-bold text-fg"
                  >
                    {money(exemption.taxAmount)}
                  </bdi>
                </span>
              </div>

              {exemption.status === "rejected" && exemption.rejectionReason && (
                <p className="rounded-card border border-danger/30 bg-danger/5 p-3 type-body-sm text-fg">
                  <span className="font-semibold text-danger">{t("exemptions.detail.rejectedBecause")}</span> {exemption.rejectionReason}
                </p>
              )}

              <DescriptionList columns={2}>
                <DescriptionItem
                  label={t("exemptions.fields.reason")}
                  value={exemption.reasonName ?? exemption.reasonCode}
                />
                <DescriptionItem
                  label={t("exemptions.fields.certificate")}
                  value={exemption.certificateNo}
                  dir="ltr"
                  emptyLabel="—"
                />
                <DescriptionItem
                  label={t("exemptions.fields.branch")}
                  value={exemption.branchName}
                  emptyLabel="—"
                />
                <DescriptionItem
                  label={t("exemptions.fields.requested")}
                  value={exemption.requestedByName ? t("exemptions.detail.byAt", { name: exemption.requestedByName, at: when(exemption.requestedAt) }) : when(exemption.requestedAt)}
                />
                {exemption.approvalMode && (
                  <DescriptionItem
                    label={t("exemptions.fields.approval")}
                    value={
                      exemption.approvalMode === "manual" && exemption.decidedByName
                        ? t("exemptions.detail.byAt", { name: exemption.decidedByName, at: when(exemption.decidedAt) })
                        : t(`exemptions.approvalMode.${exemption.approvalMode}`)
                    }
                  />
                )}
                {exemption.status === "rejected" && exemption.decidedByName && (
                  <DescriptionItem
                    label={t("exemptions.fields.rejectedBy")}
                    value={t("exemptions.detail.byAt", { name: exemption.decidedByName, at: when(exemption.decidedAt) })}
                  />
                )}
                {exemption.usedAt && (
                  <DescriptionItem
                    label={t("exemptions.fields.used")}
                    value={[when(exemption.usedAt), exemption.usedDocument].filter(Boolean).join(" · ")}
                  />
                )}
                {exemption.cancelledAt && (
                  <DescriptionItem
                    label={t("exemptions.fields.cancelled")}
                    value={when(exemption.cancelledAt)}
                  />
                )}
                {exemption.notes && (
                  <DescriptionItem
                    label={t("exemptions.fields.notes")}
                    value={exemption.notes}
                  />
                )}
              </DescriptionList>

              <section className="space-y-2">
                <h3 className="type-label font-semibold text-fg">{t("exemptions.detail.certificate")}</h3>
                <Certificate exemption={exemption} />
                {actions?.upload && (
                  <div className="space-y-2">
                    <FileDropzone
                      id="exemption-upload"
                      file={file}
                      onFileChange={(next) => {
                        const problem = exemptionFileError(next);

                        setFileError(problem ? t(`exemptions.form.file.${problem}`) : null);
                        setFile(problem ? null : next);
                      }}
                      accept="application/pdf,image/jpeg,image/png"
                      title={
                        exemption.hasAttachment
                          ? t("exemptions.detail.replaceFile")
                          : exemption.requiresAttachment
                            ? t("exemptions.form.fileTitleRequired")
                            : t("exemptions.form.fileTitle")
                      }
                      hint={t("exemptions.form.fileHint")}
                      removeLabel={t("exemptions.form.fileRemove")}
                      error={fileError}
                      locale={locale}
                    />
                    {file && (
                      <Button
                        size="sm"
                        disabled={upload.isPending}
                        onClick={() => {
                          upload
                            .mutateAsync({ id: exemption.id, file })
                            .then(() => {
                              setFile(null);
                              toast.success(t("exemptions.detail.uploaded"));
                            })
                            .catch(errorToast);
                        }}
                      >
                        <Upload
                          aria-hidden="true"
                          className="size-4"
                        />
                        {upload.isPending ? t("form.saving") : t("exemptions.detail.upload")}
                      </Button>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </SheetBody>

        {exemption && actions && (actions.approve || actions.reject || actions.cancel) && (
          <SheetFooter>
            {actions.cancel && (
              <Button
                variant="ghost"
                className="me-auto"
                onClick={() => setActing("cancel")}
              >
                {t("exemptions.actions.cancel")}
              </Button>
            )}
            {actions.reject && (
              <Button
                variant="outline"
                onClick={() => {
                  setReason("");
                  setActing("reject");
                }}
              >
                <X
                  aria-hidden="true"
                  className="size-4"
                />
                {t("exemptions.actions.reject")}
              </Button>
            )}
            {actions.approve && (
              <Button onClick={() => setActing("approve")}>
                <Check
                  aria-hidden="true"
                  className="size-4"
                />
                {t("exemptions.actions.approve")}
              </Button>
            )}
          </SheetFooter>
        )}
      </SheetContent>

      {exemption && acting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setActing(null);
            }
          }}
          title={t(`exemptions.actions.${acting}Title`, { entity: exemption.entityName })}
          description={t(`exemptions.actions.${acting}Description`, { amount: money(exemption.taxAmount) })}
          cancelLabel={t("form.back")}
          confirmLabel={t(`exemptions.actions.${acting}`)}
          confirmLoadingLabel={t("form.saving")}
          confirmVariant={acting === "approve" ? "primary" : "destructive"}
          confirmDisabled={acting === "reject" && !reason.trim()}
          onConfirm={async () => {
            await decide.mutateAsync({ id: exemption.id, decision: acting, reason: acting === "reject" ? reason.trim() : undefined });
            toast.success(t(`exemptions.actions.${acting}Done`, { entity: exemption.entityName }));
          }}
          onConfirmError={errorToast}
        >
          {acting === "reject" && (
            <FormField
              id="exemption-reject-reason"
              label={t("exemptions.actions.rejectReason")}
              required
            >
              <Textarea
                id="exemption-reject-reason"
                rows={2}
                maxLength={500}
                value={reason}
                autoFocus
                onChange={(event) => setReason(event.target.value)}
              />
            </FormField>
          )}
        </ConfirmDialog>
      )}
    </Sheet>
  );
}
