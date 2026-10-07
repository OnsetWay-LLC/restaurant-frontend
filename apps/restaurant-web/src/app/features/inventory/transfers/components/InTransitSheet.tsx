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
  inTransitDefaults,
  toReturnRequest,
  toVarianceRequest,
  TRANSFER_NOTES_MAX,
  validateInTransit,
  type InTransitLineValues,
  type LineErrors,
} from "../transfer-logic";

import {
  useReturnToSource,
  useWriteOffVariance,
} from "../transfers.queries";

import {
  VARIANCE_TYPES,
  type Transfer,
  type VarianceType,
} from "../transfers.types";

import {
  useSheetSubmit,
} from "./use-sheet-submit";

/*
 * ==========================================
 * RETURN TO SOURCE (RTV) / WRITE OFF (WOF)
 * ==========================================
 *
 * Both take stock that is still in transit
 * (qty ≤ in_transit_qty), e.g. what the
 * destination rejected.
 *
 * return    POST …/returns (trf.return_in_transit.create)
 *           back to the source: shelf there
 *           (else the line's / default one) +
 *           a reason
 * writeOff  POST …/variances (trf.variance.classify)
 *           lost on the way: kind (damage,
 *           theft, count error, expiry, lost,
 *           other) + note → waste expense
 *
 * Mounted per opening.
 */
export function InTransitSheet({
  transfer,
  mode,
  onOpenChange,
}: {
  transfer: Transfer;
  mode: "return" | "writeOff";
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

  const returnStock =
    useReturnToSource(
      transfer.id,
    );

  const writeOff =
    useWriteOffVariance(
      transfer.id,
    );

  const shelvesQuery =
    useLocations(
      transfer.sourceWarehouseId,
      {
        enabled:
          mode === "return",
      },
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
    useState<InTransitLineValues[]>(
      () => inTransitDefaults(transfer.lines, mode),
    );

  const [
    reason,
    setReason,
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
    (lineId: string, patch: Partial<InTransitLineValues>) => {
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
          validateInTransit(
            transfer.lines,
            lines,
            mode,
          );

        setErrors(found);

        if (Object.keys(found).length > 0) {
          return;
        }

        if (mode === "return") {
          await returnStock.mutateAsync(
            toReturnRequest(
              lines,
              reason,
            ),
          );
        } else {
          await writeOff.mutateAsync(
            toVarianceRequest(
              lines,
            ),
          );
        }

        toast.success(
          t(`transfers.${mode}.success`, {
            number: isolate(
              transfer.number,
            ),
          }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t(`transfers.${mode}.title`)}
      description={t(
        `transfers.${mode}.description`,
        {
          from: transfer.sourceWarehouseName,
        },
      )}
      submitLabel={t(
        `transfers.${mode}.submit`,
      )}
      submitVariant={
        mode === "writeOff"
          ? "destructive"
          : "primary"
      }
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
                    {t("transfers.inTransit.onTheWay", {
                      qty: lookups.qtyWithUnit(
                        line.inTransitQty,
                        line.baseUomId,
                      ),
                    })}
                    {Number(line.rejectedPendingQty) > 0 && (
                      <>
                        {" · "}
                        <span className="text-warning">
                          {t("transfers.inTransit.rejectedPending", {
                            qty: lookups.qtyWithUnit(
                              line.rejectedPendingQty,
                              line.baseUomId,
                            ),
                          })}
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField
                    id={`${mode}-${line.id}-qty`}
                    label={t("transfers.inTransit.qty", {
                      unit,
                    })}
                  >
                    <Input
                      id={`${mode}-${line.id}-qty`}
                      inputMode="decimal"
                      autoComplete="off"
                      dir="ltr"
                      placeholder="0"
                      className="font-semibold tabular-nums"
                      isInvalid={Boolean(error)}
                      value={value.qty}
                      onChange={(event) =>
                        setLine(
                          line.id,
                          {
                            qty: event.target.value,
                          },
                        )
                      }
                    />
                  </FormField>

                  {mode === "return" ? (
                    <FormField
                      id={`return-${line.id}-shelf`}
                      label={t("transfers.return.shelf")}
                    >
                      <Select
                        aria-label={t(
                          "transfers.return.shelf",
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
                        options={[
                          {
                            value: "default",
                            label: t(
                              "transfers.return.defaultShelf",
                            ),
                          },
                          ...shelves.map(
                            (shelf) => ({
                              value: shelf.id,
                              label: `${shelf.code} — ${shelf.name}`,
                            }),
                          ),
                        ]}
                      />
                    </FormField>
                  ) : (
                    <FormField
                      id={`writeoff-${line.id}-type`}
                      label={t("transfers.writeOff.type")}
                      required={
                        Number(value.qty) > 0
                      }
                    >
                      <Select
                        aria-label={t(
                          "transfers.writeOff.type",
                        )}
                        dir={i18n.dir()}
                        value={
                          value.varianceType ||
                          undefined
                        }
                        placeholder={t(
                          "transfers.writeOff.typePlaceholder",
                        )}
                        isInvalid={
                          error ===
                          "transfers.writeOff.typeRequired"
                        }
                        onValueChange={(next) =>
                          setLine(
                            line.id,
                            {
                              varianceType:
                                (next ?? "") as VarianceType | "",
                            },
                          )
                        }
                        options={VARIANCE_TYPES.map(
                          (type) => ({
                            value: type,
                            label: t(
                              `transfers.varianceTypes.${type}`,
                            ),
                          }),
                        )}
                      />
                    </FormField>
                  )}
                </div>

                {mode === "writeOff" && (
                  <FormField
                    id={`writeoff-${line.id}-notes`}
                    label={t("transfers.writeOff.notes")}
                  >
                    <Input
                      id={`writeoff-${line.id}-notes`}
                      maxLength={TRANSFER_NOTES_MAX}
                      value={value.notes}
                      onChange={(event) =>
                        setLine(
                          line.id,
                          {
                            notes:
                              event.target.value,
                          },
                        )
                      }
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

      {mode === "return" && (
        <FormField
          id="return-reason"
          label={t("transfers.return.reason")}
        >
          <Textarea
            id="return-reason"
            rows={2}
            maxLength={TRANSFER_NOTES_MAX}
            value={reason}
            placeholder={t(
              "transfers.return.reasonPlaceholder",
            )}
            onChange={(event) => {
              setDirty(true);
              setReason(
                event.target.value,
              );
            }}
          />
        </FormField>
      )}
    </FormSheet>
  );
}
