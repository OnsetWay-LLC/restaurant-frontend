import {
  useState,
} from "react";

import {
  ArchiveRestore,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  FileText,
  History,
  ListOrdered,
  PackageCheck,
  PackageX,
  Pencil,
  Scale,
  Send,
  Truck,
  Undo2,
  XCircle,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  InfoBanner,
} from "@onsetway/ui";

import {
  useCanForBranch,
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  TRF,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  GoodsIssueSheet,
} from "./components/GoodsIssueSheet";

import {
  GoodsReceiptSheet,
} from "./components/GoodsReceiptSheet";

import {
  InTransitSheet,
} from "./components/InTransitSheet";

import {
  ShipmentSheet,
} from "./components/ShipmentSheet";

import {
  OverdueBadge,
  TransferRoute,
  TransferStatusBadge,
} from "./components/transfer-badges";

import {
  TransferActionDialog,
  type TransferDialogAction,
} from "./components/TransferActionDialog";

import {
  TransferDocumentsTab,
  TransferLinesTab,
  TransferReconciliationTab,
  TransferSteps,
  TransferTimeline,
} from "./components/TransferTabs";

import {
  isOverdue,
  transferActions,
  transferNextStep,
  type TransferNextStep,
} from "./transfer-logic";

import {
  useTransfer,
} from "./transfers.queries";

import type {
  Transfer,
} from "./transfers.types";

import {
  useIsMyTurn,
} from "../../approvals/approvals.queries";

import {
  ApprovalPath,
} from "../../approvals/components/ApprovalPath";

import {
  TransferValueNote,
} from "./components/TransferValueNote";

import {
  DecisionDialog,
} from "../../approvals/components/DecisionDialog";

type Panel =
  | TransferDialogAction
  | "issue"
  | "shipment"
  | "receive"
  | "return"
  | "writeOff";

/*
 * ==========================================
 * TRANSFER — /inventory/transfers/:id
 * ==========================================
 *
 * GET /transfers/requests/:id
 * (trf.transfer_request.view, v1.5 §4.12)
 *
 * Header: number, from → to, status (+ late);
 * buttons per status (transferActions):
 *   draft             Edit · Submit · Cancel
 *   pending_approval  Approve (not the
 *                     requester) · Reject ·
 *                     Cancel
 *   approved          Issue goods · Shipment ·
 *                     Cancel
 *   in_transit        Receive · Return ·
 *                     Write off · Shipment ·
 *                     Recall (nothing received)
 *   received          Close
 *   closed            Reverse (head office)
 * Progress steps; rejected / cancelled /
 * reversed say why.
 *
 * Tabs: lines (every quantity), documents
 * (GIV / GRV / RTV / WOF / REV + entries),
 * reconciliation, timeline.
 */
export function TransferDetailPage() {
  const {
    transferId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const query =
    useTransfer(
      transferId,
    );

  const transfer =
    query.data;

  const lookups =
    useInventoryLookups({
      withItems: false,
      withUnits: false,
    });

  const {
    profile,
  } =
    useAccessProfile();

  const can = {
    update:
      useCan(TRF.update),
    submit:
      useCan(TRF.submit),
    approve:
      useCan(TRF.approve),
    reject:
      useCan(TRF.reject),
    cancel:
      useCan(TRF.cancel),
    issue:
      useCan(TRF.issue),
    shipment:
      useCan(TRF.shipmentUpdate),
    recall:
      useCan(TRF.recall),
    receive:
      useCan(TRF.receive),
    /*
     * After-test §D11: the destination
     * branch only (else 403 SCOPE_OUT_OF_BOUNDS).
     */
    returnStock:
      useCanForBranch(
        TRF.returnInTransit,
        transfer?.destinationBranchId,
      ),
    writeOff:
      useCanForBranch(
        TRF.classifyVariance,
        transfer?.destinationBranchId,
      ),
    finalize:
      useCan(TRF.finalize),
    reverse:
      useHeadOfficeCan(TRF.reverse),
  };

  const [
    panel,
    setPanel,
  ] =
    useState<Panel | null>(null);

  const notFound =
    query.isError &&
    (toApiError(query.error)
      .code ===
      "TRANSFER_NOT_FOUND" ||
      toApiError(query.error)
        .status === 404);

  const myTurn =
    useIsMyTurn(
      "trf_transfer",
      transfer?.status === "pending_approval" ? transfer.id : null,
    );

  const actions =
    transfer
      ? transferActions(
          transfer,
          can,
          profile?.user.id ?? null,
          myTurn,
        )
      : null;

  const levels =
    transfer?.approval?.mode === "policy";

  const close =
    (open: boolean) => {
      if (!open) {
        setPanel(null);
      }
    };

  /*
   * Approve is hidden for the requester: say
   * why there is no button.
   */
  const ownPending =
    transfer?.status === "pending_approval" &&
    transfer.approval?.mode !== "policy" &&
    can.approve &&
    !actions?.approve;

  return (
    <>
      <DetailPageTemplate
        status={
          query.isPending
            ? "loading"
            : notFound
              ? "notFound"
              : query.isError || !transfer
                ? "error"
                : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/inventory/transfers",
          label: t("transfers.detail.back"),
        }}
        tabsLabel={t("transfers.detail.tabsLabel")}
        header={{
          title: transfer ? (
            <span
              dir="ltr"
              className="font-mono"
            >
              {transfer.number}
            </span>
          ) : (
            ""
          ),
          subtitle: transfer ? (
            <TransferRoute
              from={transfer.sourceWarehouseName}
              to={transfer.destinationWarehouseName}
            />
          ) : undefined,
          badges: transfer ? (
            <>
              <TransferStatusBadge
                status={transfer.status}
              />
              {isOverdue(transfer) && (
                <OverdueBadge />
              )}
            </>
          ) : undefined,
          actions:
            transfer && actions ? (
              <div className="flex flex-wrap gap-2">
                {actions.submit && (
                  <Button
                    onClick={() =>
                      setPanel("submit")
                    }
                  >
                    <Send
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.actions.submit.button")}
                  </Button>
                )}
                {actions.approve && (
                  <Button
                    onClick={() =>
                      setPanel("approve")
                    }
                  >
                    <ClipboardCheck
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.actions.approve.button")}
                  </Button>
                )}
                {actions.issue && (
                  <Button
                    onClick={() =>
                      setPanel("issue")
                    }
                  >
                    <Truck
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.issue.button")}
                  </Button>
                )}
                {actions.receive && (
                  <Button
                    onClick={() =>
                      setPanel("receive")
                    }
                  >
                    <PackageCheck
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.receive.button")}
                  </Button>
                )}
                {actions.finalize && (
                  <Button
                    onClick={() =>
                      setPanel("finalize")
                    }
                  >
                    <CircleCheck
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.actions.finalize.button")}
                  </Button>
                )}
                {actions.update && (
                  <Link
                    to={`/inventory/transfers/${transfer.id}/edit`}
                    className={buttonVariants({
                      variant: "outline",
                    })}
                  >
                    <Pencil
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.actions.edit")}
                  </Link>
                )}
                {actions.returnStock && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setPanel("return")
                    }
                  >
                    <ArchiveRestore
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.return.button")}
                  </Button>
                )}
                {actions.writeOff && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setPanel("writeOff")
                    }
                  >
                    <PackageX
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.writeOff.button")}
                  </Button>
                )}
                {actions.shipment && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setPanel("shipment")
                    }
                  >
                    <Truck
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.shipment.button")}
                  </Button>
                )}
                {actions.reject && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setPanel("reject")
                    }
                  >
                    <XCircle
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.actions.reject.button")}
                  </Button>
                )}
                {actions.recall && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      setPanel("recall")
                    }
                  >
                    <Undo2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.actions.recall.button")}
                  </Button>
                )}
                {actions.reverse && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setPanel("reverse")
                    }
                  >
                    <Undo2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.actions.reverse.button")}
                  </Button>
                )}
                {actions.cancel && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      setPanel("cancel")
                    }
                  >
                    <CircleX
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("transfers.actions.cancel.button")}
                  </Button>
                )}
              </div>
            ) : undefined,
        }}
        notices={
          transfer ? (
            <div className="space-y-3">
              <TransferSteps
                transfer={transfer}
              />
              <StatusNotice
                transfer={transfer}
                locale={lookups.locale}
              />
              {actions && (
                <NextStepBanner
                  transfer={transfer}
                  step={transferNextStep(
                    transfer,
                    actions,
                  )}
                  qtyWithUnit={lookups.qtyWithUnit}
                  onOpen={setPanel}
                />
              )}
              {ownPending && (
                <InfoBanner
                  tone="neutral"
                  icon={<ClipboardCheck />}
                  title={t(
                    "transfers.detail.ownRequest",
                  )}
                />
              )}
              <TransferValueNote
                transfer={transfer}
              />
              {transfer.approval?.mode === "policy" && (
                <ApprovalPath approval={transfer.approval} />
              )}
            </div>
          ) : undefined
        }
        tabs={
          transfer
            ? [
                {
                  value: "lines",
                  label: t("transfers.detail.tabs.lines"),
                  icon: (
                    <ListOrdered
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  count:
                    transfer.lines.length,
                  content: (
                    <TransferLinesTab
                      transfer={transfer}
                    />
                  ),
                },
                {
                  value: "documents",
                  label: t("transfers.detail.tabs.documents"),
                  icon: (
                    <FileText
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  count:
                    transfer.vouchers.length,
                  content: (
                    <TransferDocumentsTab
                      transfer={transfer}
                    />
                  ),
                },
                {
                  value: "reconciliation",
                  label: t("transfers.detail.tabs.reconciliation"),
                  icon: (
                    <Scale
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  hidden:
                    !transfer.issuedAt,
                  content: (
                    <TransferReconciliationTab
                      transfer={transfer}
                    />
                  ),
                },
                {
                  value: "timeline",
                  label: t("transfers.detail.tabs.timeline"),
                  icon: (
                    <History
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <TransferTimeline
                      transfer={transfer}
                    />
                  ),
                },
              ]
            : []
        }
      />

      {/*
        * With approval levels (APR §5) a signature
        * takes an optional note and says what the
        * last one does.
        */}
      {transfer &&
        levels &&
        (panel === "approve" ||
          panel === "reject") && (
          <DecisionDialog
            key={panel}
            documentType="trf_transfer"
            documentId={transfer.id}
            documentNumber={transfer.number}
            decision={panel}
            onOpenChange={close}
          />
        )}

      {transfer &&
        panel &&
        (panel === "submit" ||
          (!levels && panel === "approve") ||
          (!levels && panel === "reject") ||
          panel === "cancel" ||
          panel === "recall" ||
          panel === "reverse" ||
          panel === "finalize") && (
          <TransferActionDialog
            key={panel}
            transfer={transfer}
            action={panel}
            onOpenChange={close}
          />
        )}

      {transfer &&
        panel === "issue" && (
          <GoodsIssueSheet
            transfer={transfer}
            onOpenChange={close}
          />
        )}

      {transfer &&
        panel === "shipment" && (
          <ShipmentSheet
            transfer={transfer}
            onOpenChange={close}
          />
        )}

      {transfer &&
        panel === "receive" && (
          <GoodsReceiptSheet
            transfer={transfer}
            onOpenChange={close}
          />
        )}

      {transfer &&
        (panel === "return" ||
          panel === "writeOff") && (
          <InTransitSheet
            key={panel}
            transfer={transfer}
            mode={panel}
            onOpenChange={close}
          />
        )}
    </>
  );
}

/*
 * ==========================================
 * NEXT STEP
 * ==========================================
 *
 * After a receipt with a rejection the
 * transfer stays "in transit" until the
 * rejected stock is returned or written off:
 * say so, with the buttons (or who can).
 * "Received": close it.
 */
function NextStepBanner({
  transfer,
  step,
  qtyWithUnit,
  onOpen,
}: {
  transfer: Transfer;
  step: TransferNextStep | null;
  qtyWithUnit: (qty: string, unitId: string) => string;
  onOpen: (panel: "return" | "writeOff" | "finalize") => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  if (!step) {
    return null;
  }

  if (step.kind === "finalize") {
    return (
      <InfoBanner
        tone="info"
        icon={<CircleCheck />}
        title={t("transfers.nextStep.finalizeTitle")}
        description={
          step.canFinalize
            ? t("transfers.nextStep.finalizeBody")
            : t("transfers.nextStep.finalizeNoPermission", {
                warehouse: transfer.destinationWarehouseName,
              })
        }
        action={
          step.canFinalize ? (
            <Button
              size="sm"
              onClick={() =>
                onOpen("finalize")
              }
            >
              <CircleCheck
                aria-hidden="true"
                className="size-4"
              />
              {t("transfers.actions.finalize.button")}
            </Button>
          ) : undefined
        }
      />
    );
  }

  const items =
    new Intl.ListFormat(
      i18n.resolvedLanguage ?? "en",
      { type: "conjunction" },
    ).format(
    step.lines
      .map((line) => {
        const what =
          t("transfers.nextStep.item", {
            qty: qtyWithUnit(
              line.qty,
              line.baseUomId,
            ),
            item: line.itemName,
          });

        return line.reason
          ? t("transfers.nextStep.itemWithReason", {
              item: what,
              reason: t(
                `transfers.rejectionReasons.${line.reason}`,
              ),
            })
          : what;
      }),
    );

  const canAct =
    step.canReturn ||
    step.canWriteOff;

  return (
    <InfoBanner
      tone="warning"
      icon={<PackageX />}
      title={t("transfers.nextStep.resolveTitle")}
      description={
        <span className="block space-y-1.5">
          <span className="block">
            {t("transfers.nextStep.resolveBody", {
              items,
              source: transfer.sourceWarehouseName,
            })}
          </span>
          <span className="block type-caption text-fg-secondary">
            {canAct
              ? t("transfers.nextStep.resolveTip")
              : t("transfers.nextStep.resolveNoPermission", {
                  warehouse: transfer.destinationWarehouseName,
                })}
          </span>
        </span>
      }
      action={
        canAct ? (
          <span className="flex flex-wrap gap-2">
            {step.canReturn && (
              <Button
                size="sm"
                onClick={() =>
                  onOpen("return")
                }
              >
                <ArchiveRestore
                  aria-hidden="true"
                  className="size-4"
                />
                {t("transfers.return.button")}
              </Button>
            )}
            {step.canWriteOff && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  onOpen("writeOff")
                }
              >
                <PackageX
                  aria-hidden="true"
                  className="size-4"
                />
                {t("transfers.writeOff.button")}
              </Button>
            )}
          </span>
        ) : undefined
      }
    />
  );
}

/*
 * Why it stopped / came back: rejection
 * reason (back in draft), cancel / reverse
 * reason with the date.
 */
function StatusNotice({
  transfer,
  locale,
}: {
  transfer: Transfer;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const when =
    (value: string | null) =>
      value
        ? formatDateTime(
            value,
            locale,
          )
        : "—";

  if (transfer.status === "draft" && transfer.rejectionReason) {
    return (
      <InfoBanner
        tone="warning"
        icon={<XCircle />}
        title={t("transfers.detail.rejectedTitle", {
          date: when(transfer.rejectedAt),
        })}
        description={transfer.rejectionReason}
      />
    );
  }

  if (transfer.status === "cancelled") {
    return (
      <InfoBanner
        tone="neutral"
        icon={<CircleX />}
        title={t("transfers.detail.cancelledTitle", {
          date: when(transfer.cancelledAt),
        })}
        description={
          transfer.cancelReason ??
          undefined
        }
      />
    );
  }

  if (transfer.status === "reversed") {
    return (
      <InfoBanner
        tone="danger"
        icon={<Undo2 />}
        title={t("transfers.detail.reversedTitle", {
          date: when(transfer.reversedAt),
        })}
        description={
          transfer.reverseReason ??
          undefined
        }
      />
    );
  }

  if (transfer.status === "pending_approval") {
    return (
      <InfoBanner
        tone="info"
        icon={<ClipboardCheck />}
        title={t("transfers.detail.pendingTitle")}
        description={t(
          "transfers.detail.pendingDescription",
        )}
      />
    );
  }

  return null;
}
