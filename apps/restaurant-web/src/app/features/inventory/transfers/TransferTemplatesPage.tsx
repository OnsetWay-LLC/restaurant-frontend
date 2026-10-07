import {
  useState,
} from "react";

import {
  ArrowRight,
  FileStack,
  Plus,
  Trash2,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../lib/server-errors";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  TRF,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  TemplateFormSheet,
} from "./components/TemplateFormSheet";

import {
  TransferRoute,
} from "./components/transfer-badges";

import {
  useCreateFromTemplate,
  useDeleteTemplate,
  useTemplates,
} from "./transfers.queries";

import type {
  TransferTemplate,
} from "./transfers.types";

/*
 * ==========================================
 * TRANSFER TEMPLATES — /inventory/transfers/templates
 * ==========================================
 *
 * GET    /transfers/templates             trf.transfer_template.view
 * POST   /transfers/templates             trf.transfer_template.create
 * POST   /transfers/requests/from-template/:id  trf.transfer_request.create
 * DELETE /transfers/templates/:id         trf.transfer_template.delete_soft
 *                                          (head office)
 *
 * Each template: name, from → to, its lines
 * (item × quantity). "Use" makes a draft and
 * opens it; "Delete" hides it (soft).
 */
export function TransferTemplatesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const navigate =
    useNavigate();

  const lookups =
    useInventoryLookups();

  const canCreate =
    useCan(TRF.templateCreate);

  const canUse =
    useCan(TRF.create);

  const canDelete =
    useHeadOfficeCan(
      TRF.templateDelete,
    );

  const query =
    useTemplates();

  const use =
    useCreateFromTemplate();

  const remove =
    useDeleteTemplate();

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const [
    deleting,
    setDeleting,
  ] =
    useState<TransferTemplate | null>(null);

  const showError =
    (error: unknown) => {
      const mapped =
        mapServerError(
          error,
        );

      toast.error(
        tErrors(
          mapped.alert?.messageKey ??
            "server.GENERIC",
          mapped.alert?.values,
        ),
      );
    };

  return (
    <div className="space-y-5">
      <Link
        to="/inventory/transfers"
        className="inline-flex items-center gap-1.5 type-body-sm text-fg-secondary hover:text-brand-primary"
      >
        <ArrowRight
          aria-hidden="true"
          className="size-4 ltr:rotate-180"
        />
        {t("transfers.detail.back")}
      </Link>

      <PageHeader
        title={t("transfers.templates.title")}
        description={t(
          "transfers.templates.description",
        )}
        actions={
          canCreate ? (
            <Button
              onClick={() =>
                setCreating(true)
              }
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("transfers.templates.new")}
            </Button>
          ) : undefined
        }
      />

      {query.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : query.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon(
              "composite.errorTitle",
            )}
            retryLabel={tCommon(
              "composite.retry",
            )}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : query.data.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={
              <FileStack
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("transfers.templates.empty.title")}
            description={t(
              "transfers.templates.empty.description",
            )}
          />
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {query.data.map(
            (template) => (
              <li
                key={template.id}
                className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-xs dark:shadow-none"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-semibold text-fg">
                      {template.name}
                    </p>
                    <TransferRoute
                      from={lookups.warehouseName(
                        template.sourceWarehouseId,
                      )}
                      to={lookups.warehouseName(
                        template.destinationWarehouseId,
                      )}
                      className="type-caption text-fg-secondary"
                    />
                  </div>
                  {canDelete && (
                    <IconButton
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 />}
                      aria-label={t(
                        "transfers.templates.delete",
                        {
                          name: template.name,
                        },
                      )}
                      onClick={() =>
                        setDeleting(template)
                      }
                    />
                  )}
                </div>
                <ul className="flex flex-wrap gap-1.5">
                  {template.lines.map(
                    (line, index) => (
                      <li
                        key={`${line.itemId}-${index}`}
                        className="rounded-full bg-surface-muted px-2.5 py-0.5 type-caption text-fg"
                      >
                        {lookups.itemName(
                          line.itemId,
                        )}{" "}
                        <span className="text-fg-secondary">
                          × {lookups.qtyWithUnit(
                            line.qty,
                            line.uomId,
                          )}
                        </span>
                      </li>
                    ),
                  )}
                </ul>
                {template.notes && (
                  <p className="type-caption italic text-fg-muted">
                    {template.notes}
                  </p>
                )}
                {canUse && (
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={
                      use.isPending &&
                      use.variables ===
                        template.id
                    }
                    disabled={
                      use.isPending
                    }
                    onClick={async () => {
                      try {
                        const transfer =
                          await use.mutateAsync(
                            template.id,
                          );

                        toast.success(
                          t("transfers.templates.used", {
                            number:
                              transfer.number,
                          }),
                        );
                        navigate(
                          `/inventory/transfers/${transfer.id}/edit`,
                        );
                      } catch (error) {
                        showError(error);
                      }
                    }}
                  >
                    {t("transfers.templates.use")}
                  </Button>
                )}
              </li>
            ),
          )}
        </ul>
      )}

      {creating && (
        <TemplateFormSheet
          onOpenChange={setCreating}
        />
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setDeleting(null);
            }
          }}
          title={t("transfers.templates.deleteTitle", {
            name: deleting.name,
          })}
          description={t(
            "transfers.templates.deleteDescription",
          )}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(
            "transfers.templates.deleteConfirm",
          )}
          confirmLoadingLabel={t(
            "common.saving",
          )}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(
              deleting.id,
            );

            toast.success(
              t("transfers.templates.deleted", {
                name: deleting.name,
              }),
            );
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}
