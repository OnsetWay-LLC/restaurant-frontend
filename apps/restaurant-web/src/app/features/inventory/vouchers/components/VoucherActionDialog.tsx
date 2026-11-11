import {
  useState,
} from "react";

import {
  TriangleAlert,
} from "lucide-react";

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
  availableShortfall,
  VOUCHER_REASON_MAX,
  VOUCHER_REASON_MIN,
  voucherErrorLine,
} from "../voucher-logic";

import type {
  VoucherAction,
} from "../vouchers.api";

import {
  useVoucherAction,
} from "../vouchers.queries";

import type {
  Voucher,
} from "../vouchers.types";

/*
 * ==========================================
 * POST / CANCEL / REVERSE A VOUCHER
 * ==========================================
 *
 * POST /inventory/vouchers/:id/actions/…
 *
 *   post     (inv.voucher.post, draft) — no
 *            body. Every line → a movement +
 *            an entry, all or nothing. A
 *            failing line says which (line_no)
 *   cancel   (inv.voucher.create, draft)
 *            { reason } — nothing ever moved
 *   reverse  (inv.voucher.reverse, posted)
 *            { reason } — reverse movements +
 *            entries for every line. Reversing
 *            a stock-in fails if the stock was
 *            already used (INSUFFICIENT_STOCK)
 *
 * Mounted per opening.
 */
export function VoucherActionDialog({
  voucher,
  action,
  onOpenChange,
  onLineError,
}: {
  voucher: Voucher;
  action: VoucherAction;
  onOpenChange: (open: boolean) => void;

  /*
   * The line the server blamed (post /
   * reverse), to mark it.
   */
  onLineError: (lineNo: number, message: string) => void;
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
    useVoucherAction(
      voucher.id,
    );

  const [
    reason,
    setReason,
  ] =
    useState("");

  const needsReason =
    action !== "post" &&
    action !== "submit";

  const trimmed =
    reason.trim();

  const valid =
    !needsReason ||
    (trimmed.length >= VOUCHER_REASON_MIN &&
      trimmed.length <= VOUCHER_REASON_MAX);

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        `vouchers.actions.${action}.title`,
        {
          number: voucher.number,
        },
      )}
      description={t(
        `vouchers.actions.${action}.description.${voucher.direction}`,
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        `vouchers.actions.${action}.confirm`,
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant={
        action === "post" ||
        action === "submit"
          ? "primary"
          : "destructive"
      }
      confirmDisabled={!valid}
      onConfirm={async () => {
        await run.mutateAsync({
          action,
          reason:
            needsReason
              ? trimmed
              : undefined,
        });

        toast.success(
          t(
            `vouchers.actions.${action}.success`,
            {
              number: voucher.number,
            },
          ),
        );
      }}
      onConfirmError={(error) => {
        const mapped =
          mapServerError(
            error,
          );

        const shortfall =
          availableShortfall(
            error,
          );

        const message =
          shortfall
            ? t("vouchers.reservedShortfall", {
                available: shortfall.available,
                requested: shortfall.requested,
                reserved: shortfall.reserved,
                onHand: shortfall.onHand,
              })
            : tErrors(
                mapped.alert?.messageKey ??
                  "server.GENERIC",
                mapped.alert?.values,
              );

        const lineNo =
          voucherErrorLine(error);

        if (lineNo) {
          onLineError(
            lineNo,
            message,
          );
        }

        toast.error(
          lineNo
            ? t("vouchers.lineError", {
                line: lineNo,
                message,
              })
            : message,
        );
      }}
    >
      {action === "reverse" &&
        voucher.direction === "in" && (
          <InfoBanner
            tone="warning"
            icon={<TriangleAlert />}
            title={t(
              "vouchers.actions.reverse.inWarning",
            )}
          />
        )}

      {needsReason && (
        <FormField
          id="voucher-action-reason"
          label={t(
            "vouchers.actions.reason",
          )}
          required
          description={t(
            "vouchers.actions.reasonHint",
          )}
        >
          <Textarea
            id="voucher-action-reason"
            rows={2}
            maxLength={VOUCHER_REASON_MAX}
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
