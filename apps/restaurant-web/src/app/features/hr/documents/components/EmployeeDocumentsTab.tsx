import {
  useState,
} from "react";

import {
  Archive,
  CalendarClock,
  CalendarPlus,
  Eye,
  FileText,
  FileUp,
  Hash,
  Paperclip,
  Pencil,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  formatFileSize,
  RowActionsMenu,
  Skeleton,
  Switch,
  toast,
  type RowActionItem,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../../lib/calendar-day";

import {
  HR,
} from "../../hr-permissions";

import {
  useHrErrorToast,
} from "../../use-hr-error-toast";

import type {
  Employee,
} from "../../employees/employees.types";

import {
  sortDocuments,
} from "../document-logic";

import {
  useArchiveDocument,
  useEmployeeDocuments,
} from "../documents.queries";

import type {
  EmployeeDocument,
} from "../documents.types";

import {
  DocumentFileSheet,
} from "./DocumentFileSheet";

import {
  DocumentFormSheet,
} from "./DocumentFormSheet";

import {
  ExpiryBadge,
} from "./ExpiryBadge";

/*
 * ==========================================
 * EMPLOYEE DOCUMENTS (profile, ?tab=documents)
 * ==========================================
 *
 * GET /hr/employees/:id/documents
 * (hr.employee_document.view, v1.0 §5) —
 * nearest expiry first, with its badge.
 *
 * - Add document (…create): details + file
 * - per card (…update): Edit · Attach /
 *   Replace file · Archive (instead of delete)
 * - View file: the preview sheet
 * - "Show archived": archived ones are faded
 *   and can't be changed (DOCUMENT_ARCHIVED)
 */
export function EmployeeDocumentsTab({
  employee,
}: {
  employee: Employee;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const showError =
    useHrErrorToast();

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canCreate =
    useCan(HR.documentCreate);

  const canUpdate =
    useCan(HR.documentUpdate);

  const [
    showArchived,
    setShowArchived,
  ] =
    useState(false);

  const query =
    useEmployeeDocuments(
      employee.id,
      showArchived,
    );

  const archive =
    useArchiveDocument();

  const [
    editing,
    setEditing,
  ] =
    useState<{ document: EmployeeDocument | null; mode: "details" | "file" } | null>(null);

  const [
    viewing,
    setViewing,
  ] =
    useState<EmployeeDocument | null>(null);

  const [
    archiving,
    setArchiving,
  ] =
    useState<EmployeeDocument | null>(null);

  const documents =
    sortDocuments(
      query.data ?? [],
    );

  const actions = (document: EmployeeDocument): RowActionItem[] => {
    if (!canUpdate || document.archived) {
      return [];
    }

    return [
      {
        id: "edit",
        label: t("documents.actions.edit"),
        icon: <Pencil />,
        onSelect: () =>
          setEditing({
            document,
            mode: "details",
          }),
      },
      {
        id: "file",
        label: t(
          document.file
            ? "documents.actions.replaceFile"
            : "documents.actions.attachFile",
        ),
        icon: <FileUp />,
        onSelect: () =>
          setEditing({
            document,
            mode: "file",
          }),
      },
      {
        id: "archive",
        label: t("documents.actions.archive"),
        icon: <Archive />,
        separatorBefore: true,
        destructive: true,
        onSelect: () =>
          setArchiving(document),
      },
    ];
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 type-body-sm text-fg-secondary">
          <Switch
            checked={showArchived}
            onCheckedChange={setShowArchived}
            aria-label={t("documents.showArchived")}
          />
          {t("documents.showArchived")}
        </label>

        {canCreate &&
          employee.status !== "terminated" && (
            <Button
              onClick={() =>
                setEditing({
                  document: null,
                  mode: "details",
                })
              }
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("documents.add")}
            </Button>
          )}
      </div>

      {query.isPending ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : query.isError ? (
        <ErrorState
          title={t("documents.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("documents.retry")}
        />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={
            <FileText
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("documents.empty.title")}
          description={t(
            "documents.empty.description",
          )}
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {documents.map(
            (document) => {
              const items =
                actions(document);

              return (
                <li
                  key={document.id}
                  className={`flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-xs dark:shadow-none ${
                    document.archived
                      ? "opacity-60"
                      : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-flex size-10 shrink-0 items-center justify-center rounded-input bg-surface-muted text-fg-secondary"
                      >
                        <FileText className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-fg">
                          {t(
                            `documents.types.${document.type}`,
                          )}
                        </p>
                        {document.number && (
                          <p
                            dir="ltr"
                            className="flex items-center gap-1 type-caption text-fg-secondary rtl:justify-end"
                          >
                            <Hash
                              aria-hidden="true"
                              className="size-3"
                            />
                            <span className="font-mono">
                              {document.number}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {document.archived ? (
                        <Badge variant="neutral">
                          {t("documents.archived")}
                        </Badge>
                      ) : (
                        <ExpiryBadge
                          status={
                            document.expiryStatus
                          }
                          days={
                            document.daysToExpiry
                          }
                        />
                      )}
                      {items.length > 0 && (
                        <RowActionsMenu
                          dir={i18n.dir()}
                          label={t(
                            "documents.actions.for",
                            {
                              type: t(
                                `documents.types.${document.type}`,
                              ),
                            },
                          )}
                          items={items}
                        />
                      )}
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-2 type-body-sm">
                    <div>
                      <dt className="flex items-center gap-1 type-caption text-fg-muted">
                        <CalendarPlus
                          aria-hidden="true"
                          className="size-3.5"
                        />
                        {t("documents.fields.issueDate")}
                      </dt>
                      <dd className="text-fg">
                        {formatDay(
                          document.issueDate,
                          locale,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1 type-caption text-fg-muted">
                        <CalendarClock
                          aria-hidden="true"
                          className="size-3.5"
                        />
                        {t("documents.fields.expiryDate")}
                      </dt>
                      <dd className="text-fg">
                        {document.expiryDate
                          ? formatDay(
                              document.expiryDate,
                              locale,
                            )
                          : t("documents.noExpiry")}
                      </dd>
                    </div>
                  </dl>

                  {document.notes && (
                    <p className="type-body-sm text-fg-secondary">
                      {document.notes}
                    </p>
                  )}

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    {document.file ? (
                      <>
                        <span className="flex min-w-0 items-center gap-1.5 type-caption text-fg-secondary">
                          <Paperclip
                            aria-hidden="true"
                            className="size-3.5 shrink-0"
                          />
                          <span
                            dir="auto"
                            className="truncate"
                          >
                            {document.file.name}
                          </span>
                          {document.file.size !== null && (
                            <span className="shrink-0 tabular-nums text-fg-muted">
                              ·{" "}
                              {formatFileSize(
                                document.file.size,
                                locale,
                              )}
                            </span>
                          )}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setViewing(document)
                          }
                        >
                          <Eye
                            aria-hidden="true"
                            className="size-4"
                          />
                          {t("documents.view")}
                        </Button>
                      </>
                    ) : (
                      <span className="type-caption text-fg-muted">
                        {t("documents.noFile")}
                      </span>
                    )}
                  </div>
                </li>
              );
            },
          )}
        </ul>
      )}

      {editing && (
        <DocumentFormSheet
          employeeId={employee.id}
          document={editing.document}
          mode={editing.mode}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}

      {viewing && (
        <DocumentFileSheet
          document={viewing}
          onOpenChange={(open) => {
            if (!open) {
              setViewing(null);
            }
          }}
        />
      )}

      {archiving && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setArchiving(null);
            }
          }}
          title={t("documents.archive.title", {
            type: t(
              `documents.types.${archiving.type}`,
            ),
          })}
          description={t(
            "documents.archive.description",
          )}
          cancelLabel={t("documents.archive.cancel")}
          confirmLabel={t("documents.archive.confirm")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await archive.mutateAsync(
              archiving.id,
            );
            toast.success(
              t("documents.archive.success"),
            );
            setArchiving(null);
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}
