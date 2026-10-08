import {
  useEffect,
  useMemo,
} from "react";

import {
  Download,
  FileText,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  ErrorState,
  formatFileSize,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Skeleton,
} from "@onsetway/ui";

import {
  isPreviewable,
} from "../document-logic";

import {
  useDocumentFile,
} from "../documents.queries";

import type {
  EmployeeDocument,
} from "../documents.types";

/*
 * ==========================================
 * DOCUMENT FILE PREVIEW
 * ==========================================
 *
 * GET /hr/documents/:id/file — the file comes
 * through the client with the token (no public
 * link), shown from a local blob: a PDF in a
 * frame, a photo as an image. "Download"
 * saves the same blob.
 */
export function DocumentFileSheet({
  document,
  onOpenChange,
}: {
  document: EmployeeDocument;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const query =
    useDocumentFile(document.id);

  const url =
    useMemo(
      () =>
        query.data
          ? URL.createObjectURL(query.data)
          : null,
      [query.data],
    );

  useEffect(
    () => () => {
      if (url) {
        URL.revokeObjectURL(url);
      }
    },
    [url],
  );

  const kind =
    isPreviewable(
      document.file?.mime ??
        query.data?.type ??
        null,
    );

  const name =
    document.file?.name ??
    t(`documents.types.${document.type}`);

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="lg"
        title={name}
        description={
          document.file?.size
            ? formatFileSize(
                document.file.size,
                i18n.resolvedLanguage,
              )
            : undefined
        }
        closeLabel={t("documents.preview.close")}
      >
        <SheetBody>
          {query.isPending ? (
            <Skeleton className="h-[60vh] w-full" />
          ) : query.isError || !url ? (
            <ErrorState
              title={t("documents.preview.error")}
              onRetry={() => {
                void query.refetch();
              }}
              retryLabel={t("documents.preview.retry")}
            />
          ) : kind === "pdf" ? (
            <iframe
              src={url}
              title={name}
              className="h-[70vh] w-full rounded-input border border-border bg-surface"
            />
          ) : kind === "image" ? (
            <img
              src={url}
              alt={name}
              className="mx-auto max-h-[70vh] rounded-input border border-border object-contain"
            />
          ) : (
            <EmptyState
              icon={
                <FileText
                  aria-hidden="true"
                  className="size-6"
                />
              }
              title={t("documents.preview.noPreview")}
            />
          )}
        </SheetBody>

        <SheetFooter>
          <Button
            variant="outline"
            disabled={!url}
            onClick={() => {
              if (!url) {
                return;
              }

              const link =
                window.document.createElement("a");

              link.href = url;
              link.download = name;
              link.click();
            }}
          >
            <Download
              aria-hidden="true"
              className="size-4"
            />
            {t("documents.preview.download")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
