import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ArrowRight,
  Info,
  Scale,
  TriangleAlert,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  useCan,
} from "@onsetway/access-control";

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
  Select,
  SelectableCardGroup,
  Spinner,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../../lib/idempotency";

import {
  useDebouncedValue,
} from "../../../../lib/use-debounced-value";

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
  isolate,
  parseQty,
  readQtyInput,
} from "../../inventory-format";

import {
  UOM,
} from "../../inventory-permissions";

import {
  ItemPicker,
} from "../../items/components/ItemPicker";

import {
  useItem,
} from "../../items/items.queries";

import {
  checkQtyForUnit,
  currentLinks,
  qtyRuleOf,
  suggestedUnitFor,
} from "../../uom/uom-logic";

import {
  useConversion,
  useItemUnits,
} from "../../uom/uom.queries";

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
  type KnownItem,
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
 * 1. Item — any active item, searched on the
 *    server (Items §3). Without
 *    inv.item.configure: items that already
 *    moved (a banner says so).
 * 2. Unit — the units linked to the item
 *    (UOM §6); the suggested one follows the
 *    type (receive → purchase unit, issue /
 *    waste → issue unit, else base). Whole
 *    numbers only when the unit says so
 *    (§17).
 * 3. "2 cartons = 50 kg" — converted by the
 *    server (POST /units-of-measure/convert,
 *    §11), never here.
 * 4. On hand now → after, in the base unit
 *    (the server has the final word:
 *    INSUFFICIENT_STOCK).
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

  const canViewItemUnits =
    useCan(UOM.itemUnitView);

  const canConvert =
    useCan(UOM.convertView);

  const createMovement =
    useCreateMovement();

  const {
    key: idempotencyKey,
    renew: renewIdempotencyKey,
  } =
    useIdempotencyKey();

  /*
   * The item people chose (kept while the
   * search list changes). undefined = not
   * chosen yet → the default, if any.
   */
  const [
    chosenItem,
    setPickedItem,
  ] =
    useState<KnownItem | null | undefined>(
      undefined,
    );

  /*
   * Opened from an item page: load it when
   * the lookups don't have it.
   */
  const knownDefault =
    defaults.itemId
      ? lookups.itemById.get(
          defaults.itemId,
        )
      : undefined;

  const defaultItemQuery =
    useItem(
      defaults.itemId ?? null,
      lookups.canListItems &&
        !knownDefault,
    );

  const defaultItem: KnownItem | null =
    knownDefault ??
    (defaultItemQuery.data
      ? {
          id: defaultItemQuery.data.id,
          name: defaultItemQuery.data.name,
          sku: defaultItemQuery.data.sku,
          baseUomId:
            defaultItemQuery.data.baseUomId,
          status:
            defaultItemQuery.data.status,
        }
      : null);

  const pickedItem =
    chosenItem === undefined
      ? defaultItem
      : chosenItem;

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
        uomId:
          knownDefault?.baseUomId ?? "",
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
        QTY_FRACTION_ON_INDIVISIBLE_UNIT:
          "qty",
        INCOMPATIBLE_UOM:
          "uomId",
        UNIT_INACTIVE:
          "uomId",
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
    pickedItem &&
    pickedItem.id ===
      values.itemId
      ? pickedItem
      : null;

  /*
   * ---------- units of this item ----------
   */
  const linksQuery =
    useItemUnits(
      item?.id ?? null,
      canViewItemUnits,
    );

  const links =
    useMemo(
      () =>
        currentLinks(
          linksQuery.data ?? [],
        ),
      [linksQuery.data],
    );

  const unitOptions =
    useMemo(
      () => {
        if (!item) {
          return [];
        }

        const baseShort =
          lookups.unitShort(
            item.baseUomId,
          );

        const fromLinks =
          links.map(
            (link) => {
              const name =
                lookups.unitName(
                  link.unitId,
                );

              const isBase =
                link.unitId ===
                item.baseUomId;

              return {
                value: link.unitId,
                label: isBase
                  ? t("movements.form.unitBase", {
                      name,
                    })
                  : t("movements.form.unitOption", {
                      name: isolate(name),
                      factor: formatQty(
                        link.factorToBase,
                        lookups.locale,
                      ),
                      base: isolate(baseShort),
                    }),
              };
            },
          );

        return fromLinks.some(
          (option) =>
            option.value ===
            item.baseUomId,
        )
          ? fromLinks
          : [
              {
                value: item.baseUomId,
                label: t("movements.form.unitBase", {
                  name: lookups.unitName(
                    item.baseUomId,
                  ),
                }),
              },
              ...fromLinks,
            ];
      },
      [item, links, lookups, t],
    );

  /*
   * The suggested unit follows the item and
   * the type — until people pick one.
   */
  const unitTouched =
    useRef(false);

  useEffect(() => {
    if (
      !item ||
      unitTouched.current
    ) {
      return;
    }

    const suggested =
      suggestedUnitFor(
        values.type,
        links,
        item.baseUomId,
      );

    if (
      suggested !==
      form.getValues("uomId")
    ) {
      form.setValue(
        "uomId",
        suggested,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, values.type, links]);

  const unit =
    lookups.unitById.get(
      values.uomId,
    );

  const rule =
    qtyRuleOf(unit);

  const ruleError =
    checkQtyForUnit(
      values.qty ?? "",
      rule,
    );

  /*
   * ---------- conversion (server) ----------
   */
  const typedQty =
    readQtyInput(
      values.qty ?? "",
    );

  const needsConversion =
    Boolean(item) &&
    Boolean(values.uomId) &&
    values.uomId !==
      item?.baseUomId;

  const conversionBody =
    useDebouncedValue(
      needsConversion &&
        item &&
        typedQty &&
        !ruleError
        ? {
            item_id: item.id,
            from_unit_id:
              values.uomId,
            to_unit_id:
              item.baseUomId,
            qty: typedQty,
          }
        : null,
      300,
    );

  const conversion =
    useConversion(
      conversionBody,
      canConvert,
    );

  const conversionReady =
    Boolean(conversionBody) &&
    conversionBody?.from_unit_id ===
      values.uomId &&
    conversionBody?.qty ===
      typedQty &&
    conversion.isSuccess &&
    !conversion.isPlaceholderData;

  const baseQty =
    !needsConversion
      ? (typedQty ?? 0)
      : conversionReady
        ? Number(
            conversion.data
              ?.qty_converted,
          )
        : null;

  /*
   * ---------- preview ----------
   */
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
    baseQty === null
      ? null
      : signedChange(
          values,
          baseQty,
        );

  const after =
    now !== null &&
    change !== null
      ? now + change
      : null;

  const baseShort =
    item
      ? lookups.unitShort(
          item.baseUomId,
        )
      : "";

  const onSubmit =
    submit(
      async (form_) => {
        if (!item) {
          return;
        }

        const unitRule =
          qtyRuleOf(
            lookups.unitById.get(
              form_.uomId,
            ),
          );

        const problem =
          checkQtyForUnit(
            form_.qty,
            unitRule,
          );

        if (problem) {
          form.setError(
            "qty",
            {
              type: "server",
              message: t(problem, {
                count:
                  unitRule.decimals,
              }),
            },
            {
              shouldFocus: true,
            },
          );

          return;
        }

        try {
          await createMovement.mutateAsync({
            body: toCreateMovementRequest(
              form_,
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
              `movements.types.${form_.type}.label`,
            ),
            item: item.name,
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
      {!lookups.canListItems && (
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
      )}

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
            <ItemPicker
              id="movement-item"
              value={field.value}
              selected={item}
              onSelect={(next) => {
                setPickedItem(next);
                unitTouched.current = false;
                field.onChange(
                  next?.id ?? "",
                );
                form.setValue(
                  "uomId",
                  next?.baseUomId ?? "",
                );
              }}
              onBlur={field.onBlur}
              isInvalid={Boolean(
                errors.itemId,
              )}
              placeholder={t(
                "movements.form.itemPlaceholder",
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
            <WarehouseCombobox
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              lookups={lookups}
            />
          </FormField>
        )}
      />

      {/* Quantity + unit */}
      <div className="grid gap-3 sm:grid-cols-[1fr_minmax(0,13rem)]">
        <FormField
          id="movement-qty"
          label={t("movements.form.qty")}
          required
          description={
            ruleError || errors.qty
              ? undefined
              : rule.whole
                ? t("movements.form.qtyHintWhole")
                : t("movements.form.qtyHintDecimals", {
                    count: rule.decimals,
                  })
          }
          error={
            fieldErrorText(
              errors.qty,
              t,
            ) ??
            (ruleError
              ? t(ruleError, {
                  count: rule.decimals,
                })
              : undefined)
          }
        >
          <Input
            id="movement-qty"
            inputMode={
              rule.whole
                ? "numeric"
                : "decimal"
            }
            autoComplete="off"
            dir="ltr"
            placeholder="0"
            className="text-lg font-semibold tabular-nums"
            {...form.register("qty")}
          />
        </FormField>

        <Controller
          control={form.control}
          name="uomId"
          render={({ field }) => (
            <FormField
              id="movement-unit"
              label={t("movements.form.unit")}
              required
              error={fieldErrorText(
                errors.uomId,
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
                  field.value ||
                  undefined
                }
                onValueChange={(next) => {
                  unitTouched.current = true;
                  field.onChange(next);
                }}
                placeholder={t(
                  "movements.form.unitPlaceholder",
                )}
                isInvalid={Boolean(
                  errors.uomId,
                )}
                options={unitOptions}
              />
            </FormField>
          )}
        />
      </div>

      {/* "2 cartons = 50 kg" */}
      {needsConversion &&
        typedQty !== null &&
        !ruleError && (
          <div
            aria-live="polite"
            className="flex items-center gap-2.5 rounded-card border border-brand-primary/25 bg-brand-soft px-4 py-3"
          >
            <Scale
              aria-hidden="true"
              className="size-4 shrink-0 text-brand-primary"
            />
            {!canConvert ? (
              <p className="type-body-sm text-fg-secondary">
                {t("movements.form.noConvert")}
              </p>
            ) : conversionReady &&
              baseQty !== null ? (
              <p className="type-body-sm text-fg">
                {t("movements.form.converted", {
                  typed: lookups.qtyWithUnit(
                    typedQty,
                    values.uomId,
                  ),
                  base: lookups.qtyWithUnit(
                    baseQty,
                    item?.baseUomId,
                  ),
                })}
              </p>
            ) : conversion.isError &&
              !conversion.isFetching ? (
              <p className="type-body-sm text-danger">
                {t("movements.form.convertFailed")}
              </p>
            ) : (
              <p className="flex items-center gap-2 type-body-sm text-fg-secondary">
                <Spinner
                  size="sm"
                  label={t("movements.form.converting")}
                />
                {t("movements.form.converting")}
              </p>
            )}
          </div>
        )}

      {/* Live preview: now → after */}
      {now !== null && (
        <div
          aria-live="polite"
          className={`
            rounded-card
            border
            p-4
            ${
              after !== null &&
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
          <div className="flex flex-wrap items-center gap-3">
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
                  after === null
                    ? "text-fg-muted"
                    : after < 0
                      ? "text-danger"
                      : (change ?? 0) > 0
                        ? "text-success"
                        : (change ?? 0) < 0
                          ? "text-warning"
                          : "text-fg"
                }
              `}
            >
              {after === null
                ? "…"
                : formatQty(
                    after,
                    lookups.locale,
                  )}
            </span>
            <span className="type-body-sm font-medium text-fg-secondary">
              {baseShort}
            </span>
          </div>

          {after !== null &&
            after < 0 && (
              <p className="mt-2 flex items-center gap-1.5 type-body-sm font-medium text-danger">
                <TriangleAlert
                  aria-hidden="true"
                  className="size-4"
                />
                {t(
                  "movements.form.notEnough",
                  {
                    available: isolate(
                      `${formatQty(
                        now,
                        lookups.locale,
                      )} ${baseShort}`,
                    ),
                  },
                )}
              </p>
            )}

          {parseQty(now) <= 0 &&
            values.type === "receive" && (
              <p className="mt-2 type-caption text-fg-muted">
                {t("movements.form.firstReceipt")}
              </p>
            )}
        </div>
      )}
    </FormSheet>
  );
}

/*
 * Warehouses; frozen ones are shown but
 * can't be picked.
 */
function WarehouseCombobox({
  value,
  onChange,
  onBlur,
  lookups,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  lookups: ReturnType<typeof useInventoryLookups>;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return (
    <Combobox
      id="movement-warehouse"
      value={value}
      onValueChange={onChange}
      onBlur={onBlur}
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
          description:
            lookups.branchName(
              option.branchId,
            ),
          disabled:
            option.status ===
            "frozen",
        }),
      )}
      placeholder={t(
        "movements.form.warehousePlaceholder",
      )}
      emptyLabel={t(
        "common.noMatches",
      )}
    />
  );
}
