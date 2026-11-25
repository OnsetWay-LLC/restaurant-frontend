import {
  useState,
} from "react";

import {
  BookOpen,
  Check,
  CircleX,
  Hourglass,
  ListOrdered,
  Pencil,
  Send,
  TriangleAlert,
  Undo2,
  X,
  Zap,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  InfoBanner,
  StatTile,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useMoney,
} from "../../../lib/money";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  ACC,
} from "../../accounting/accounting-permissions";

import {
  INV,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  VoucherActionDialog,
} from "./components/VoucherActionDialog";

import {
  VoucherAutomaticBadge,
  VoucherDirectionBadge,
  VoucherStatusBadge,
} from "./components/voucher-badges";

import {
  useVoucherTypeLabel,
} from "./use-voucher-type-label";

import {
  voucherActions,
} from "./voucher-logic";

import type {
  VoucherAction,
} from "./vouchers.api";

import {
  useVoucher,
} from "./vouchers.queries";

import type {
  Voucher,
} from "./vouchers.types";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  useIsMyTurn,
} from "../../approvals/approvals.queries";

import {
  currentStep,
} from "../../approvals/approvals-logic";

import {
  ApprovalPath,
} from "../../approvals/components/ApprovalPath";

import {
  DecisionDialog,
} from "../../approvals/components/DecisionDialog";

import type {
  Decision,
} from "../../approvals/approvals.api";

/*
 * ==========================================
 * VOUCHER — /inventory/vouchers/:id
 * ==========================================
 *
 * GET /inventory/vouchers/:id (inv.voucher.view)
 *
 * Header: number, in/out, status; buttons per
 * status (§5.8):
 *   draft     Edit · Post · Cancel
 *   posted    Reverse (head office)
 *   cancelled / reversed   view only (with
 *             the reason, who and when)
 * Facts: type and what it does, warehouse,
 * supplier, reference, total.
 * Lines: item, quantity, shelf, batch (existing
 * or new + expiry), unit cost, real cost after
 * posting, and the journal entry of each line.
 */
export function VoucherDetailPage() {
  const {
    voucherId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const query =
    useVoucher(
      voucherId,
    );

  const voucher =
    query.data;

  const typeLabel =
    useVoucherTypeLabel();

  const money =
    useMoney();

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const who = {
    canCreate:
      useCan(INV.voucherCreate),
    canPost:
      useCan(INV.voucherPost),
    canReverse:
      useCan(INV.voucherReverse),
  };

  const [
    dialog,
    setDialog,
  ] =
    useState<VoucherAction | null>(null);

  const [
    lineError,
    setLineError,
  ] =
    useState<{
      lineNo: number;
      message: string;
    } | null>(null);

  const notFound =
    query.isError &&
    (toApiError(query.error)
      .code ===
      "VOUCHER_NOT_FOUND" ||
      toApiError(query.error)
        .status === 404);

  const myTurn =
    useIsMyTurn(
      "inv_voucher",
      voucher?.status === "pending_approval" ? voucher.id : null,
    );

  const [
    deciding,
    setDeciding,
  ] =
    useState<Decision | null>(null);

  const actions =
    voucher
      ? voucherActions(
          voucher.status,
          who,
          {
            mode: voucher.approval?.mode ?? null,
            myTurn,
          },
        )
      : null;

  return (
    <>
      <DetailPageTemplate
        status={
          query.isPending
            ? "loading"
            : notFound
              ? "notFound"
              : query.isError || !voucher
                ? "error"
                : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: voucher
            ? `/inventory/vouchers${voucher.direction === "in" ? "?direction=in" : ""}`
            : "/inventory/vouchers",
          label: t("vouchers.detail.back"),
        }}
        tabsLabel={t("vouchers.detail.tabsLabel")}
        header={{
          title: voucher ? (
            <span
              dir="ltr"
              className="font-mono"
            >
              {voucher.number}
            </span>
          ) : (
            ""
          ),
          subtitle: voucher
            ? `${typeLabel({
                code: voucher.typeCode,
                name: voucher.typeName,
              })} · ${voucher.warehouseName}`
            : undefined,
          badges: voucher ? (
            <>
              <VoucherDirectionBadge
                direction={voucher.direction}
              />
              <VoucherStatusBadge
                status={voucher.status}
              />
              {voucher.isAutomatic && (
                <VoucherAutomaticBadge />
              )}
            </>
          ) : undefined,
          actions:
            voucher && actions ? (
              <div className="flex flex-wrap gap-2">
                {actions.approve && (
                  <Button
                    onClick={() =>
                      setDeciding("approve")
                    }
                  >
                    <Check
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("vouchers.actions.approve")}
                  </Button>
                )}
                {actions.reject && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setDeciding("reject")
                    }
                  >
                    <X
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("vouchers.actions.reject")}
                  </Button>
                )}
                {actions.submit && (
                  <Button
                    onClick={() =>
                      setDialog("submit")
                    }
                  >
                    <Send
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("vouchers.actions.submit.button")}
                  </Button>
                )}
                {actions.post && (
                  <Button
                    onClick={() =>
                      setDialog("post")
                    }
                  >
                    <Send
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("vouchers.actions.post.button")}
                  </Button>
                )}
                {actions.edit && (
                  <Link
                    to={`/inventory/vouchers/${voucher.id}/edit`}
                    className={buttonVariants({
                      variant: "outline",
                    })}
                  >
                    <Pencil
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("vouchers.actions.edit")}
                  </Link>
                )}
                {actions.cancel && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      setDialog("cancel")
                    }
                  >
                    <CircleX
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("vouchers.actions.cancel.button")}
                  </Button>
                )}
                {actions.reverse && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setDialog("reverse")
                    }
                  >
                    <Undo2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("vouchers.actions.reverse.button")}
                  </Button>
                )}
              </div>
            ) : undefined,
        }}
        notices={
          voucher ? (
            <StatusNotice
              voucher={voucher}
              locale={lookups.locale}
            />
          ) : undefined
        }
        tabs={
          voucher
            ? [
                {
                  value: "lines",
                  label: t(
                    "vouchers.detail.tabs.lines",
                  ),
                  icon: (
                    <ListOrdered
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  count:
                    voucher.lines.length,
                  content: (
                    <div className="space-y-5">
                      {voucher.approval?.mode === "policy" && (
                        <ApprovalPath approval={voucher.approval} />
                      )}

                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <StatTile
                          icon={<BookOpen />}
                          label={t("vouchers.fields.effect")}
                          value={t(
                            `vouchers.effects.${voucher.direction}.${voucher.baseEffect}.label`,
                          )}
                        />
                        <StatTile
                          icon={<ListOrdered />}
                          label={t("vouchers.columns.lines")}
                          value={voucher.lines.length}
                        />
                        <StatTile
                          icon={<BookOpen />}
                          label={t("vouchers.fields.supplierRef")}
                          value={
                            [
                              voucher.supplierName,
                              voucher.referenceNo,
                            ]
                              .filter(Boolean)
                              .join(" · ") ||
                            (voucher.isAutomatic
                              ? t("vouchers.automatic.noReference")
                              : "—")
                          }
                        />
                        <StatTile
                          icon={<BookOpen />}
                          label={t("vouchers.columns.cost")}
                          value={
                            voucher.totalCost
                              ? `${money.format(
                                  voucher.totalCost,
                                )} ${money.currency ?? ""}`
                              : t("vouchers.detail.costAfterPost")
                          }
                        />
                      </div>

                      {voucher.notes && (
                        <p className="rounded-card border border-border bg-surface-muted/50 px-4 py-3 type-body-sm text-fg">
                          {voucher.notes}
                        </p>
                      )}

                      <Lines
                        voucher={voucher}
                        errorLine={lineError}
                      />
                    </div>
                  ),
                },
              ]
            : []
        }
      />

      {deciding &&
        voucher && (
          <DecisionDialog
            key={deciding}
            documentType="inv_voucher"
            documentId={voucher.id}
            documentNumber={voucher.number}
            decision={deciding}
            onOpenChange={(open) => {
              if (!open) {
                setDeciding(null);
              }
            }}
          />
        )}

      {dialog &&
        voucher && (
          <VoucherActionDialog
            key={dialog}
            voucher={voucher}
            action={dialog}
            onOpenChange={(open) => {
              if (!open) {
                setDialog(null);
              }
            }}
            onLineError={(lineNo, message) =>
              setLineError({
                lineNo,
                message,
              })
            }
          />
        )}
    </>
  );
}

/*
 * Cancelled / reversed: why, who knows when.
 * Draft: nothing has moved yet.
 */
function StatusNotice({
  voucher,
  locale,
}: {
  voucher: Voucher;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  if (voucher.status === "draft" && voucher.rejectionReason) {
    return (
      <InfoBanner
        tone="danger"
        icon={<Undo2 />}
        title={t("vouchers.detail.rejectedTitle")}
        description={t("vouchers.detail.rejectedDescription", {
          reason: voucher.rejectionReason,
        })}
      />
    );
  }

  if (voucher.status === "draft") {
    return (
      <InfoBanner
        tone="info"
        icon={<TriangleAlert />}
        title={t("vouchers.detail.draftTitle")}
        description={t(
          voucher.approval?.mode === "policy"
            ? "vouchers.detail.draftNeedsApproval"
            : "vouchers.detail.draftDescription",
        )}
      />
    );
  }

  if (voucher.status === "pending_approval") {
    const step =
      currentStep(voucher.approval);

    return (
      <InfoBanner
        tone="warning"
        icon={<Hourglass />}
        title={t("vouchers.detail.pendingTitle")}
        description={
          step
            ? t("vouchers.detail.pendingStep", {
                n: step.levelNo,
                total: step.totalLevels,
                name: step.name ?? "—",
              })
            : undefined
        }
      />
    );
  }

  if (voucher.status === "cancelled") {
    return (
      <InfoBanner
        tone="neutral"
        icon={<CircleX />}
        title={t("vouchers.detail.cancelledTitle", {
          date: voucher.cancelledAt
            ? formatDateTime(
                voucher.cancelledAt,
                locale,
              )
            : "—",
        })}
        description={
          voucher.cancelReason ??
          undefined
        }
      />
    );
  }

  if (voucher.status === "reversed") {
    return (
      <InfoBanner
        tone="warning"
        icon={<Undo2 />}
        title={t("vouchers.detail.reversedTitle", {
          date: voucher.reversedAt
            ? formatDateTime(
                voucher.reversedAt,
                locale,
              )
            : "—",
        })}
        description={
          voucher.reverseReason ??
          undefined
        }
      />
    );
  }

  /*
   * Made by the system for a direct stock
   * movement: say so (no reference number is
   * expected).
   */
  if (voucher.isAutomatic) {
    return (
      <InfoBanner
        tone="info"
        icon={<Zap />}
        title={t("vouchers.automatic.noticeTitle")}
        description={t("vouchers.automatic.noticeDescription")}
      />
    );
  }

  return null;
}

function Lines({
  voucher,
  errorLine,
}: {
  voucher: Voucher;
  errorLine: {
    lineNo: number;
    message: string;
  } | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const money =
    useMoney();

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const canViewEntries =
    useHeadOfficeCan(ACC.entryView);

  const canViewBatches =
    useCan(INV.batchView);

  return (
    <ol className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
      {voucher.lines.map(
        (line) => {
          const failed =
            errorLine?.lineNo ===
            line.lineNo;

          const batchLabel =
            line.existingBatchNo ??
            line.batchNo;

          return (
            <li
              key={line.id}
              className={`
                flex
                flex-col
                gap-2
                px-4
                py-3.5
                sm:flex-row
                sm:items-start
                sm:gap-4
                ${
                  failed
                    ? "bg-danger/10"
                    : ""
                }
              `}
            >
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft type-caption font-bold tabular-nums text-brand-primary">
                {line.lineNo}
              </span>

              <div className="min-w-0 flex-1 space-y-1">
                <Link
                  to={`/inventory/items/${line.itemId}`}
                  className="block truncate font-semibold text-fg hover:text-brand-primary"
                >
                  {line.itemName}
                </Link>
                <p className="flex flex-wrap gap-x-3 gap-y-1 type-caption text-fg-secondary">
                  {batchLabel && (
                    <span>
                      {t("vouchers.detail.batch")}{" "}
                      {line.batchId &&
                      canViewBatches ? (
                        <Link
                          to={`/inventory/batches/${line.batchId}`}
                          dir="ltr"
                          className="font-mono hover:text-brand-primary"
                        >
                          {batchLabel}
                        </Link>
                      ) : (
                        <span
                          dir="ltr"
                          className="font-mono"
                        >
                          {batchLabel}
                        </span>
                      )}
                      {line.batchNo &&
                        !line.existingBatchNo && (
                          <span className="text-fg-muted">
                            {" "}
                            ({t("vouchers.detail.newBatch")})
                          </span>
                        )}
                    </span>
                  )}
                  {line.expiryDate && (
                    <span>
                      {t("movements.batch.expires", {
                        date: formatDay(
                          line.expiryDate,
                          lookups.locale,
                        ),
                      })}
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
                  {line.unitCost && (
                    <span>
                      {t("vouchers.detail.unitCost", {
                        cost: money.format(
                          line.unitCost,
                        ),
                      })}
                    </span>
                  )}
                </p>
                {line.notes && (
                  <p className="type-caption italic text-fg-muted">
                    {line.notes}
                  </p>
                )}
                {failed && (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 type-body-sm font-medium text-danger"
                  >
                    <TriangleAlert
                      aria-hidden="true"
                      className="size-4"
                    />
                    {errorLine.message}
                  </p>
                )}
              </div>

              <div className="shrink-0 space-y-1 text-end">
                <p className="font-bold tabular-nums text-fg">
                  {lookups.qtyWithUnit(
                    line.qty,
                    line.uomId,
                  )}
                </p>
                {line.totalCost && (
                  <p className="type-caption tabular-nums text-fg-secondary">
                    {money.format(
                      line.totalCost.replace(
                        /^-/,
                        "",
                      ),
                    )}{" "}
                    {money.currency}
                  </p>
                )}
                {line.journalEntry &&
                  (canViewEntries ? (
                    <Link
                      to={`/accounting/journal-entries/${line.journalEntry.id}`}
                      dir="ltr"
                      className="inline-flex items-center gap-1 font-mono type-caption font-semibold text-brand-primary hover:underline"
                    >
                      <BookOpen
                        aria-hidden="true"
                        className="size-3.5"
                      />
                      {line.journalEntry.entryNumber}
                    </Link>
                  ) : (
                    <span
                      dir="ltr"
                      className="font-mono type-caption text-fg-secondary"
                    >
                      {line.journalEntry.entryNumber}
                    </span>
                  ))}
              </div>
            </li>
          );
        },
      )}
    </ol>
  );
}
