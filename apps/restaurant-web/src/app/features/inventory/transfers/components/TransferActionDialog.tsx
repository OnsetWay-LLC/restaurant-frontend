import {
  useState,
} from "react";

import {
  TriangleAlert,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  InfoBanner,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  isolate,
} from "../../inventory-format";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  shortageLines,
  shortagesFromError,
  TRANSFER_REASON_MAX,
  TRANSFER_REASON_MIN,
} from "../transfer-logic";

import type {
  TransferAction,
} from "../transfers.api";

import {
  useFinalizeReceipt,
  useTransferAction,
} from "../transfers.queries";

import type {
  Transfer,
} from "../transfers.types";

export type TransferDialogAction = TransferAction | "finalize";

const WITH_REASON: TransferDialogAction[] = ["reject", "cancel", "recall", "reverse"];

const DANGER: TransferDialogAction[] = ["reject", "cancel", "recall", "reverse"];

/*
 * ==========================================
 * CONFIRM A TRANSFER STEP
 * ==========================================
 *
 * POST /transfers/requests/:id/actions/…
 *   submit    checks stock and reserves it
 *   approve   source branch; never the one who
 *             made / submitted it
 *   reject    { reason } → back to draft,
 *             reservation freed
 *   cancel    { reason } (draft / pending /
 *             approved)
 *   recall    { reason } before any receipt:
 *             everything in transit returns
 *             (RTV) → cancelled
 *   reverse   { reason } head office, closed
 *             only; the received stock must
 *             still be there
 * POST …/goods-receipt/finalize   received →
 *             closed
 *
 * Mounted per opening.
 */
export function TransferActionDialog({
  transfer,
  action,
  onOpenChange,
}: {
  transfer: Transfer;
  action: TransferDialogAction;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const run =
    useTransferAction(
      transfer.id,
    );

  const finalize =
    useFinalizeReceipt(
      transfer.id,
    );

  const [
    reason,
    setReason,
  ] =
    useState("");

  /*
   * P3 §3: submit short of stock — what each
   * line is missing (line_id / line_ids).
   */
  const [
    shortages,
    setShortages,
  ] =
    useState<{ id: string; text: string }[]>([]);

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const needsReason =
    WITH_REASON.includes(action);

  const trimmed =
    reason.trim();

  const valid =
    !needsReason ||
    (trimmed.length >= TRANSFER_REASON_MIN &&
      trimmed.length <= TRANSFER_REASON_MAX);

  const number =
    isolate(
      transfer.number,
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        `transfers.actions.${action}.title`,
        {
          number,
        },
      )}
      description={t(
        `transfers.actions.${action}.description`,
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        `transfers.actions.${action}.confirm`,
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant={
        DANGER.includes(action)
          ? "destructive"
          : "primary"
      }
      confirmDisabled={!valid}
      onConfirm={async () => {
        if (action === "finalize") {
          await finalize.mutateAsync();
        } else {
          await run.mutateAsync({
            action,
            reason:
              needsReason
                ? trimmed
                : undefined,
          });
        }

        toast.success(
          t(
            `transfers.actions.${action}.success`,
            {
              number,
            },
          ),
        );
      }}
      onConfirmError={(error) => {
        /*
         * Recall / reverse send the goods back
         * to the shelf they left from — the
         * server should know it. If it asks
         * for a shelf, say so plainly (the
         * dialog has no shelf to pick).
         */
        const code =
          toApiError(error).code;

        if (action === "submit") {
          const rows =
            shortagesFromError(error).flatMap((shortage) => {
              const affected =
                shortageLines(
                  shortage,
                  transfer.lines,
                );

              return affected.lines.map((line) => ({
                id: line.id,
                text: t("transfers.form.shortageRow", {
                  line: line.lineNo,
                  item: line.itemName,
                  message: t(
                    affected.perItem
                      ? "transfers.form.shortageItem"
                      : "transfers.form.shortageLine",
                    {
                      available: lookups.qtyWithUnit(shortage.availableQty, line.baseUomId),
                      requested: lookups.qtyWithUnit(shortage.requestedQty, line.baseUomId),
                    },
                  ),
                }),
              }));
            });

          setShortages(rows);
        }

        if (
          (action === "recall" || action === "reverse") &&
          (code === "LOCATION_REQUIRED" ||
            code === "WAREHOUSE_HAS_NO_LOCATIONS")
        ) {
          toast.error(
            tErrors(
              "server.RECALL_LOCATION_REQUIRED",
            ),
          );
          return;
        }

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
      }}
    >
      {shortages.length > 0 && (
        <InfoBanner
          tone="danger"
          icon={<TriangleAlert />}
          title={tErrors("server.INSUFFICIENT_STOCK_GENERIC")}
          description={
            <ul className="list-disc space-y-1 ps-5">
              {shortages.map((row) => (
                <li key={row.id}>{row.text}</li>
              ))}
            </ul>
          }
        />
      )}

      {action === "reverse" && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t(
            "transfers.actions.reverse.warning",
          )}
        />
      )}

      {needsReason && (
        <FormField
          id="transfer-action-reason"
          label={t(
            "transfers.actions.reason",
          )}
          required
          description={t(
            "transfers.actions.reasonHint",
          )}
        >
          <Textarea
            id="transfer-action-reason"
            rows={2}
            maxLength={TRANSFER_REASON_MAX}
            value={reason}
            autoFocus
            onChange={(event) =>
              setReason(
                event.target.value,
              )
            }
          />
        </FormField>
      )}
    </ConfirmDialog>
  );
}
