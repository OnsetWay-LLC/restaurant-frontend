import {
  ArrowLeftRight,
  FileStack,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  ErrorState,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  useCreateFromTemplate,
  useTemplates,
} from "../transfers.queries";

import type {
  Transfer,
} from "../transfers.types";

/*
 * ==========================================
 * NEW TRANSFER FROM A TEMPLATE
 * ==========================================
 *
 * GET  /transfers/templates (trf.transfer_template.view)
 * POST /transfers/requests/from-template/:id
 *      (trf.transfer_request.create) → a new
 *      DRAFT with the template's warehouses and
 *      lines, opened for editing.
 */
export function TemplatePickerSheet({
  onOpenChange,
  onCreated,
}: {
  onOpenChange: (open: boolean) => void;
  onCreated: (transfer: Transfer) => void;
}) {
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

  const lookups =
    useInventoryLookups({
      withItems: false,
      withUnits: false,
    });

  const query =
    useTemplates();

  const create =
    useCreateFromTemplate();

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={t("transfers.templates.pickTitle")}
        description={t(
          "transfers.templates.pickDescription",
        )}
        closeLabel={tCommon(
          "overlay.close",
        )}
      >
        <SheetBody className="space-y-3">
          {query.isPending ? (
            <>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </>
          ) : query.isError ? (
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
          ) : query.data.length === 0 ? (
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
          ) : (
            <ul className="space-y-2">
              {query.data.map(
                (template) => (
                  <li
                    key={template.id}
                    className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface px-4 py-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="truncate font-semibold text-fg">
                        {template.name}
                      </p>
                      <p className="flex flex-wrap items-center gap-1.5 type-caption text-fg-secondary">
                        {lookups.warehouseName(
                          template.sourceWarehouseId,
                        )}
                        <ArrowLeftRight
                          aria-hidden="true"
                          className="size-3.5"
                        />
                        {lookups.warehouseName(
                          template.destinationWarehouseId,
                        )}
                        <span className="text-fg-muted">
                          {" · "}
                          {t("transfers.linesCount", {
                            count:
                              template.lines.length,
                          })}
                        </span>
                      </p>
                    </div>
                    <Button
                      size="sm"
                      isLoading={
                        create.isPending &&
                        create.variables ===
                          template.id
                      }
                      disabled={
                        create.isPending
                      }
                      onClick={async () => {
                        try {
                          const transfer =
                            await create.mutateAsync(
                              template.id,
                            );

                          toast.success(
                            t("transfers.templates.used", {
                              number:
                                transfer.number,
                            }),
                          );
                          onOpenChange(false);
                          onCreated(transfer);
                        } catch (error) {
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
                        }
                      }}
                    >
                      {t("transfers.templates.use")}
                    </Button>
                  </li>
                ),
              )}
            </ul>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
