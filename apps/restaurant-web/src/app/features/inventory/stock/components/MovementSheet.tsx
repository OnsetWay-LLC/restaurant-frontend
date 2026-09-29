import {
  ArrowRight,
  Info,
  TriangleAlert,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Combobox,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  SelectableCardGroup,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../../lib/idempotency";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  MOVEMENT_STYLE,
} from "../../components/inventory-style";

import {
  formatQty,
} from "../../inventory-format";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  movementFormSchema,
  NEW_MOVEMENT,
  onHand,
  signedChange,
  toCreateMovementRequest,
  type MovementFormValues,
} from "../stock-logic";

import {
  useCreateMovement,
} from "../stock.queries";

import {
  CREATABLE_MOVEMENT_TYPES,
} from "../stock.types";

/*
 * ==========================================
 * NEW STOCK MOVEMENT
 * ==========================================
 *
 * POST /inventory/movements
 * (inv.movement.create, §4) with a fresh
 * Idempotency-Key per opening (kept only for
 * a retry after a network failure — §4.1).
 *
 * receive (+) · issue (−) · waste (−) ·
 * adjustment (+ or −). Transfer / count are
 * not creatable yet (§3).
 *
 * ⚠️ Partial for now: the items and units
 * APIs have no contract, so
 * - items come from the balances list (only
 *   items that already moved), and
 * - the quantity is in the item's base unit
 *   (uom_id = base_uom_id).
 * The banner says so.
 *
 * Live preview: on hand now → after this
 * movement (from the balances we have; the
 * server still has the final word:
 * INSUFFICIENT_STOCK).
 *
 * Mounted per opening.
 */
export function MovementSheet({
  onOpenChange,
  defaults = {},
}: {
  onOpenChange: (open: boolean) => void;
  defaults?: {
    itemId?: string;
    warehouseId?: string;
  };
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups();

  const createMovement =
    useCreateMovement();

  const {
    key: idempotencyKey,
    renew: renewIdempotencyKey,
  } =
    useIdempotencyKey();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<MovementFormValues>({
      schema:
        movementFormSchema,
      defaultValues: {
        ...NEW_MOVEMENT,
        itemId:
          defaults.itemId ?? "",
        warehouseId:
          defaults.warehouseId ?? "",
      },
      fieldCodes: {
        WAREHOUSE_FROZEN:
          "warehouseId",
        WAREHOUSE_NOT_FOUND:
          "warehouseId",
        SCOPE_OUT_OF_BOUNDS:
          "warehouseId",
        ITEM_NOT_FOUND_OR_INACTIVE:
          "itemId",
        ZERO_QUANTITY_MOVEMENT:
          "qty",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({
      control:
        form.control,
    }) as MovementFormValues;

  const item =
    lookups.itemById.get(
      values.itemId,
    );

  const warehouse =
    lookups.warehouseById.get(
      values.warehouseId,
    );

  const now =
    item && warehouse
      ? onHand(
          lookups.balanceRows,
          item.id,
          warehouse.id,
        )
      : null;

  const change =
    signedChange(values);

  const after =
    now !== null
      ? now + change
      : null;

  const onSubmit =
    submit(
      async (form) => {
        const selected =
          lookups.itemById.get(
            form.itemId,
          );

        if (!selected) {
          return;
        }

        try {
          await createMovement.mutateAsync({
            body: toCreateMovementRequest(
              form,
              selected,
            ),
            idempotencyKey,
          });
        } catch (error) {
          if (
            !shouldKeepIdempotencyKey(
              error,
            )
          ) {
            renewIdempotencyKey();
          }

          throw error;
        }

        toast.success(
          t("movements.form.saved", {
            type: t(
              `movements.types.${form.type}.label`,
            ),
            item: selected.name,
          }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("movements.form.title")}
      description={t(
        "movements.form.description",
      )}
      submitLabel={t(
        "movements.form.submit",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <InfoBanner
        tone="info"
        icon={<Info />}
        title={t(
          "movements.form.partial.title",
        )}
        description={t(
          "movements.form.partial.description",
        )}
      />

      <Controller
        control={form.control}
        name="type"
        render={({ field }) => (
          <div className="grid gap-2">
            <p className="type-label font-medium text-fg">
              {t("movements.form.type")}
            </p>
            <SelectableCardGroup
              aria-label={t(
                "movements.form.type",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              className="grid gap-2 sm:grid-cols-2"
              options={CREATABLE_MOVEMENT_TYPES.map(
                (type) => {
                  const Icon =
                    MOVEMENT_STYLE[type].icon;

                  return {
                    value: type,
                    title: (
                      <span className="inline-flex items-center gap-2">
                        <Icon
                          aria-hidden="true"
                          className="size-4 text-brand-primary"
                        />
                        {t(
                          `movements.types.${type}.label`,
                        )}
                      </span>
                    ),
                    description: t(
                      `movements.types.${type}.description`,
                    ),
                  };
                },
              )}
            />
          </div>
        )}
      />

      {values.type === "adjustment" && (
        <Controller
          control={form.control}
          name="adjustment"
          render={({ field }) => (
            <FormField
              id="movement-adjustment"
              label={t(
                "movements.form.adjustment",
              )}
            >
              <SegmentedControl
                aria-label={t(
                  "movements.form.adjustment",
                )}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={
                  field.onChange
                }
                options={[
                  {
                    value: "increase",
                    label: t(
                      "movements.form.increase",
                    ),
                  },
                  {
                    value: "decrease",
                    label: t(
                      "movements.form.decrease",
                    ),
                  },
                ]}
              />
            </FormField>
          )}
        />
      )}

      <Controller
        control={form.control}
        name="itemId"
        render={({ field }) => (
          <FormField
            id="movement-item"
            label={t("movements.form.item")}
            required
            description={t(
              "movements.form.itemHint",
            )}
            error={fieldErrorText(
              errors.itemId,
              t,
            )}
          >
            <Combobox
              options={lookups.items.map(
                (option) => ({
                  value: option.id,
                  label: option.name,
                  keywords: option.sku
                    ? [option.sku]
                    : [],
                }),
              )}
              value={field.value}
              onValueChange={
                field.onChange
              }
              onBlur={field.onBlur}
              placeholder={t(
                "movements.form.itemPlaceholder",
              )}
              emptyLabel={t(
                "movements.form.noItems",
              )}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="warehouseId"
        render={({ field }) => (
          <FormField
            id="movement-warehouse"
            label={t(
              "movements.form.warehouse",
            )}
            required
            description={t(
              "movements.form.warehouseHint",
            )}
            error={fieldErrorText(
              errors.warehouseId,
              t,
            )}
          >
            <Combobox
              options={lookups.warehouses.map(
                (option) => ({
                  value: option.id,
                  label:
                    option.status ===
                    "frozen"
                      ? t(
                          "movements.form.frozenOption",
                          {
                            name: option.name,
                          },
                        )
                      : option.name,
                  disabled:
                    option.status ===
                    "frozen",
                }),
              )}
              value={field.value}
              onValueChange={
                field.onChange
              }
              onBlur={field.onBlur}
              placeholder={t(
                "movements.form.warehousePlaceholder",
              )}
              emptyLabel={t(
                "common.noMatches",
              )}
            />
          </FormField>
        )}
      />

      <FormField
        id="movement-qty"
        label={t("movements.form.qty")}
        required
        description={t(
          "movements.form.qtyHint",
        )}
        error={fieldErrorText(
          errors.qty,
          t,
        )}
      >
        <Input
          id="movement-qty"
          inputMode="decimal"
          autoComplete="off"
          dir="ltr"
          placeholder="0"
          className="text-lg font-semibold tabular-nums"
          {...form.register("qty")}
        />
      </FormField>

      {/* Live preview: now → after */}
      {now !== null &&
        after !== null && (
          <div
            aria-live="polite"
            className={`
              rounded-card
              border
              p-4
              ${
                after < 0
                  ? "border-danger/30 bg-danger/10"
                  : "border-border bg-surface-muted/60"
              }
            `}
          >
            <p className="mb-2 type-caption font-semibold uppercase tracking-wider text-fg-muted">
              {t("movements.form.preview", {
                warehouse:
                  warehouse?.name,
              })}
            </p>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold tabular-nums text-fg">
                {formatQty(
                  now,
                  lookups.locale,
                )}
              </span>
              <ArrowRight
                aria-hidden="true"
                className="size-5 text-fg-muted rtl:rotate-180"
              />
              <span
                className={`
                  text-2xl
                  font-bold
                  tabular-nums
                  ${
                    after < 0
                      ? "text-danger"
                      : change > 0
                        ? "text-success"
                        : change < 0
                          ? "text-warning"
                          : "text-fg"
                  }
                `}
              >
                {formatQty(
                  after,
                  lookups.locale,
                )}
              </span>
              <span className="type-caption text-fg-muted">
                {t("balances.baseUnit")}
              </span>
            </div>

            {after < 0 && (
              <p className="mt-2 flex items-center gap-1.5 type-body-sm font-medium text-danger">
                <TriangleAlert
                  aria-hidden="true"
                  className="size-4"
                />
                {t(
                  "movements.form.notEnough",
                  {
                    available: formatQty(
                      now,
                      lookups.locale,
                    ),
                  },
                )}
              </p>
            )}
          </div>
        )}
    </FormSheet>
  );
}
