import {
  useEffect,
  useMemo,
} from "react";

import {
  RefreshCw,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import {
  Controller,
  useWatch,
  type UseFormReturn,
} from "react-hook-form";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  IconButton,
  Input,
  SegmentedControl,
  Select,
} from "@onsetway/ui";

import {
  formatDay,
  todayDay,
} from "../../../../lib/calendar-day";

import {
  fromUnits,
  MONEY_SCALE,
  toUnits,
  useMoney,
} from "../../../../lib/money";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  suggestBatchNo,
} from "../../batches/batch-logic";

import {
  useBatchesFor,
} from "../../batches/batches.queries";

import {
  isolate,
} from "../../inventory-format";

import {
  INV,
} from "../../inventory-permissions";

import {
  ItemPicker,
} from "../../items/components/ItemPicker";

import {
  useItem,
} from "../../items/items.queries";

import {
  useDefaultLocations,
} from "../../locations/locations.queries";

import type {
  Location,
} from "../../locations/locations.types";

import type {
  KnownItem,
} from "../../stock/stock.types";

import {
  useItemUnitOptions,
} from "../../uom/use-item-unit-options";

import type {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  effectiveLineBatchMode,
  type VoucherFormValues,
  type VoucherLineRules,
  type VoucherLineValues,
} from "../voucher-logic";

/*
 * ==========================================
 * ONE VOUCHER LINE
 * ==========================================
 *
 * Fields follow the type's effect (§5.4,
 * voucherLineRules):
 *
 *   item · quantity · unit · shelf
 *   batch:
 *     out              automatic (nearest
 *                      expiry) or one batch
 *     purchase/opening new batch: number
 *                      (suggested) + expiry
 *     in adjustment    existing batch OR new
 *   unit cost: in only (required on purchase
 *     / opening) + the line total
 *   note
 *
 * The shelf starts on the item's default
 * shelf in that warehouse. A server error
 * about this line (line_no) paints the card
 * red with the message.
 */
export function VoucherLineCard({
  form,
  index,
  rules,
  warehouseId,
  shelves,
  picked,
  onPick,
  onRemove,
  canRemove,
  serverError,
  lookups,
}: {
  form: UseFormReturn<VoucherFormValues>;
  index: number;
  rules: VoucherLineRules;
  warehouseId: string;
  shelves: readonly Location[];
  picked: KnownItem | null;
  onPick: (item: KnownItem | null) => void;
  onRemove: () => void;
  canRemove: boolean;
  serverError: string | null;
  lookups: ReturnType<typeof useInventoryLookups>;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const money =
    useMoney();

  const canViewBatches =
    useCan(INV.batchView);

  const canViewWarehouses =
    useCan(INV.warehouseView);

  const line =
    useWatch({
      control:
        form.control,
      name: `lines.${index}`,
    });

  const errors =
    form.formState.errors.lines?.[index];

  /*
   * ---------- the item ----------
   */
  const known =
    line.itemId
      ? (picked?.id === line.itemId
          ? picked
          : lookups.itemById.get(
              line.itemId,
            ))
      : undefined;

  const itemQuery =
    useItem(
      line.itemId || null,
      lookups.canListItems &&
        Boolean(line.itemId) &&
        !known,
    );

  const item: KnownItem | null =
    known ??
    (itemQuery.data
      ? {
          id: itemQuery.data.id,
          name: itemQuery.data.name,
          sku: itemQuery.data.sku,
          baseUomId:
            itemQuery.data.baseUomId,
          status:
            itemQuery.data.status,
        }
      : null);

  const {
    options: unitOptions,
  } =
    useItemUnitOptions(
      item,
      lookups,
    );

  /*
   * ---------- default shelf ----------
   */
  const defaultsQuery =
    useDefaultLocations(
      item?.id ?? null,
      canViewWarehouses &&
        rules.shelfRequired,
    );

  const defaultShelf =
    defaultsQuery.data?.find(
      (entry) =>
        entry.warehouseId ===
        warehouseId,
    ) ?? null;

  useEffect(() => {
    if (
      rules.shelfRequired &&
      defaultShelf &&
      !form.getValues(
        `lines.${index}.locationId`,
      )
    ) {
      form.setValue(
        `lines.${index}.locationId`,
        defaultShelf.locationId,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultShelf?.locationId, rules.shelfRequired]);

  /*
   * ---------- batches ----------
   */
  const batchMode =
    effectiveLineBatchMode(
      rules.batch,
      line.batchMode,
    );

  const batchesQuery =
    useBatchesFor(
      item?.id ?? null,
      warehouseId || null,
      canViewBatches &&
        (rules.batch === "existingOptional" ||
          batchMode === "existing"),
    );

  const batchOptions =
    useMemo(
      () =>
        (batchesQuery.data?.items ?? [])
          .filter(
            (batch) =>
              Number(batch.qtyOnHand) > 0 ||
              batch.batchId ===
                line.batchId,
          )
          .map((batch) => ({
            value: batch.batchId,
            label: [
              batch.batchNo,
              formatDay(
                batch.expiryDate,
                lookups.locale,
              ),
              lookups.qtyWithUnit(
                batch.qtyOnHand,
                item?.baseUomId,
              ),
            ]
              .map(isolate)
              .join(" · "),
          })),
      [batchesQuery.data, line.batchId, lookups, item?.baseUomId],
    );

  /*
   * A suggested batch number on new-batch
   * lines (people can keep it or type the
   * supplier's).
   */
  useEffect(() => {
    if (
      batchMode === "new" &&
      !form.getValues(
        `lines.${index}.batchNo`,
      )
    ) {
      form.setValue(
        `lines.${index}.batchNo`,
        suggestBatchNo(
          todayDay(),
        ),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchMode]);

  /*
   * ---------- cost ----------
   */
  const lineTotal =
    useMemo(
      () => {
        const qty =
          toUnits(line.qty);

        const cost =
          toUnits(line.unitCost);

        return qty === null ||
          cost === null
          ? null
          : fromUnits(
              (qty * cost) /
                MONEY_SCALE,
            );
      },
      [line.qty, line.unitCost],
    );

  const unitShort =
    line.uomId
      ? lookups.unitShort(
          line.uomId,
        )
      : "";

  const field =
    <TName extends keyof VoucherLineValues>(name: TName) =>
      `lines.${index}.${name}` as `lines.${number}.${TName}`;

  return (
    <li
      className={`
        space-y-4
        rounded-card
        border
        bg-surface
        p-4
        shadow-xs
        dark:shadow-none
        ${
          serverError
            ? "border-danger/50 ring-1 ring-danger/30"
            : "border-border"
        }
      `}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex size-7 items-center justify-center rounded-full bg-brand-soft type-caption font-bold tabular-nums text-brand-primary">
          {index + 1}
        </span>
        {canRemove && (
          <IconButton
            variant="ghost"
            size="sm"
            icon={<Trash2 />}
            aria-label={t(
              "vouchers.form.removeLine",
              {
                line: index + 1,
              },
            )}
            onClick={onRemove}
          />
        )}
      </div>

      {serverError && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-input border border-danger/30 bg-danger/10 px-3 py-2 type-body-sm text-danger"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          {serverError}
        </p>
      )}

      <Controller
        control={form.control}
        name={`lines.${index}.itemId`}
        render={({ field: itemField }) => (
          <FormField
            id={`line-${index}-item`}
            label={t("movements.form.item")}
            required
            error={fieldErrorText(
              errors?.itemId,
              t,
            )}
          >
            <ItemPicker
              id={`line-${index}-item`}
              value={itemField.value}
              selected={item}
              onSelect={(next) => {
                onPick(next);
                itemField.onChange(
                  next?.id ?? "",
                );
                form.setValue(
                  field("uomId"),
                  next?.baseUomId ?? "",
                );
                form.setValue(
                  field("batchId"),
                  "",
                );
                form.setValue(
                  field("locationId"),
                  "",
                );
              }}
              onBlur={itemField.onBlur}
              isInvalid={Boolean(
                errors?.itemId,
              )}
              placeholder={t(
                "movements.form.itemPlaceholder",
              )}
            />
          </FormField>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <FormField
          id={`line-${index}-qty`}
          label={t("movements.form.qty")}
          required
          error={fieldErrorText(
            errors?.qty,
            t,
          )}
        >
          <Input
            id={`line-${index}-qty`}
            inputMode="decimal"
            dir="ltr"
            autoComplete="off"
            placeholder="0"
            className="font-semibold tabular-nums"
            isInvalid={Boolean(
              errors?.qty,
            )}
            {...form.register(
              `lines.${index}.qty`,
            )}
          />
        </FormField>

        <Controller
          control={form.control}
          name={`lines.${index}.uomId`}
          render={({ field: unitField }) => (
            <FormField
              id={`line-${index}-unit`}
              label={t("movements.form.unit")}
              required
              error={fieldErrorText(
                errors?.uomId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "movements.form.unit",
                )}
                dir={i18n.dir()}
                disabled={!item}
                value={
                  unitField.value ||
                  undefined
                }
                onValueChange={(next) => {
                  if (next) {
                    unitField.onChange(next);
                  }
                }}
                placeholder={t(
                  "movements.form.unitPlaceholder",
                )}
                isInvalid={Boolean(
                  errors?.uomId,
                )}
                options={unitOptions}
              />
            </FormField>
          )}
        />

        <Controller
          control={form.control}
          name={`lines.${index}.locationId`}
          render={({ field: shelfField }) => (
            <FormField
              id={`line-${index}-shelf`}
              label={t(
                "movements.form.shelf.label",
              )}
              required={
                rules.shelfRequired &&
                !defaultShelf
              }
              error={fieldErrorText(
                errors?.locationId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "movements.form.shelf.label",
                )}
                dir={i18n.dir()}
                disabled={!warehouseId}
                value={
                  shelfField.value ||
                  (rules.shelfRequired
                    ? undefined
                    : "all")
                }
                onValueChange={(next) => {
                  if (next) {
                    shelfField.onChange(
                      next === "all"
                        ? ""
                        : next,
                    );
                  }
                }}
                placeholder={t(
                  "movements.form.shelf.placeholder",
                )}
                options={[
                  ...(rules.shelfRequired
                    ? []
                    : [
                        {
                          value: "all",
                          label: t(
                            "movements.form.shelf.all",
                          ),
                        },
                      ]),
                  ...shelves.map(
                    (shelf) => ({
                      value: shelf.id,
                      label:
                        shelf.id ===
                        defaultShelf?.locationId
                          ? t(
                              "movements.form.shelf.defaultOption",
                              {
                                name: `${shelf.code} — ${shelf.name}`,
                              },
                            )
                          : `${shelf.code} — ${shelf.name}`,
                    }),
                  ),
                ]}
              />
            </FormField>
          )}
        />
      </div>

      {/* Batch */}
      {rules.batch === "existingOrNew" && (
        <Controller
          control={form.control}
          name={`lines.${index}.batchMode`}
          render={({ field: modeField }) => (
            <SegmentedControl
              aria-label={t(
                "vouchers.form.batchMode",
              )}
              dir={i18n.dir()}
              size="sm"
              value={
                modeField.value === "existing"
                  ? "existing"
                  : "new"
              }
              onValueChange={
                modeField.onChange
              }
              options={[
                {
                  value: "existing",
                  label: t(
                    "vouchers.form.existingBatch",
                  ),
                },
                {
                  value: "new",
                  label: t(
                    "vouchers.form.newBatch",
                  ),
                },
              ]}
            />
          )}
        />
      )}

      {(rules.batch === "existingOptional" ||
        batchMode === "existing") && (
        <Controller
          control={form.control}
          name={`lines.${index}.batchId`}
          render={({ field: batchField }) => (
            <FormField
              id={`line-${index}-batch`}
              label={t("vouchers.form.batch")}
              required={
                rules.batch === "existingOrNew"
              }
              description={
                rules.batch === "existingOptional"
                  ? t("vouchers.form.batchAutoHint")
                  : undefined
              }
              error={fieldErrorText(
                errors?.batchId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "vouchers.form.batch",
                )}
                dir={i18n.dir()}
                disabled={
                  !item ||
                  !warehouseId ||
                  !canViewBatches
                }
                value={
                  batchField.value ||
                  (rules.batch === "existingOptional"
                    ? "auto"
                    : undefined)
                }
                onValueChange={(next) => {
                  if (!next) {
                    return;
                  }

                  batchField.onChange(
                    next === "auto"
                      ? ""
                      : next,
                  );
                  form.setValue(
                    field("batchMode"),
                    next === "auto"
                      ? "auto"
                      : "existing",
                  );
                }}
                placeholder={t(
                  "vouchers.form.pickBatch",
                )}
                options={[
                  ...(rules.batch === "existingOptional"
                    ? [
                        {
                          value: "auto",
                          label: t(
                            "relocation.batchAuto",
                          ),
                        },
                      ]
                    : []),
                  ...batchOptions,
                ]}
              />
            </FormField>
          )}
        />
      )}

      {batchMode === "new" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            id={`line-${index}-batch-no`}
            label={t("vouchers.form.batchNo")}
            required
            error={fieldErrorText(
              errors?.batchNo,
              t,
            )}
          >
            <div className="flex gap-2">
              <Input
                id={`line-${index}-batch-no`}
                dir="ltr"
                autoComplete="off"
                className="font-mono"
                isInvalid={Boolean(
                  errors?.batchNo,
                )}
                {...form.register(
                  `lines.${index}.batchNo`,
                )}
              />
              <IconButton
                variant="outline"
                icon={<RefreshCw />}
                aria-label={t(
                  "vouchers.form.newBatchNo",
                )}
                onClick={() =>
                  form.setValue(
                    field("batchNo"),
                    suggestBatchNo(
                      todayDay(),
                    ),
                    {
                      shouldDirty: true,
                    },
                  )
                }
              />
            </div>
          </FormField>

          <FormField
            id={`line-${index}-expiry`}
            label={t("vouchers.form.expiry")}
            required
            error={fieldErrorText(
              errors?.expiryDate,
              t,
            )}
          >
            <Input
              id={`line-${index}-expiry`}
              type="date"
              min={todayDay()}
              isInvalid={Boolean(
                errors?.expiryDate,
              )}
              {...form.register(
                `lines.${index}.expiryDate`,
              )}
            />
          </FormField>
        </div>
      )}

      {/* Cost (stock in only) */}
      {rules.cost !== "forbidden" && (
        <div className="grid gap-3 sm:grid-cols-[1fr_minmax(0,12rem)] sm:items-start">
          <FormField
            id={`line-${index}-cost`}
            label={
              unitShort
                ? t("movements.cost.unitCost", {
                    unit: unitShort,
                  })
                : t("movements.cost.unitCostGeneric")
            }
            required={
              rules.cost === "required"
            }
            description={
              rules.cost === "optional"
                ? t("vouchers.form.costOptional")
                : undefined
            }
            error={fieldErrorText(
              errors?.unitCost,
              t,
            )}
          >
            <Input
              id={`line-${index}-cost`}
              inputMode="decimal"
              dir="ltr"
              autoComplete="off"
              placeholder="0.00"
              className="tabular-nums"
              isInvalid={Boolean(
                errors?.unitCost,
              )}
              {...form.register(
                `lines.${index}.unitCost`,
              )}
            />
          </FormField>

          <div
            aria-live="polite"
            className="rounded-card border border-border bg-surface-muted/60 px-3 py-2 sm:mt-7"
          >
            <p className="type-caption text-fg-muted">
              {t("movements.cost.total")}
            </p>
            <p className="font-bold tabular-nums text-fg">
              {lineTotal
                ? money.format(
                    lineTotal,
                  )
                : "—"}
            </p>
          </div>
        </div>
      )}

      <FormField
        id={`line-${index}-notes`}
        label={t("vouchers.form.lineNote")}
        error={fieldErrorText(
          errors?.notes,
          t,
        )}
      >
        <Input
          id={`line-${index}-notes`}
          autoComplete="off"
          maxLength={500}
          {...form.register(
            `lines.${index}.notes`,
          )}
        />
      </FormField>
    </li>
  );
}
