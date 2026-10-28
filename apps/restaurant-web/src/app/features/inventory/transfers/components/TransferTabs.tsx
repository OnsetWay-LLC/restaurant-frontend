import {
  BookOpen,
  CircleCheck,
  CircleDot,
  FileText,
  Scale,
  Truck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  DataTable,
  EmptyState,
  ErrorState,
  InfoBanner,
  Skeleton,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../../../lib/money";

import {
  ACC,
} from "../../../accounting/accounting-permissions";

import {
  INV,
} from "../../inventory-permissions";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  pathIndex,
  TRANSFER_PATH,
} from "../transfer-logic";

import {
  useDocumentChain,
  useReconciliation,
} from "../transfers.queries";

import type {
  Transfer,
  TransferLine,
} from "../transfers.types";

import {
  useHeadOfficeCan,
} from "../../../../lib/use-head-office-can";

/*
 * ==========================================
 * TRANSFER PAGE TABS (§4.12)
 * ==========================================
 */

/*
 * draft → waiting → approved → on the road →
 * received → closed, with the current step.
 */
export function TransferSteps({
  transfer,
}: {
  transfer: Transfer;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const current =
    pathIndex(
      transfer.status,
    );

  if (current < 0) {
    return null;
  }

  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-3">
      {TRANSFER_PATH.map(
        (step, index) => {
          const done =
            index < current;

          const active =
            index === current;

          return (
            <li
              key={step}
              className="flex items-center gap-2"
            >
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 type-caption font-semibold ${
                  active
                    ? "bg-action-primary text-action-primary-fg"
                    : done
                      ? "bg-success/10 text-success"
                      : "bg-surface-muted text-fg-muted"
                }`}
              >
                {done ? (
                  <CircleCheck
                    aria-hidden="true"
                    className="size-3.5"
                  />
                ) : (
                  <CircleDot
                    aria-hidden="true"
                    className="size-3.5"
                  />
                )}
                {t(`transfers.status.${step}`)}
              </span>
              {index < TRANSFER_PATH.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`h-px w-4 ${done ? "bg-success" : "bg-border"}`}
                />
              )}
            </li>
          );
        },
      )}
    </ol>
  );
}

/*
 * Requested · reserved · sent · received ·
 * rejected · returned · written off · still
 * on the road (only the ones with something).
 */
function QtyStrip({
  line,
}: {
  line: TransferLine;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const parts: {
    key: string;
    value: string;
    tone: string;
  }[] = [
    { key: "reserved", value: line.reservedQty, tone: "text-info" },
    { key: "issued", value: line.issuedQty, tone: "text-fg" },
    { key: "received", value: line.receivedQty, tone: "text-success" },
    { key: "rejected", value: line.rejectedQty, tone: "text-danger" },
    { key: "returned", value: line.returnedQty, tone: "text-fg-secondary" },
    { key: "writtenOff", value: line.writtenOffQty, tone: "text-danger" },
    /*
     * Rejected on receipt and still waiting
     * to be returned or written off — said
     * apart from what is really on the road.
     */
    { key: "pendingRejected", value: line.rejectedPendingQty, tone: "text-danger" },
    {
      key: "inTransit",
      value: String(Math.max(Number(line.inTransitQty) - Number(line.rejectedPendingQty || 0), 0)),
      tone: "text-warning",
    },
  ].filter(
    (part) =>
      Number(part.value) > 0,
  );

  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-1">
      {parts.map(
        (part) => (
          <div
            key={part.key}
            className="flex items-baseline gap-1.5"
          >
            <dt className="type-caption text-fg-muted">
              {t(`transfers.qty.${part.key}`)}
            </dt>
            <dd className={`type-body-sm font-semibold tabular-nums ${part.tone}`}>
              {lookups.qtyWithUnit(
                part.value,
                line.baseUomId,
              )}
            </dd>
          </div>
        ),
      )}
    </dl>
  );
}

export function TransferLinesTab({
  transfer,
}: {
  transfer: Transfer;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const shipment =
    transfer.shipment;

  const hasShipment =
    Object.values(shipment).some(Boolean);

  if (transfer.lines.length === 0) {
    return (
      <EmptyState
        icon={
          <FileText
            aria-hidden="true"
            className="size-6"
          />
        }
        title={t("transfers.detail.noLines")}
      />
    );
  }

  return (
    <div className="space-y-5">
      {hasShipment && (
        <section className="rounded-card border border-border bg-surface p-4 shadow-xs dark:shadow-none">
          <h3 className="mb-3 flex items-center gap-2 type-label text-fg">
            <Truck
              aria-hidden="true"
              className="size-4 text-brand-primary"
            />
            {t("transfers.shipment.title")}
          </h3>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ["carrier", shipment.carrierName],
                ["vehicle", shipment.vehicleNo],
                ["driver", shipment.driverName],
                ["phone", shipment.driverPhone],
                ["tracking", shipment.trackingRef],
                [
                  "arrival",
                  shipment.expectedArrivalAt
                    ? formatDateTime(
                        shipment.expectedArrivalAt,
                        lookups.locale,
                      )
                    : null,
                ],
              ] as const
            )
              .filter(
                ([, value]) =>
                  Boolean(value),
              )
              .map(
                ([key, value]) => (
                  <div key={key}>
                    <dt className="type-caption text-fg-muted">
                      {t(`transfers.shipment.${key}`)}
                    </dt>
                    <dd
                      dir={
                        key === "phone" ||
                        key === "vehicle" ||
                        key === "tracking"
                          ? "ltr"
                          : undefined
                      }
                      className="text-start type-body-sm text-fg"
                    >
                      {value}
                    </dd>
                  </div>
                ),
              )}
          </dl>
          {shipment.notes && (
            <p className="mt-3 type-caption italic text-fg-secondary">
              {shipment.notes}
            </p>
          )}
        </section>
      )}

      {transfer.notes && (
        <p className="rounded-card border border-border bg-surface-muted/50 px-4 py-3 type-body-sm text-fg">
          {transfer.notes}
        </p>
      )}

      <ol className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
        {transfer.lines.map(
          (line) => (
            <li
              key={line.id}
              className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-start sm:gap-4"
            >
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft type-caption font-bold tabular-nums text-brand-primary">
                {line.lineNo}
              </span>

              <div className="min-w-0 flex-1 space-y-1.5">
                <Link
                  to={`/inventory/items/${line.itemId}`}
                  className="block truncate font-semibold text-fg hover:text-brand-primary"
                >
                  {line.itemName}
                </Link>
                <p className="flex flex-wrap gap-x-3 gap-y-1 type-caption text-fg-secondary">
                  {line.batchNo && (
                    <span>
                      {t("vouchers.detail.batch")}{" "}
                      <span
                        dir="ltr"
                        className="font-mono"
                      >
                        {line.batchNo}
                      </span>
                    </span>
                  )}
                  {line.fromLocationCode && (
                    <span>
                      {t("transfers.form.fromShelf")}{" "}
                      <span
                        dir="ltr"
                        className="font-mono"
                      >
                        {line.fromLocationCode}
                      </span>
                    </span>
                  )}
                  {!line.batchNo &&
                    !line.fromLocationCode && (
                      <span>
                        {t("transfers.detail.fefo")}
                      </span>
                    )}
                </p>
                <QtyStrip line={line} />
                {line.shortReason && (
                  <p className="type-caption text-warning">
                    {t("transfers.detail.shortReason", {
                      reason: line.shortReason,
                    })}
                  </p>
                )}
                {line.rejectionReason && (
                  <p className="type-caption text-danger">
                    {t("transfers.detail.rejectionReason", {
                      reason: t(
                        `transfers.rejectionReasons.${line.rejectionReason}`,
                      ),
                    })}
                  </p>
                )}
                {line.notes && (
                  <p className="type-caption italic text-fg-muted">
                    {line.notes}
                  </p>
                )}
              </div>

              <div className="shrink-0 text-end">
                <p className="font-bold tabular-nums text-fg">
                  {lookups.qtyWithUnit(
                    line.qtyEntered,
                    line.uomEnteredId,
                  )}
                </p>
                {line.uomEnteredId !== line.baseUomId && (
                  <p className="type-caption tabular-nums text-fg-secondary">
                    {lookups.qtyWithUnit(
                      line.requestedQty,
                      line.baseUomId,
                    )}
                  </p>
                )}
              </div>
            </li>
          ),
        )}
      </ol>
    </div>
  );
}

/*
 * GET …/document-chain: every voucher (GIV,
 * GRV, RTV, WOF, REV) with its lines and the
 * journal entries it posted.
 */
export function TransferDocumentsTab({
  transfer,
}: {
  transfer: Transfer;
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

  const money =
    useMoney();

  const canViewEntries =
    useHeadOfficeCan(ACC.entryView);

  const canViewBatches =
    useCan(INV.batchView);

  const query =
    useDocumentChain(
      transfer.id,
    );

  if (query.isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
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
          <FileText
            aria-hidden="true"
            className="size-6"
          />
        }
        title={t("transfers.documents.empty.title")}
        description={t(
          "transfers.documents.empty.description",
        )}
      />
    );
  }

  return (
    <ol className="space-y-4">
      {query.data.map(
        (voucher) => (
          <li
            key={voucher.id}
            className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none"
          >
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted/60 px-4 py-2.5">
              <div className="space-y-0.5">
                <p className="type-label text-fg">
                  {t(`transfers.documents.types.${voucher.type}`)}{" "}
                  <span
                    dir="ltr"
                    className="font-mono text-fg-secondary"
                  >
                    {voucher.number}
                  </span>
                </p>
                <p className="type-caption text-fg-muted">
                  {formatDateTime(
                    voucher.createdAt,
                    lookups.locale,
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {voucher.journalEntries.map(
                  (entry) =>
                    canViewEntries ? (
                      <Link
                        key={entry.id}
                        to={`/accounting/journal-entries/${entry.id}`}
                        dir="ltr"
                        className="inline-flex items-center gap-1 font-mono type-caption font-semibold text-brand-primary hover:underline"
                      >
                        <BookOpen
                          aria-hidden="true"
                          className="size-3.5"
                        />
                        {entry.entryNumber}
                      </Link>
                    ) : (
                      <span
                        key={entry.id}
                        dir="ltr"
                        className="font-mono type-caption text-fg-secondary"
                      >
                        {entry.entryNumber}
                      </span>
                    ),
                )}
              </div>
            </header>
            <ul className="divide-y divide-table-divider">
              {voucher.lines.map(
                (line) => (
                  <li
                    key={line.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate type-body-sm font-medium text-fg">
                        {line.itemName}
                      </p>
                      <p className="flex flex-wrap gap-x-3 type-caption text-fg-secondary">
                        {line.batchNo && (
                          <span>
                            {t("vouchers.detail.batch")}{" "}
                            {line.batchId && canViewBatches ? (
                              <Link
                                to={`/inventory/batches/${line.batchId}`}
                                dir="ltr"
                                className="font-mono hover:text-brand-primary"
                              >
                                {line.batchNo}
                              </Link>
                            ) : (
                              <span
                                dir="ltr"
                                className="font-mono"
                              >
                                {line.batchNo}
                              </span>
                            )}
                          </span>
                        )}
                        {line.locationCode && (
                          <span>
                            {t("movements.form.shelf.label")}{" "}
                            <span
                              dir="ltr"
                              className="font-mono"
                            >
                              {line.locationCode}
                            </span>
                          </span>
                        )}
                        {line.varianceType && (
                          <span className="text-danger">
                            {t(`transfers.varianceTypes.${line.varianceType}`)}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="type-body-sm font-semibold tabular-nums text-fg">
                        {Number(line.qty).toLocaleString(lookups.locale, {
                          maximumFractionDigits: 4,
                        })}
                      </p>
                      {line.unitCost && (
                        <p className="type-caption tabular-nums text-fg-secondary">
                          {t("vouchers.detail.unitCost", {
                            cost: money.format(
                              line.unitCost,
                            ),
                          })}
                        </p>
                      )}
                    </div>
                  </li>
                ),
              )}
            </ul>
          </li>
        ),
      )}
    </ol>
  );
}

/*
 * GET …/reconciliation: requested / sent /
 * received / returned / written off per
 * line, and whether it all adds up.
 */
export function TransferReconciliationTab({
  transfer,
}: {
  transfer: Transfer;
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
    useReconciliation(
      transfer.id,
    );

  const qty =
    (value: string, line: TransferLine) =>
      Number(value) > 0
        ? lookups.qtyWithUnit(
            value,
            line.baseUomId,
          )
        : "—";

  const columns: DataTableColumnDef<TransferLine>[] = [
    {
      id: "item",
      header: t("transfers.reconciliation.item"),
      cell: ({ row }) => (
        <span className="type-body-sm font-medium text-fg">
          {row.original.itemName}
        </span>
      ),
    },
    ...(
      [
        ["requested", "requestedQty"],
        ["issued", "issuedQty"],
        ["received", "receivedQty"],
        ["returned", "returnedQty"],
        ["writtenOff", "writtenOffQty"],
        ["inTransit", "inTransitQty"],
      ] as const
    ).map(
      ([key, field]): DataTableColumnDef<TransferLine> => ({
        id: key,
        header: t(`transfers.qty.${key}`),
        cell: ({ row }) => (
          <span className="type-body-sm tabular-nums text-fg">
            {qty(
              row.original[field],
              row.original,
            )}
          </span>
        ),
      }),
    ),
  ];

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

  return (
    <div className="space-y-4">
      <InfoBanner
        tone={
          query.data.isReconciled
            ? "success"
            : "warning"
        }
        icon={<Scale />}
        title={t(
          query.data.isReconciled
            ? "transfers.reconciliation.ok"
            : "transfers.reconciliation.open",
        )}
        description={t(
          "transfers.reconciliation.hint",
        )}
      />
      <div className="overflow-hidden rounded-card border border-border">
        <DataTable
          data={query.data.lines}
          columns={columns}
          enableSorting={false}
          className="rounded-none border-0"
        />
      </div>
    </div>
  );
}

/*
 * Every step with who-knows-when (events,
 * oldest first).
 */
export function TransferTimeline({
  transfer,
}: {
  transfer: Transfer;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
      withUnits: false,
    });

  const voucherNumber =
    (voucherId: string | null) =>
      transfer.vouchers.find(
        (voucher) =>
          voucher.id ===
          voucherId,
      )?.number ?? null;

  return (
    <ol className="relative space-y-4 border-s border-border ps-6">
      {transfer.events.map(
        (event) => (
          <li
            key={event.id}
            className="relative"
          >
            <span
              aria-hidden="true"
              className="absolute -start-[1.95rem] top-1 inline-flex size-3.5 rounded-full border-2 border-surface bg-brand-primary"
            />
            <p className="type-body-sm font-semibold text-fg">
              {t(`transfers.events.${event.type}`)}
              {voucherNumber(event.voucherId) && (
                <span
                  dir="ltr"
                  className="ms-2 font-mono type-caption font-normal text-fg-secondary"
                >
                  {voucherNumber(event.voucherId)}
                </span>
              )}
            </p>
            <p className="type-caption text-fg-muted">
              {formatDateTime(
                event.createdAt,
                lookups.locale,
              )}
            </p>
            {event.notes && (
              <p className="mt-1 type-caption italic text-fg-secondary">
                {event.notes}
              </p>
            )}
          </li>
        ),
      )}
    </ol>
  );
}
