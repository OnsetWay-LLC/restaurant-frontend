import {
  CalendarClock,
  Layers,
  RefreshCw,
  Sparkles,
  TriangleAlert,
} from "lucide-react";

import {
  Controller,
  type UseFormReturn,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ChoiceChip,
  Combobox,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SegmentedControl,
  Skeleton,
} from "@onsetway/ui";

import {
  addDays,
  formatDay,
} from "../../../../lib/calendar-day";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  BATCH_NO_MAX,
  isFefoOverride,
  pickProblem,
  previewFefo,
  suggestBatchNo,
  type BatchUse,
} from "../../batches/batch-logic";

import type {
  BatchRow,
} from "../../batches/batches.types";

import type {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  batchModesFor,
  effectiveBatchMode,
  type BatchMode,
  type MovementFormValues,
} from "../stock-logic";

const EXPIRY_QUICK = [
  { key: "week", days: 7 },
  { key: "month", days: 30 },
  { key: "quarter", days: 90 },
  { key: "year", days: 365 },
] as const;

/*
 * ==========================================
 * MOVEMENT — WHICH BATCH (Batches v1.2 §2, §4)
 * ==========================================
 *
 * Stock in (receive, adjustment +):
 *   New batch: number (suggested, people can
 *   change it), expiry (today or later; quick
 *   picks +7 / +30 / +90 / +365 days),
 *   supplier's batch number (optional).
 *   An adjustment + may add to an existing
 *   batch instead.
 *
 * Stock out (issue, waste, adjustment −):
 *   Automatic (FEFO, the default): shows how
 *   the quantity would be split, soonest
 *   expiry first.
 *   Choose a batch (inv.batch.view): the
 *   batches of this item in this warehouse;
 *   for an issue, expired / blocked ones
 *   can't be picked, and another batch than
 *   FEFO's needs inv.movement.override_fefo
 *   + a reason (the note field turns
 *   required).
 */
export function MovementBatchFields({
  form,
  values,
  use,
  batches,
  batchesLoading,
  canViewBatches,
  canOverrideFefo,
  fefo,
  baseQty,
  baseUomId,
  today,
  lookups,
}: {
  form: UseFormReturn<MovementFormValues>;
  values: MovementFormValues;
  use: BatchUse | null;
  batches: readonly BatchRow[];
  batchesLoading: boolean;
  canViewBatches: boolean;
  canOverrideFefo: boolean;
  fefo: BatchRow | null;
  baseQty: number | null;
  baseUomId: string | undefined;
  today: string;
  lookups: ReturnType<typeof useInventoryLookups>;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    errors,
  } =
    form.formState;

  /*
   * Without inv.batch.view there is no list
   * to pick from: automatic / new only.
   */
  const modes =
    batchModesFor(
      values.type,
      values.adjustment,
    ).filter(
      (mode) =>
        mode !== "pick" ||
        canViewBatches,
    );

  const mode =
    modes.includes(
      effectiveBatchMode(values),
    )
      ? effectiveBatchMode(values)
      : modes[0];

  const locale =
    lookups.locale;

  const qtyText =
    (qty: string | number) =>
      lookups.qtyWithUnit(
        qty,
        baseUomId,
      );

  const override =
    mode === "pick" &&
    isFefoOverride(
      use,
      values.batchId,
      fefo?.batchId ?? null,
    );

  return (
    <section
      aria-labelledby="movement-batch-title"
      className="space-y-4 rounded-card border border-border bg-surface-muted/40 p-4"
    >
      <header className="flex items-center gap-2">
        <Layers
          aria-hidden="true"
          className="size-4 text-brand-primary"
        />
        <h3
          id="movement-batch-title"
          className="type-body-sm font-semibold text-fg"
        >
          {t("movements.batch.title")}
        </h3>
      </header>

      {modes.length > 1 && (
        <Controller
          control={form.control}
          name="batchMode"
          render={({ field }) => (
            <SegmentedControl
              aria-label={t(
                "movements.batch.title",
              )}
              dir={i18n.dir()}
              value={mode}
              onValueChange={(next) => {
                field.onChange(
                  next as BatchMode,
                );
                form.clearErrors([
                  "batchId",
                  "batchNo",
                  "expiryDate",
                  "reason",
                ]);
              }}
              options={modes.map(
                (option) => ({
                  value: option,
                  label: t(
                    `movements.batch.modes.${option}`,
                  ),
                }),
              )}
            />
          )}
        />
      )}

      {/* ---------- new batch ---------- */}
      {mode === "new" && (
        <div className="grid gap-4">
          <FormField
            id="movement-batch-no"
            label={t("movements.batch.number")}
            required
            description={t(
              "movements.batch.numberHint",
            )}
            error={fieldErrorText(
              errors.batchNo,
              t,
            )}
          >
            <div className="flex gap-2">
              <Input
                id="movement-batch-no"
                dir="ltr"
                autoComplete="off"
                maxLength={BATCH_NO_MAX}
                className="font-mono"
                isInvalid={Boolean(
                  errors.batchNo,
                )}
                {...form.register(
                  "batchNo",
                )}
              />
              <IconButton
                type="button"
                variant="outline"
                aria-label={t(
                  "movements.batch.newNumber",
                )}
                onClick={() =>
                  form.setValue(
                    "batchNo",
                    suggestBatchNo(today),
                    {
                      shouldDirty: true,
                      shouldValidate: true,
                    },
                  )
                }
                icon={<RefreshCw aria-hidden="true" />}
              />
            </div>
          </FormField>

          <FormField
            id="movement-expiry"
            label={t("movements.batch.expiry")}
            required
            description={t(
              "movements.batch.expiryHint",
            )}
            error={fieldErrorText(
              errors.expiryDate,
              t,
            )}
          >
            <div className="space-y-2">
              <Input
                id="movement-expiry"
                type="date"
                min={today}
                isInvalid={Boolean(
                  errors.expiryDate,
                )}
                {...form.register(
                  "expiryDate",
                )}
              />
              <div
                role="group"
                aria-label={t(
                  "movements.batch.expiryQuick",
                )}
                className="flex flex-wrap gap-2"
              >
                {EXPIRY_QUICK.map(
                  (quick) => {
                    const day =
                      addDays(
                        today,
                        quick.days,
                      );

                    return (
                      <ChoiceChip
                        key={quick.key}
                        selected={
                          values.expiryDate ===
                          day
                        }
                        icon={<CalendarClock />}
                        onClick={() =>
                          form.setValue(
                            "expiryDate",
                            day,
                            {
                              shouldDirty: true,
                              shouldValidate: true,
                            },
                          )
                        }
                      >
                        {t(
                          `movements.batch.quick.${quick.key}`,
                        )}
                      </ChoiceChip>
                    );
                  },
                )}
              </div>
            </div>
          </FormField>

          <FormField
            id="movement-supplier-ref"
            label={t("movements.batch.supplierRef")}
            description={t(
              "movements.batch.supplierRefHint",
            )}
            error={fieldErrorText(
              errors.supplierRef,
              t,
            )}
          >
            <Input
              id="movement-supplier-ref"
              dir="ltr"
              autoComplete="off"
              maxLength={BATCH_NO_MAX}
              {...form.register(
                "supplierRef",
              )}
            />
          </FormField>
        </div>
      )}

      {/* ---------- pick a batch ---------- */}
      {mode === "pick" && (
        <Controller
          control={form.control}
          name="batchId"
          render={({ field }) => (
            <FormField
              id="movement-batch"
              label={t("movements.batch.pick")}
              required
              description={
                values.warehouseId
                  ? t("movements.batch.pickHint")
                  : t("movements.batch.pickFirst")
              }
              error={fieldErrorText(
                errors.batchId,
                t,
              )}
            >
              <Combobox
                id="movement-batch"
                value={field.value}
                onValueChange={(next) => {
                  field.onChange(next);
                  form.clearErrors("reason");
                }}
                onBlur={field.onBlur}
                disabled={
                  !values.warehouseId
                }
                isInvalid={Boolean(
                  errors.batchId,
                )}
                isLoading={batchesLoading}
                loadingLabel={t(
                  "movements.batch.loading",
                )}
                placeholder={t(
                  "movements.batch.pickPlaceholder",
                )}
                emptyLabel={t(
                  "movements.batch.none",
                )}
                options={batches.map(
                  (row) => {
                    const problem =
                      use
                        ? pickProblem(
                            row,
                            use,
                          )
                        : null;

                    const isFefo =
                      fefo?.batchId ===
                      row.batchId;

                    return {
                      value: row.batchId,
                      label: isFefo
                        ? t("movements.batch.fefoOption", {
                            batch: row.batchNo,
                          })
                        : row.batchNo,
                      keywords: [
                        row.supplierRef ?? "",
                      ],
                      description: [
                        t("movements.batch.expires", {
                          date: formatDay(
                            row.expiryDate,
                            locale,
                          ),
                        }),
                        qtyText(
                          row.qtyOnHand,
                        ),
                        problem
                          ? t(
                              `movements.batch.problem.${problem}`,
                            )
                          : t(
                              `batches.status.${row.status}`,
                            ),
                      ].join(" · "),
                      disabled:
                        problem !== null,
                    };
                  },
                )}
              />
            </FormField>
          )}
        />
      )}

      {mode === "pick" &&
        override && (
          <InfoBanner
            tone={
              canOverrideFefo
                ? "warning"
                : "danger"
            }
            icon={<TriangleAlert />}
            title={
              canOverrideFefo
                ? t("movements.batch.override.title")
                : t("movements.batch.override.denied")
            }
            description={t(
              "movements.batch.override.description",
              {
                batch:
                  fefo?.batchNo ??
                  "—",
              },
            )}
          />
        )}

      {/* ---------- automatic (FEFO) ---------- */}
      {mode === "auto" && use && (
        <FefoPreview
          use={use}
          batches={batches}
          loading={batchesLoading}
          canViewBatches={canViewBatches}
          hasWarehouse={Boolean(
            values.warehouseId,
          )}
          baseQty={baseQty}
          qtyText={qtyText}
          locale={locale}
        />
      )}
    </section>
  );
}

/*
 * "5 kg from A-001 (15 Oct) · 2 kg from
 * B-001 (31 Jan)" — before saving.
 */
function FefoPreview({
  use,
  batches,
  loading,
  canViewBatches,
  hasWarehouse,
  baseQty,
  qtyText,
  locale,
}: {
  use: BatchUse;
  batches: readonly BatchRow[];
  loading: boolean;
  canViewBatches: boolean;
  hasWarehouse: boolean;
  baseQty: number | null;
  qtyText: (qty: string | number) => string;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const hint = (
    <p className="flex items-start gap-2 type-body-sm text-fg-secondary">
      <Sparkles
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-brand-primary"
      />
      {use === "issue"
        ? t("movements.batch.autoIssue")
        : t("movements.batch.autoRemove")}
    </p>
  );

  if (
    !canViewBatches ||
    !hasWarehouse
  ) {
    return hint;
  }

  if (loading) {
    return (
      <div className="space-y-2">
        {hint}
        <Skeleton className="h-10 rounded-input" />
      </div>
    );
  }

  const preview =
    previewFefo(
      batches,
      use,
      baseQty ?? 0,
    );

  const eligible =
    previewFefo(
      batches,
      use,
      Number.POSITIVE_INFINITY,
    ).takes;

  if (eligible.length === 0) {
    return (
      <div className="space-y-2">
        {hint}
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("movements.batch.noneAvailable")}
          description={t(
            "movements.batch.noneAvailableHint",
          )}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {hint}
      {baseQty !== null &&
        baseQty > 0 && (
          <ul
            aria-live="polite"
            aria-label={t(
              "movements.batch.splitTitle",
            )}
            className="divide-y divide-border rounded-input border border-border bg-surface"
          >
            {preview.takes.map(
              (take, index) => (
                <li
                  key={take.row.key}
                  className="flex items-center justify-between gap-3 px-3 py-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate type-body-sm font-semibold text-fg">
                      <span dir="ltr">
                        {take.row.batchNo}
                      </span>
                      {index === 0 && (
                        <span className="ms-2 type-caption font-medium text-brand-primary">
                          {t("movements.batch.first")}
                        </span>
                      )}
                    </span>
                    <span className="block type-caption text-fg-muted">
                      {t("movements.batch.expires", {
                        date: formatDay(
                          take.row.expiryDate,
                          locale,
                        ),
                      })}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-warning">
                    {qtyText(
                      -take.qty,
                    )}
                  </span>
                </li>
              ),
            )}
            {preview.short > 0 && (
              <li className="px-3 py-2 type-body-sm font-medium text-danger">
                {t("movements.batch.short", {
                  qty: qtyText(
                    preview.short,
                  ),
                })}
              </li>
            )}
          </ul>
        )}
    </div>
  );
}
