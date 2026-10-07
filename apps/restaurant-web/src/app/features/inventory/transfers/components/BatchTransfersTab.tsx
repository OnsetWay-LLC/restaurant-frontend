import {
  ArrowLeftRight,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  ErrorState,
  Skeleton,
} from "@onsetway/ui";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  useBatchTrace,
} from "../transfers.queries";

import {
  TransferRoute,
} from "./transfer-badges";

/*
 * ==========================================
 * WHERE A BATCH WENT (batch page, ?tab=transfers)
 * ==========================================
 *
 * GET /transfers/batch-trace?batch_id=
 * (trf.batch_trace.view, v1.5 §4.9)
 *
 * Every transfer document that carried this
 * batch, oldest first: what kind (sent,
 * received, returned, written off,
 * reversed), its number, from → to, the
 * quantity and — for write-offs — why.
 */
export function BatchTransfersTab({
  batchId,
  baseUomId,
}: {
  batchId: string;
  baseUomId: string;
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

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const query =
    useBatchTrace(
      batchId,
    );

  if (query.isPending) {
    return <Skeleton className="h-40 w-full" />;
  }

  if (query.isError) {
    return (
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
    );
  }

  if (query.data.length === 0) {
    return (
      <EmptyState
        icon={
          <ArrowLeftRight
            aria-hidden="true"
            className="size-6"
          />
        }
        title={t("transfers.trace.empty.title")}
        description={t(
          "transfers.trace.empty.description",
        )}
      />
    );
  }

  return (
    <ol className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
      {[...query.data]
        .sort((a, b) =>
          a.createdAt.localeCompare(
            b.createdAt,
          ),
        )
        .map(
          (row) => (
            <li
              key={row.key}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 space-y-1">
                <p className="type-body-sm font-semibold text-fg">
                  {t(`transfers.documents.types.${row.voucherType}`)}{" "}
                  <span
                    dir="ltr"
                    className="font-mono font-normal text-fg-secondary"
                  >
                    {row.voucherNumber}
                  </span>
                </p>
                <p className="flex flex-wrap items-center gap-2 type-caption text-fg-secondary">
                  <Link
                    to={`/inventory/transfers/${row.transferId}`}
                    dir="ltr"
                    className="font-mono hover:text-brand-primary"
                  >
                    {row.transferNumber}
                  </Link>
                  <TransferRoute
                    from={lookups.warehouseName(
                      row.sourceWarehouseId,
                    )}
                    to={lookups.warehouseName(
                      row.destinationWarehouseId,
                    )}
                  />
                </p>
                {row.varianceType && (
                  <p className="type-caption text-danger">
                    {t(`transfers.varianceTypes.${row.varianceType}`)}
                  </p>
                )}
              </div>
              <div className="text-end">
                <p className="font-bold tabular-nums text-fg">
                  {lookups.qtyWithUnit(
                    row.qty,
                    baseUomId,
                  )}
                </p>
                <p className="type-caption text-fg-muted">
                  {formatDateTime(
                    row.createdAt,
                    lookups.locale,
                  )}
                </p>
              </div>
            </li>
          ),
        )}
    </ol>
  );
}
