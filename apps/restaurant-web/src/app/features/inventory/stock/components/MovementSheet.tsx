import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ArrowLeftRight,
  ArrowRight,
  Banknote,
  Info,
  PackageOpen,
  Scale,
  TriangleAlert,
  Truck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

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
  type ComboboxOption,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  SelectableCardGroup,
  Spinner,
  Textarea,
} from "@onsetway/ui";

import {
  todayDay,
} from "../../../../lib/calendar-day";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../../lib/idempotency";

import {
  useMoney,
} from "../../../../lib/money";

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
  batchUseOf,
  fefoBatch,
  isFefoOverride,
  REASON_MAX,
  suggestBatchNo,
} from "../../batches/batch-logic";

import {
  useBatchesFor,
} from "../../batches/batches.queries";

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
  INV,
  UOM,
} from "../../inventory-permissions";

import {
  PUR,
} from "../../../purchasing/purchasing-permissions";

import {
  SupplierPicker,
} from "../../../purchasing/suppliers/components/SupplierPicker";

import {
  ItemPicker,
} from "../../items/components/ItemPicker";

import {
  locationProblem,
  sortLocations,
} from "../../locations/locations-logic";

import {
  useDefaultLocations,
  useLocations,
} from "../../locations/locations.queries";

import {
  useItem,
  useItemWarehouses,
} from "../../items/items.queries";

import {
  NoLinksBanner,
} from "../../supply-links/components/NoLinksBanner";

import {
  useSupplierWarehouses,
} from "../../supply-links/link-pickers";

import {
  supplierAccessOf,
} from "../../supply-links/supply-links-logic";

import {
  useSupplyLinks,
} from "../../supply-links/supply-links.queries";

import {
  checkQtyForUnit,
  qtyRuleOf,
  suggestedUnitFor,
} from "../../uom/uom-logic";

import {
  useConversion,
} from "../../uom/uom.queries";

import {
  useItemUnitOptions,
} from "../../uom/use-item-unit-options";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  addsStock,
  batchModesFor,
  checkBatchRules,
  effectiveBatchMode,
  movementFormSchema,
  movementTotalCost,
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
  type CreatableMovementType,
  type KnownItem,
  type MovementGroup,
} from "../stock.types";

import {
  MovementBatchFields,
} from "./MovementBatchFields";

import {
  MovementResultSheet,
} from "./MovementResultSheet";

interface MovementSheetProps {
  onOpenChange: (open: boolean) => void;
  defaults?: {
    itemId?: string;
    warehouseId?: string;
    type?: CreatableMovementType;

    /*
     * e.g. "Record as waste" on an expired
     * batch: that batch, picked.
     */
    batchId?: string;

    /*
     * "Record a receipt" on a supplier's
     * page: that supplier, picked.
     */
    supplierId?: string;
  };
}

/*
 * ==========================================
 * NEW STOCK MOVEMENT
 * ==========================================
 *
 * The form, then — once saved — what
 * happened, batch by batch (Batches v1.2
 * §1.2 `allocations`). "Record another"
 * opens a fresh form with the same item and
 * warehouse.
 *
 * Mounted per opening.
 */
export function MovementSheet({
  onOpenChange,
  defaults = {},
}: MovementSheetProps) {
  const [
    round,
    setRound,
  ] =
    useState(0);

  const [
    result,
    setResult,
  ] =
    useState<{
      group: MovementGroup;
      item: KnownItem;
    } | null>(null);

  if (result) {
    return (
      <MovementResultSheet
        group={result.group}
        item={result.item}
        onDone={() =>
          onOpenChange(false)
        }
        onAnother={() => {
          setResult(null);
          setRound(
            (current) =>
              current + 1,
          );
        }}
      />
    );
  }

  return (
    <MovementForm
      key={round}
      onOpenChange={onOpenChange}
      defaults={defaults}
      onSaved={(group, item) =>
        setResult({
          group,
          item,
        })
      }
    />
  );
}

/*
 * ==========================================
 * THE FORM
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
 *    type. Whole numbers only when the unit
 *    says so (§17).
 * 3. "2 cartons = 50 kg" — converted by the
 *    server (POST /units-of-measure/convert,
 *    §11), never here.
 * 4. Batch — see MovementBatchFields (new
 *    batch on receipt, FEFO or a picked batch
 *    going out).
 * 5. Price per typed unit when stock comes in
 *    (Costing v1.3 §1: required on receive,
 *    optional on adjustment +, never going
 *    out) and the total.
 * 6. Note — required as the reason when an
 *    issue skips FEFO (§4).
 * 7. On hand now → after, in the base unit
 *    (the server has the final word:
 *    INSUFFICIENT_STOCK / NO_AVAILABLE_BATCH).
 */
function MovementForm({
  onOpenChange,
  defaults,
  onSaved,
}: {
  onOpenChange: (open: boolean) => void;
  defaults: NonNullable<MovementSheetProps["defaults"]>;
  onSaved: (group: MovementGroup, item: KnownItem) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups();

  const money =
    useMoney();

  const canConvert =
    useCan(UOM.convertView);

  const canViewBatches =
    useCan(INV.batchView);

  const canOverrideFefo =
    useCan(INV.movementOverrideFefo);

  const canViewWarehouses =
    useCan(INV.warehouseView);

  const canViewSuppliers =
    useCan(PUR.supplierView);

  const canEditShelves =
    useCan(INV.warehouseUpdate);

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

  const deviceToday =
    useMemo(
      () => todayDay(),
      [],
    );

  const initialType =
    defaults.type ??
    NEW_MOVEMENT.type;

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
        type: initialType,
        batchMode:
          defaults.batchId &&
          batchModesFor(
            initialType,
            NEW_MOVEMENT.adjustment,
          ).includes("pick")
            ? "pick"
            : batchModesFor(
                initialType,
                NEW_MOVEMENT.adjustment,
              )[0],
        batchId:
          defaults.batchId ?? "",
        /*
         * A batch number people can keep or
         * replace with the supplier's.
         */
        batchNo:
          suggestBatchNo(
            deviceToday,
          ),
        /*
         * Without pur.supplier.view a receipt
         * can only be opening stock.
         */
        source:
          canViewSuppliers
            ? "supplier"
            : "opening",
        supplierId:
          defaults.supplierId ?? "",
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
        /*
         * Batches v1.2 §3
         */
        BATCH_INFO_REQUIRED:
          "batchNo",
        INVALID_EXPIRY_DATE:
          "expiryDate",
        BATCH_NOT_FOUND:
          "batchId",
        BATCH_BLOCKED:
          "batchId",
        BATCH_EXPIRED:
          "batchId",
        INSUFFICIENT_BATCH_STOCK:
          "batchId",
        FEFO_OVERRIDE_NOT_ALLOWED:
          "batchId",
        OVERRIDE_REASON_REQUIRED:
          "reason",
        /*
         * Costing v1.3 §1
         */
        UNIT_COST_REQUIRED:
          "unitCost",
        INVALID_UNIT_COST:
          "unitCost",
        /*
         * Inventory Completion v1.5 §1.5
         */
        LOCATION_REQUIRED:
          "locationId",
        LOCATION_NOT_IN_WAREHOUSE:
          "locationId",
        LOCATION_INACTIVE:
          "locationId",
        WAREHOUSE_HAS_NO_LOCATIONS:
          "warehouseId",
        SYSTEM_WAREHOUSE_LOCKED:
          "warehouseId",
        /*
         * Inventory Postings & Suppliers v1.2
         * §2.1 (blacklisted → an alert with
         * the reason)
         */
        SUPPLIER_NOT_FOUND:
          "supplierId",
        SUPPLIER_INACTIVE:
          "supplierId",
        SUPPLIER_ARCHIVED:
          "supplierId",
        /*
         * After-test §D: this supplier may
         * not deliver to this warehouse.
         */
        SUPPLY_LINK_REQUIRED:
          "warehouseId",
        WAREHOUSE_ARCHIVED:
          "warehouseId",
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
   * ---------- which warehouses (after-test §D9 / §E1) ----------
   *
   * - receive from a supplier: only where
   *   that supplier may deliver
   * - issue / waste: only where the item is,
   *   with how much
   */
  /*
   * Opened from a warehouse's page: that
   * warehouse stays (it is never narrowed
   * away or cleared). What it may receive
   * from comes from ITS supplier links:
   * none → it only gets goods by transfer.
   */
  const lockedWarehouseId =
    defaults.warehouseId ?? "";

  const lockedLinksQuery =
    useSupplyLinks(
      {
        warehouseId: lockedWarehouseId,
        sourceType: "supplier",
      },
      Boolean(lockedWarehouseId) &&
        values.type === "receive",
    );

  const lockedAccess =
    lockedWarehouseId && lockedLinksQuery.data
      ? supplierAccessOf(
          lockedLinksQuery.data.filter(
            (link) =>
              link.target.id ===
              lockedWarehouseId,
          ),
        )
      : null;

  /*
   * No supplier may deliver here: a receipt
   * can only be opening stock.
   */
  useEffect(() => {
    if (
      lockedAccess === "none" &&
      form.getValues("source") === "supplier"
    ) {
      form.setValue("source", "opening");
      form.setValue("supplierId", "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedAccess]);

  const fromSupplier =
    values.type === "receive" &&
    values.source === "supplier" &&
    !lockedWarehouseId;

  const supplierWarehouses =
    useSupplierWarehouses(
      fromSupplier
        ? values.supplierId
        : "",
      values.warehouseId,
    );

  const takesOut =
    values.type === "issue" ||
    values.type === "waste";

  const stockedQuery =
    useItemWarehouses(
      values.itemId,
      takesOut &&
        !lockedWarehouseId,
    );

  const stockedOptions =
    takesOut && values.itemId && stockedQuery.data
      ? stockedQuery.data.map((row) => ({
          value: row.warehouseId,
          label: row.frozen
            ? t("movements.form.frozenOption", {
                name: row.name,
              })
            : row.name,
          description: [
            row.branchName,
            item
              ? t("supplyLinks.picker.onHand", {
                  qty: lookups.qtyWithUnit(
                    row.qtyOnHand,
                    item.baseUomId,
                  ),
                })
              : null,
          ]
            .filter(Boolean)
            .join(" · "),
          disabled: row.frozen,
        }))
      : null;

  /*
   * A warehouse that no longer fits (other
   * supplier / item) is cleared.
   */
  useEffect(() => {
    const current =
      form.getValues("warehouseId");

    if (!current || lockedWarehouseId) {
      return;
    }

    if (
      fromSupplier &&
      values.supplierId &&
      supplierWarehouses.options.length > 0 &&
      !supplierWarehouses.allows(current)
    ) {
      form.setValue("warehouseId", "");
    }

    if (
      takesOut &&
      stockedQuery.data &&
      !stockedQuery.data.some((row) => row.warehouseId === current)
    ) {
      form.setValue("warehouseId", "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values.supplierId, supplierWarehouses.options, stockedQuery.data]);

  /*
   * ---------- units of this item ----------
   */
  const {
    links,
    options: unitOptions,
  } =
    useItemUnitOptions(
      item,
      lookups,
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
   * ---------- batches ----------
   */
  const batchMode =
    effectiveBatchMode(values);

  const use =
    batchUseOf(
      values.type,
      values.adjustment,
    );

  const batchesQuery =
    useBatchesFor(
      item?.id ?? null,
      values.warehouseId || null,
      canViewBatches &&
        (use !== null ||
          batchMode === "pick"),
    );

  const batches =
    useMemo(
      () =>
        batchesQuery.data
          ?.items ?? [],
      [batchesQuery.data],
    );

  /*
   * The restaurant's today when the server
   * told us, else this device's.
   */
  const today =
    batchesQuery.data?.today ??
    deviceToday;

  const fefo =
    use
      ? fefoBatch(
          batches,
          use,
        )
      : null;

  const override =
    batchMode === "pick" &&
    isFefoOverride(
      use,
      values.batchId,
      fefo?.batchId ?? null,
    );

  /*
   * ---------- shelf (v1.5 §1.5) ----------
   *
   * Stock in: a shelf is required — the
   * item's default shelf in this warehouse
   * first (GET …/default-locations), or the
   * only shelf there is.
   * Stock out: optional — "every shelf"
   * lets FEFO take the nearest expiry
   * wherever it is.
   */
  const stockIn =
    addsStock(values);

  const shelvesQuery =
    useLocations(
      values.warehouseId ||
        null,
      {
        enabled:
          canViewWarehouses,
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

  const defaultsQuery =
    useDefaultLocations(
      item?.id ?? null,
      canViewWarehouses,
    );

  const defaultShelf =
    defaultsQuery.data?.find(
      (entry) =>
        entry.warehouseId ===
        values.warehouseId,
    ) ?? null;

  const noShelves =
    Boolean(values.warehouseId) &&
    shelvesQuery.isSuccess &&
    shelves.length === 0;

  const locationTouched =
    useRef(false);

  useEffect(() => {
    if (locationTouched.current) {
      return;
    }

    const suggested =
      stockIn
        ? (defaultShelf?.locationId ??
          (shelves.length === 1
            ? shelves[0].id
            : ""))
        : "";

    if (
      suggested !==
      form.getValues("locationId")
    ) {
      form.setValue(
        "locationId",
        suggested,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stockIn, defaultShelf?.locationId, shelves, values.warehouseId]);

  /*
   * ---------- cost ----------
   */
  const takesCost =
    addsStock(values);

  const totalCost =
    takesCost
      ? movementTotalCost(values)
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

  const typedUnitShort =
    values.uomId
      ? lookups.unitShort(
          values.uomId,
        )
      : baseShort;

  /*
   * Another type → its own batch choice
   * (receive: new batch; issue: automatic).
   */
  const resetBatchChoice =
    (
      type: CreatableMovementType,
      adjustment: "increase" | "decrease",
    ) => {
      form.setValue(
        "batchMode",
        batchModesFor(
          type,
          adjustment,
        )[0],
      );
      form.setValue(
        "batchId",
        "",
      );
      form.clearErrors([
        "batchId",
        "batchNo",
        "expiryDate",
        "unitCost",
        "reason",
      ]);
    };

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

        const shelfProblem =
          canViewWarehouses
            ? locationProblem({
                locationId:
                  form_.locationId,
                stockIn:
                  addsStock(form_),
                hasDefault:
                  Boolean(defaultShelf),
                warehouseHasShelves:
                  !noShelves,
              })
            : null;

        if (shelfProblem) {
          form.setError(
            "locationId",
            {
              type: "server",
              message: t(shelfProblem),
            },
            {
              shouldFocus: true,
            },
          );

          return;
        }

        const batchProblems =
          checkBatchRules(
            form_,
            {
              today,
              fefoBatchId:
                fefo?.batchId ?? null,
              canOverrideFefo,
            },
          );

        if (batchProblems.length > 0) {
          batchProblems.forEach(
            (entry, index) =>
              form.setError(
                entry.field,
                {
                  type: "server",
                  message: t(entry.message, {
                    count: 3,
                  }),
                },
                {
                  shouldFocus:
                    index === 0,
                },
              ),
          );

          return;
        }

        let group: MovementGroup;

        try {
          group =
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

        onSaved(
          group,
          item,
        );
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
              onValueChange={(next) => {
                const type =
                  next as CreatableMovementType;

                field.onChange(type);
                resetBatchChoice(
                  type,
                  form.getValues(
                    "adjustment",
                  ),
                );
              }}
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

      {/* Receipt: from a supplier, or opening stock (v1.2 §2.1) */}
      {values.type === "receive" && (
        <div className="grid gap-3 rounded-card border border-border bg-surface-muted/40 p-3.5">
          <Controller
            control={form.control}
            name="source"
            render={({ field }) => (
              <div className="grid gap-2">
                <p className="type-label font-medium text-fg">
                  {t("movements.form.source.label")}
                </p>
                <p className="type-caption text-fg-secondary">
                  {t("movements.form.source.explainer")}
                </p>
                <SelectableCardGroup
                  aria-label={t(
                    "movements.form.source.label",
                  )}
                  dir={i18n.dir()}
                  value={field.value}
                  onValueChange={(next) => {
                    field.onChange(next);
                    form.clearErrors(
                      "supplierId",
                    );
                  }}
                  className="grid gap-2 sm:grid-cols-2"
                  options={[
                    {
                      value: "supplier",
                      disabled:
                        !canViewSuppliers ||
                        lockedAccess === "none",
                      title: (
                        <span className="inline-flex items-center gap-2">
                          <Truck
                            aria-hidden="true"
                            className="size-4 text-brand-primary"
                          />
                          {t(
                            "movements.form.source.supplier",
                          )}
                        </span>
                      ),
                      description: t(
                        "movements.form.source.supplierHint",
                      ),
                    },
                    {
                      value: "opening",
                      title: (
                        <span className="inline-flex items-center gap-2">
                          <PackageOpen
                            aria-hidden="true"
                            className="size-4 text-brand-primary"
                          />
                          {t(
                            "movements.form.source.opening",
                          )}
                        </span>
                      ),
                      description: t(
                        "movements.form.source.openingHint",
                      ),
                    },
                  ]}
                />
              </div>
            )}
          />

          {lockedAccess === "none" && (
            <InfoBanner
              tone="info"
              icon={<ArrowLeftRight />}
              title={t(
                "movements.form.source.noSupplierLinks",
                {
                  name: lookups.warehouseName(
                    lockedWarehouseId,
                  ),
                },
              )}
              action={
                <Link
                  to={`/inventory/transfers/new?to=${lockedWarehouseId}`}
                  className="whitespace-nowrap type-body-sm font-semibold text-brand-primary hover:underline"
                >
                  {t(
                    "movements.form.source.requestTransfer",
                  )}
                </Link>
              }
            />
          )}

          {lockedAccess &&
            typeof lockedAccess === "object" &&
            values.source === "supplier" && (
              <p className="type-caption text-fg-secondary">
                {t(
                  "movements.form.source.allowedSuppliers",
                  {
                    names: lockedAccess.suppliers
                      .map((supplier) => supplier.name)
                      .join("، "),
                  },
                )}
              </p>
            )}

          {values.source === "supplier" &&
            canViewSuppliers && (
              <Controller
                control={form.control}
                name="supplierId"
                render={({ field }) => (
                  <FormField
                    id="movement-supplier"
                    label={t(
                      "movements.form.source.supplierField",
                    )}
                    required
                    error={fieldErrorText(
                      errors.supplierId,
                      t,
                    )}
                  >
                    <SupplierPicker
                      id="movement-supplier"
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      isInvalid={Boolean(
                        errors.supplierId,
                      )}
                    />
                  </FormField>
                )}
              />
            )}
        </div>
      )}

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
                onValueChange={(next) => {
                  const adjustment =
                    next as
                      | "increase"
                      | "decrease";

                  field.onChange(
                    adjustment,
                  );
                  resetBatchChoice(
                    "adjustment",
                    adjustment,
                  );
                }}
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
                form.setValue(
                  "batchId",
                  "",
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
              options={
                fromSupplier
                  ? supplierWarehouses.options
                  : (stockedOptions ?? undefined)
              }
              disabled={
                fromSupplier &&
                !values.supplierId
              }
              isLoading={
                supplierWarehouses.isLoading ||
                (takesOut &&
                  Boolean(values.itemId) &&
                  stockedQuery.isPending)
              }
              placeholder={
                fromSupplier &&
                !values.supplierId
                  ? t("supplyLinks.picker.supplierFirst")
                  : undefined
              }
              value={field.value}
              onChange={(next) => {
                field.onChange(next);
                form.setValue(
                  "batchId",
                  "",
                );
                locationTouched.current = false;
                form.setValue(
                  "locationId",
                  "",
                );
              }}
              onBlur={field.onBlur}
              lookups={lookups}
            />
          </FormField>
        )}
      />

      {fromSupplier &&
        supplierWarehouses.isEmpty && (
          <NoLinksBanner
            title={t(
              "supplyLinks.picker.noSupplierTargets",
            )}
            description={t(
              "supplyLinks.picker.noSupplierTargetsHint",
            )}
          />
        )}

      {takesOut &&
        stockedQuery.data &&
        stockedQuery.data.length === 0 && (
          <p className="type-body-sm text-warning">
            {t("supplyLinks.picker.notStocked")}
          </p>
        )}

      {/* Shelf (v1.5 §1.5) */}
      {canViewWarehouses &&
        values.warehouseId &&
        (noShelves ? (
          stockIn && (
            <InfoBanner
              tone="warning"
              icon={<TriangleAlert />}
              title={t(
                "movements.form.shelf.noneTitle",
              )}
              description={t(
                "movements.form.shelf.noneDescription",
              )}
              action={
                canEditShelves ? (
                  <Link
                    to={`/inventory/warehouses/${values.warehouseId}?tab=shelves`}
                    className="type-body-sm font-semibold text-brand-primary hover:underline"
                  >
                    {t(
                      "movements.form.shelf.addShelves",
                    )}
                  </Link>
                ) : undefined
              }
            />
          )
        ) : (
          <Controller
            control={form.control}
            name="locationId"
            render={({ field }) => (
              <FormField
                id="movement-shelf"
                label={t(
                  "movements.form.shelf.label",
                )}
                required={
                  stockIn &&
                  !defaultShelf
                }
                description={
                  stockIn
                    ? defaultShelf
                      ? t(
                          "movements.form.shelf.defaultHint",
                          {
                            code: isolate(
                              defaultShelf.locationCode,
                            ),
                          },
                        )
                      : t(
                          "movements.form.shelf.inHint",
                        )
                    : t(
                        "movements.form.shelf.outHint",
                      )
                }
                error={fieldErrorText(
                  errors.locationId,
                  t,
                )}
              >
                <Select
                  aria-label={t(
                    "movements.form.shelf.label",
                  )}
                  dir={i18n.dir()}
                  value={
                    field.value ||
                    (stockIn
                      ? undefined
                      : "all")
                  }
                  onValueChange={(next) => {
                    if (!next) {
                      return;
                    }

                    locationTouched.current = true;
                    field.onChange(
                      next === "all"
                        ? ""
                        : next,
                    );
                  }}
                  placeholder={t(
                    "movements.form.shelf.placeholder",
                  )}
                  isInvalid={Boolean(
                    errors.locationId,
                  )}
                  options={[
                    ...(stockIn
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
        ))}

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
                  /*
                   * The hidden native select
                   * reports "" while its options
                   * change (units still loading):
                   * never a choice people made.
                   */
                  if (!next) {
                    return;
                  }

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

      {/* Batch */}
      <MovementBatchFields
        form={form}
        values={values}
        use={use}
        batches={batches}
        batchesLoading={
          batchesQuery.isFetching &&
          !batchesQuery.data
        }
        canViewBatches={canViewBatches}
        canOverrideFefo={canOverrideFefo}
        fefo={fefo}
        baseQty={baseQty}
        baseUomId={item?.baseUomId}
        today={today}
        lookups={lookups}
      />

      {/* Price (stock in only) */}
      {takesCost && (
        <div className="grid gap-3 sm:grid-cols-[1fr_minmax(0,13rem)] sm:items-start">
          <FormField
            id="movement-cost"
            label={
              typedUnitShort
                ? t("movements.cost.unitCost", {
                    unit: typedUnitShort,
                  })
                : t("movements.cost.unitCostGeneric")
            }
            required={
              values.type === "receive"
            }
            description={
              values.type === "receive"
                ? t("movements.cost.receiveHint")
                : t("movements.cost.adjustHint")
            }
            error={fieldErrorText(
              errors.unitCost,
              t,
            )}
          >
            <Input
              id="movement-cost"
              inputMode="decimal"
              autoComplete="off"
              dir="ltr"
              placeholder="0.00"
              className="tabular-nums"
              isInvalid={Boolean(
                errors.unitCost,
              )}
              {...form.register(
                "unitCost",
              )}
            />
          </FormField>

          <div
            aria-live="polite"
            className="rounded-card border border-border bg-surface-muted/60 px-4 py-3 sm:mt-7"
          >
            <p className="flex items-center gap-1.5 type-caption font-semibold uppercase tracking-wider text-fg-muted">
              <Banknote
                aria-hidden="true"
                className="size-3.5"
              />
              {t("movements.cost.total")}
            </p>
            <p className="text-lg font-bold tabular-nums text-fg">
              {totalCost
                ? money.format(
                    totalCost,
                  )
                : "—"}
              {money.currency && (
                <span className="ms-1 type-caption font-semibold text-fg-muted">
                  {money.currency}
                </span>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Note / reason */}
      <FormField
        id="movement-reason"
        label={
          override
            ? t("movements.form.reason")
            : t("movements.form.note")
        }
        required={override}
        description={
          override
            ? t("movements.form.reasonHint")
            : t("movements.form.noteHint")
        }
        error={fieldErrorText(
          errors.reason,
          t,
        )}
      >
        <Textarea
          id="movement-reason"
          rows={2}
          maxLength={REASON_MAX}
          isInvalid={Boolean(
            errors.reason,
          )}
          {...form.register(
            "reason",
          )}
        />
      </FormField>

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
  options,
  disabled,
  isLoading,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  lookups: ReturnType<typeof useInventoryLookups>;

  /*
   * Narrowed list (supply links, where the
   * item is). Default: every warehouse.
   */
  options?: ComboboxOption[];
  disabled?: boolean;
  isLoading?: boolean;
  placeholder?: string;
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
      disabled={disabled}
      isLoading={isLoading}
      loadingLabel={t("supplyLinks.picker.loading")}
      options={options ?? lookups.pickableWarehouses.map(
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
      placeholder={
        placeholder ??
        t(
          "movements.form.warehousePlaceholder",
        )
      }
      emptyLabel={t(
        "common.noMatches",
      )}
    />
  );
}
