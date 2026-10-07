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
  REASON_MAX,
  REASON_MIN,
} from "../batch-logic";

import {
  useBlockBatch,
  useUnblockBatch,
} from "../batches.queries";

import type {
  BatchDetail,
} from "../batches.types";

const QUICK_REASONS = [
  "quality",
  "recall",
  "damaged",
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
 * BLOCK A BATCH
 * ==========================================
 *
 * POST /inventory/batches/:id/block
 * { reason } — inv.batch.block (Batches
 * v1.2 §5). Reason 3–500 letters; quick
 * reasons fill it in one tap.
 *
 * While blocked, FEFO never takes it; it can
 * still be wasted on purpose.
 */
export function BlockBatchDialog({
  batch,
  onOpenChange,
}: {
  batch: BatchDetail;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const block =
    useBlockBatch(batch.id);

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
    trimmed.length >= REASON_MIN &&
    trimmed.length <= REASON_MAX;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("batches.block.title", {
        batch: batch.batchNo,
      })}
      description={t(
        "batches.block.description",
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "batches.block.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmDisabled={!valid}
      onConfirm={async () => {
        await block.mutateAsync(
          trimmed,
        );

        toast.success(
          t("batches.block.success", {
            batch: batch.batchNo,
          }),
        );
      }}
      onConfirmError={showError}
    >
      <div className="space-y-3">
        <FormField
          id="block-reason"
          label={t("batches.block.reason")}
          required
          description={t(
            "batches.block.reasonHint",
          )}
        >
          <Textarea
            id="block-reason"
            rows={2}
            maxLength={REASON_MAX}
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
                  `batches.block.quick.${key}`,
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
 * POST /inventory/batches/:id/unblock (no
 * body) — inv.batch.block. FEFO can take it
 * again right away (unless it expired).
 */
export function UnblockBatchDialog({
  batch,
  onOpenChange,
}: {
  batch: BatchDetail;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const unblock =
    useUnblockBatch(batch.id);

  const showError =
    useShowError();

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("batches.unblock.title", {
        batch: batch.batchNo,
      })}
      description={t(
        "batches.unblock.description",
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "batches.unblock.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      onConfirm={async () => {
        await unblock.mutateAsync();

        toast.success(
          t("batches.unblock.success", {
            batch: batch.batchNo,
          }),
        );
      }}
      onConfirmError={showError}
    >
      {batch.blockedReason && (
        <p className="rounded-input border border-border bg-surface-muted px-3 py-2 type-body-sm text-fg">
          {t("batches.unblock.reasonWas", {
            reason:
              batch.blockedReason,
          })}
        </p>
      )}
    </ConfirmDialog>
  );
}
