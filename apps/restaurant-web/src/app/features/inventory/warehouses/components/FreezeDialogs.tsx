import {
  useState,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ChoiceChip,
  ConfirmDialog,
  FormField,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  useFreezeWarehouse,
  useUnfreezeWarehouse,
} from "../warehouses.queries";

import type {
  Warehouse,
} from "../warehouses.types";

const QUICK_REASONS = [
  "count",
  "maintenance",
  "audit",
] as const;

function useShowError() {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  return (error: unknown) => {
    const mapped =
      mapServerError(
        error,
      );

    toast.error(
      t(
        mapped.alert?.messageKey ??
          "server.GENERIC",
        mapped.alert?.values,
      ),
    );
  };
}

/*
 * ==========================================
 * FREEZE A WAREHOUSE
 * ==========================================
 *
 * POST /inventory/warehouses/:id/freeze
 * { reason } — inv.warehouse.freeze (§6)
 *
 * While frozen nothing goes in or out (the
 * SRS: during a stock count). The reason is
 * required so everyone knows why; quick
 * reasons fill it in one tap.
 * Mounted per opening (fresh state).
 */
export function FreezeWarehouseDialog({
  warehouse,
  onOpenChange,
}: {
  warehouse: Warehouse;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const freeze =
    useFreezeWarehouse(
      warehouse.id,
    );

  const showError =
    useShowError();

  const [
    reason,
    setReason,
  ] =
    useState("");

  const trimmed =
    reason.trim();

  const valid =
    trimmed.length >= 3 &&
    trimmed.length <= 255;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        "warehouses.freeze.title",
        {
          name: warehouse.name,
        },
      )}
      description={t(
        "warehouses.freeze.description",
      )}
      cancelLabel={t(
        "common.cancel",
      )}
      confirmLabel={t(
        "warehouses.freeze.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      confirmDisabled={!valid}
      onConfirm={async () => {
        await freeze.mutateAsync(
          trimmed,
        );

        toast.success(
          t("warehouses.freeze.success", {
            name: warehouse.name,
          }),
        );
      }}
      onConfirmError={showError}
    >
      <div className="space-y-3">
        <FormField
          id="freeze-reason"
          label={t(
            "warehouses.freeze.reason",
          )}
          required
          description={t(
            "warehouses.freeze.reasonHint",
          )}
        >
          <Textarea
            id="freeze-reason"
            rows={2}
            maxLength={255}
            value={reason}
            autoFocus
            onChange={(event) =>
              setReason(
                event.target.value,
              )
            }
          />
        </FormField>

        <div className="flex flex-wrap gap-2">
          {QUICK_REASONS.map(
            (key) => {
              const text =
                t(
                  `warehouses.freeze.quick.${key}`,
                );

              return (
                <ChoiceChip
                  key={key}
                  selected={
                    trimmed === text
                  }
                  onClick={() =>
                    setReason(text)
                  }
                >
                  {text}
                </ChoiceChip>
              );
            },
          )}
        </div>
      </div>
    </ConfirmDialog>
  );
}

/*
 * POST /inventory/warehouses/:id/unfreeze
 * (no body) — inv.warehouse.freeze (§7).
 * Stock can move again right away.
 */
export function UnfreezeWarehouseDialog({
  warehouse,
  onOpenChange,
}: {
  warehouse: Warehouse;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const unfreeze =
    useUnfreezeWarehouse(
      warehouse.id,
    );

  const showError =
    useShowError();

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        "warehouses.unfreeze.title",
        {
          name: warehouse.name,
        },
      )}
      description={t(
        "warehouses.unfreeze.description",
      )}
      cancelLabel={t(
        "common.cancel",
      )}
      confirmLabel={t(
        "warehouses.unfreeze.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      onConfirm={async () => {
        await unfreeze.mutateAsync();

        toast.success(
          t("warehouses.unfreeze.success", {
            name: warehouse.name,
          }),
        );
      }}
      onConfirmError={showError}
    >
      {warehouse.frozenReason && (
        <p className="rounded-input border border-info/25 bg-info/10 px-3 py-2 type-body-sm text-fg">
          {t("warehouses.unfreeze.reasonWas", {
            reason:
              warehouse.frozenReason,
          })}
        </p>
      )}
    </ConfirmDialog>
  );
}
