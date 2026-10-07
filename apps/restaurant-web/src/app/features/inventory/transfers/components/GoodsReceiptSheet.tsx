import {
  useMemo,
  useState,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  isolate,
} from "../../inventory-format";

import {
  sortLocations,
} from "../../locations/locations-logic";

import {
  useLocations,
} from "../../locations/locations.queries";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  receiptDefaults,
  toGoodsReceiptRequest,
  TRANSFER_NOTES_MAX,
  validateReceipt,
  type LineErrors,
  type ReceiptLineValues,
} from "../transfer-logic";

import {
  useReceiveGoods,
} from "../transfers.queries";

import {
  REJECTION_REASONS,
  type RejectionReason,
  type Transfer,
} from "../transfers.types";

import {
  useSheetSubmit,
} from "./use-sheet-submit";

/*
 * ==========================================
 * GOODS RECEIPT (GRV)
 * ==========================================
 *
 * POST /transfers/requests/:id/goods-receipt
 * (trf.goods_receipt.create, destination
 * branch; in_transit; may be done several
 * times)
 *
 * Per line still awaiting (base unit):
 * - Received (starts at what is awaited)
 * - Rejected + why (damaged, expired, wrong
 *   item, quality, excess, other) — stays in
 *   transit until returned or written off
 * - Shelf at the destination (else the item's
 *   default shelf there)
 * received + rejected ≤ awaiting.
 *
 * Destination stock grows at once; when
 * nothing is left in transit the transfer
 * becomes "received".
 *
 * Mounted per opening.
 */
export function GoodsReceiptSheet({
  transfer,
  onOpenChange,
}: {
  transfer: Transfer;
  onOpenChange: (open: boolean) => void;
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

  const receive =
    useReceiveGoods(
      transfer.id,
    );

  const shelvesQuery =
    useLocations(
      transfer.destinationWarehouseId,
    );

  const shelves =
    useMemo(
      () =>
        sortLocations(
          (shelvesQuery.data ?? []).filter(
            (shelf) =>
              shelf.isActive,
          ),
          lookups.locale,
        ),
      [shelvesQuery.data, lookups.locale],
    );

  const [
    lines,
    setLines,
  ] =
    useState<ReceiptLineValues[]>(
      () => receiptDefaults(transfer.lines),
    );

  const [
    notes,
    setNotes,
  ] =
    useState("");

  const [
    errors,
    setErrors,
  ] =
    useState<LineErrors>({});

  const [
    dirty,
    setDirty,
  ] =
    useState(false);

  const {
    alert,
    isSubmitting,
    submit,
  } =
    useSheetSubmit();

  const setLine =
    (lineId: string, patch: Partial<ReceiptLineValues>) => {
      setDirty(true);
      setErrors((current) => {
        const next = {
          ...current,
        };

        delete next[lineId];
        delete next._form;

        return next;
      });
      setLines((current) =>
        current.map((entry) =>
          entry.lineId === lineId
            ? { ...entry, ...patch }
            : entry,
        ),
      );
    };

  const onSubmit =
    submit(
      async () => {
        const found =
          validateReceipt(
            transfer.lines,
            lines,
          );

        setErrors(found);

        if (Object.keys(found).length > 0) {
          return;
        }

        await receive.mutateAsync(
          toGoodsReceiptRequest(
            lines,
            notes,
          ),
        );

        toast.success(
          t("transfers.receive.success", {
            number: isolate(
              transfer.number,
            ),
          }),
        );

        onOpenChange(false);
      },
    );

  const shelfOptions = [
    {
      value: "default",
      label: t(
        "transfers.receive.defaultShelf",
      ),
    },
    ...shelves.map(
      (shelf) => ({
        value: shelf.id,
        label: `${shelf.code} — ${shelf.name}`,
      }),
    ),
  ];

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("transfers.receive.title")}
      description={t(
        "transfers.receive.description",
        {
          to: transfer.destinationWarehouseName,
        },
      )}
      submitLabel={t(
        "transfers.receive.submit",
      )}
      isSubmitting={isSubmitting}
      isDirty={dirty}
      alert={alert}
      onSubmit={onSubmit}
      size="lg"
    >
      {errors._form && (
        <p className="type-body-sm text-danger">
          {t(errors._form)}
        </p>
      )}

      <ul className="space-y-3">
        {lines.map(
          (value) => {
            const line =
              transfer.lines.find(
                (entry) =>
                  entry.id ===
                  value.lineId,
              );

            if (!line) {
              return null;
            }

            const unit =
              lookups.unitShort(
                line.baseUomId,
              );

            const error =
              errors[line.id];

            const rejecting =
              Number(value.rejected) > 0;

            return (
              <li
                key={line.id}
                className={`space-y-3 rounded-card border p-4 ${
                  error
                    ? "border-danger/50 bg-danger/5"
                    : "border-border bg-surface"
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold text-fg">
                    {line.itemName}
                  </p>
                  <p className="type-caption text-fg-secondary">
                    {t("transfers.receive.awaiting", {
                      qty: lookups.qtyWithUnit(
                        line.awaitingReceiptQty,
                        line.baseUomId,
                      ),
                    })}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <FormField
                    id={`receive-${line.id}-qty`}
                    label={t("transfers.receive.received", {
                      unit,
                    })}
                  >
                    <Input
                      id={`receive-${line.id}-qty`}
                      inputMode="decimal"
                      autoComplete="off"
                      dir="ltr"
                      className="font-semibold tabular-nums"
                      isInvalid={Boolean(error)}
                      value={value.received}
                      onChange={(event) =>
                        setLine(
                          line.id,
                          {
                            received:
                              event.target.value,
                          },
                        )
                      }
                    />
                  </FormField>
                  <FormField
                    id={`receive-${line.id}-rejected`}
                    label={t("transfers.receive.rejected", {
                      unit,
                    })}
                  >
                    <Input
                      id={`receive-${line.id}-rejected`}
                      inputMode="decimal"
                      autoComplete="off"
                      dir="ltr"
                      placeholder="0"
                      className="tabular-nums"
                      isInvalid={Boolean(error)}
                      value={value.rejected}
                      onChange={(event) =>
                        setLine(
                          line.id,
                          {
                            rejected:
                              event.target.value,
                          },
                        )
                      }
                    />
                  </FormField>
                  <FormField
                    id={`receive-${line.id}-shelf`}
                    label={t("transfers.receive.shelf")}
                  >
                    <Select
                      aria-label={t(
                        "transfers.receive.shelf",
                      )}
                      dir={i18n.dir()}
                      value={
                        value.toLocationId ||
                        "default"
                      }
                      onValueChange={(next) =>
                        setLine(
                          line.id,
                          {
                            toLocationId:
                              next === "default"
                                ? ""
                                : (next ?? ""),
                          },
                        )
                      }
                      options={shelfOptions}
                    />
                  </FormField>
                </div>

                {rejecting && (
                  <FormField
                    id={`receive-${line.id}-reason`}
                    label={t("transfers.receive.reason")}
                    required
                    description={t(
                      "transfers.receive.reasonHint",
                    )}
                  >
                    <Select
                      aria-label={t(
                        "transfers.receive.reason",
                      )}
                      dir={i18n.dir()}
                      value={
                        value.reason ||
                        undefined
                      }
                      placeholder={t(
                        "transfers.receive.reasonPlaceholder",
                      )}
                      isInvalid={
                        error ===
                        "transfers.receive.reasonRequired"
                      }
                      onValueChange={(next) =>
                        setLine(
                          line.id,
                          {
                            reason:
                              (next ?? "") as RejectionReason | "",
                          },
                        )
                      }
                      options={REJECTION_REASONS.map(
                        (reason) => ({
                          value: reason,
                          label: t(
                            `transfers.rejectionReasons.${reason}`,
                          ),
                        }),
                      )}
                    />
                  </FormField>
                )}

                {error && (
                  <p
                    role="alert"
                    className="type-caption font-medium text-danger"
                  >
                    {t(error)}
                  </p>
                )}
              </li>
            );
          },
        )}
      </ul>

      <FormField
        id="receive-notes"
        label={t("transfers.fields.notes")}
      >
        <Textarea
          id="receive-notes"
          rows={2}
          maxLength={TRANSFER_NOTES_MAX}
          value={notes}
          onChange={(event) => {
            setDirty(true);
            setNotes(
              event.target.value,
            );
          }}
        />
      </FormField>
    </FormSheet>
  );
}
