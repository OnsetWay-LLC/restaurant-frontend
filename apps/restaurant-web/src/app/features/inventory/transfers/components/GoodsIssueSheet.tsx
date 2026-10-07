import {
  useState,
} from "react";

import {
  Truck,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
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
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  issueDefaults,
  shipmentToForm,
  toGoodsIssueRequest,
  TRANSFER_NOTES_MAX,
  validateIssue,
  type IssueLineValues,
  type LineErrors,
  type ShipmentFormValues,
} from "../transfer-logic";

import {
  useIssueGoods,
} from "../transfers.queries";

import type {
  Transfer,
} from "../transfers.types";

import {
  ShipmentFields,
} from "./ShipmentFields";

import {
  useSheetSubmit,
} from "./use-sheet-submit";

/*
 * ==========================================
 * GOODS ISSUE (GIV)
 * ==========================================
 *
 * POST /transfers/requests/:id/goods-issue
 * (trf.goods_issue.create, source branch,
 * approved → in_transit)
 *
 * Every line goes out in full (the approved
 * quantity, base unit) unless changed here:
 * less needs a reason ("not enough on the
 * shelf"), 0 = didn't go. Batches by FEFO or
 * the one on the line. + who carries it and
 * when it should arrive.
 *
 * Stock leaves the source into "Goods in
 * transit" with its entry.
 *
 * Mounted per opening.
 */
export function GoodsIssueSheet({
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

  const issue =
    useIssueGoods(
      transfer.id,
    );

  const [
    lines,
    setLines,
  ] =
    useState<IssueLineValues[]>(
      () => issueDefaults(transfer.lines),
    );

  const [
    shipment,
    setShipment,
  ] =
    useState<ShipmentFormValues>(
      () => shipmentToForm(transfer),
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
    (lineId: string, patch: Partial<IssueLineValues>) => {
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
          validateIssue(
            transfer.lines,
            lines,
          );

        setErrors(found);

        if (Object.keys(found).length > 0) {
          return;
        }

        await issue.mutateAsync(
          toGoodsIssueRequest(
            transfer.lines,
            lines,
            shipment,
            notes,
          ),
        );

        toast.success(
          t("transfers.issue.success", {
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
      title={t("transfers.issue.title")}
      description={t(
        "transfers.issue.description",
        {
          from: transfer.sourceWarehouseName,
        },
      )}
      submitLabel={t(
        "transfers.issue.submit",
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

      <ul className="divide-y divide-table-divider overflow-hidden rounded-card border border-border">
        {transfer.lines.map(
          (line) => {
            const value =
              lines.find(
                (entry) =>
                  entry.lineId ===
                  line.id,
              );

            const qty =
              Number(value?.qty);

            const short =
              Number.isFinite(qty) &&
              qty <
                Number(line.requestedQty) -
                  0.00001;

            const unit =
              lookups.unitShort(
                line.baseUomId,
              );

            const error =
              errors[line.id];

            return (
              <li
                key={line.id}
                className="grid gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,9rem)] sm:items-start"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate font-semibold text-fg">
                    {line.itemName}
                  </p>
                  <p className="type-caption text-fg-secondary">
                    {t("transfers.issue.approved", {
                      qty: lookups.qtyWithUnit(
                        line.requestedQty,
                        line.baseUomId,
                      ),
                    })}
                    {line.batchNo && (
                      <>
                        {" · "}
                        {t("vouchers.detail.batch")}{" "}
                        <span
                          dir="ltr"
                          className="font-mono"
                        >
                          {line.batchNo}
                        </span>
                      </>
                    )}
                  </p>
                  {short && (
                    <FormField
                      id={`issue-${line.id}-reason`}
                      label={t("transfers.issue.shortReason")}
                      required
                    >
                      <Input
                        id={`issue-${line.id}-reason`}
                        maxLength={TRANSFER_NOTES_MAX}
                        value={
                          value?.shortReason ??
                          ""
                        }
                        placeholder={t(
                          "transfers.issue.shortReasonPlaceholder",
                        )}
                        isInvalid={Boolean(error)}
                        onChange={(event) =>
                          setLine(
                            line.id,
                            {
                              shortReason:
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
                </div>
                <FormField
                  id={`issue-${line.id}-qty`}
                  label={t("transfers.issue.sent", {
                    unit,
                  })}
                >
                  <Input
                    id={`issue-${line.id}-qty`}
                    inputMode="decimal"
                    autoComplete="off"
                    dir="ltr"
                    className="font-semibold tabular-nums"
                    isInvalid={Boolean(error)}
                    value={
                      value?.qty ??
                      ""
                    }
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
              </li>
            );
          },
        )}
      </ul>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 type-label text-fg">
          <Truck
            aria-hidden="true"
            className="size-4 text-brand-primary"
          />
          {t("transfers.shipment.title")}
        </h3>
        <ShipmentFields
          idPrefix="issue-shipment"
          values={shipment}
          onChange={(next) => {
            setDirty(true);
            setShipment(next);
          }}
        />
      </section>

      <FormField
        id="issue-notes"
        label={t("transfers.fields.notes")}
      >
        <Textarea
          id="issue-notes"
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
