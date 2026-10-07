import {
  useState,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  BLACKLIST_REASON_MAX,
  BLACKLIST_REASON_MIN,
  statusPatch,
  type SupplierStatusAction,
} from "../supplier-logic";

import {
  useUpdateSupplier,
} from "../suppliers.queries";

import type {
  Supplier,
} from "../suppliers.types";

/*
 * ==========================================
 * STOP / REACTIVATE / BLACKLIST A SUPPLIER
 * ==========================================
 *
 * PATCH /purchasing/suppliers/:id
 * (pur.supplier.update)
 *
 *   stop        { status: "inactive" }
 *               — can't be picked on new
 *               receipts (SUPPLIER_INACTIVE)
 *   reactivate  { status: "active" }
 *   blacklist   { status: "blacklisted",
 *               blacklist_reason } — the reason
 *               is required and shown to
 *               whoever tries to receive from
 *               it (SUPPLIER_BLACKLISTED)
 *
 * No delete: history and the account stay.
 * Mounted per opening.
 */
export function SupplierStatusDialog({
  supplier,
  action,
  onOpenChange,
}: {
  supplier: Supplier;
  action: SupplierStatusAction;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const update =
    useUpdateSupplier(
      supplier.id,
    );

  const [
    reason,
    setReason,
  ] =
    useState("");

  const blacklist =
    action ===
    "blacklist";

  const trimmed =
    reason.trim();

  const valid =
    !blacklist ||
    (trimmed.length >= BLACKLIST_REASON_MIN &&
      trimmed.length <= BLACKLIST_REASON_MAX);

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        `suppliers.statusActions.${action}.title`,
        {
          name: supplier.name,
        },
      )}
      description={t(
        `suppliers.statusActions.${action}.description`,
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        `suppliers.statusActions.${action}.confirm`,
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant={
        action === "activate"
          ? "primary"
          : "destructive"
      }
      confirmDisabled={!valid}
      onConfirm={async () => {
        await update.mutateAsync(
          statusPatch(
            action,
            trimmed,
          ),
        );

        toast.success(
          t(
            `suppliers.statusActions.${action}.success`,
            {
              name: supplier.name,
            },
          ),
        );
      }}
      onConfirmError={(error) => {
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
      {blacklist && (
        <FormField
          id="supplier-blacklist-reason"
          label={t(
            "suppliers.statusActions.blacklist.reason",
          )}
          required
          description={t(
            "suppliers.statusActions.blacklist.reasonHint",
          )}
        >
          <Textarea
            id="supplier-blacklist-reason"
            rows={3}
            maxLength={BLACKLIST_REASON_MAX}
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
