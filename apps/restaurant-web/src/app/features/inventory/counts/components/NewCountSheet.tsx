import {
  useMemo,
  useState,
} from "react";

import {
  ScanSearch,
  Search,
  Snowflake,
  TriangleAlert,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  useNavigate,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  CheckboxList,
  FormField,
  InfoBanner,
  Input,
  Select,
  SelectableCardGroup,
  Textarea,
  toast,
} from "@onsetway/ui";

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
  formatQty,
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
  COUNT_NOTES_MAX,
  newCountDefaults,
  newCountFormSchema,
  toCreateCountRequest,
  type NewCountFormValues,
} from "../count-logic";

import {
  useCreateCount,
} from "../counts.queries";

/*
 * ==========================================
 * OPEN A STOCK COUNT
 * ==========================================
 *
 * POST /inventory/stock-counts
 * (inv.count.create, v1.5 §2.4)
 *
 * 1. Warehouse (no system warehouses)
 * 2. Kind:
 *    - Spot: a shelf and / or some items;
 *      work goes on as usual
 *    - Full: the whole warehouse; it is
 *      FROZEN (no receipt, issue…) until the
 *      count is approved or cancelled
 * 3. Notes
 *
 * One open count per warehouse
 * (COUNT_ALREADY_OPEN). On success → the
 * count sheet.
 *
 * Mounted per opening.
 */
export function NewCountSheet({
  onOpenChange,
  defaultWarehouseId,
}: {
  onOpenChange: (open: boolean) => void;
  defaultWarehouseId?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const navigate =
    useNavigate();

  const lookups =
    useInventoryLookups();

  const create =
    useCreateCount();

  const [
    itemSearch,
    setItemSearch,
  ] =
    useState("");

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<NewCountFormValues>({
      schema:
        newCountFormSchema,
      defaultValues:
        newCountDefaults(
          defaultWarehouseId,
        ),
      fieldCodes: {
        COUNT_ALREADY_OPEN:
          "warehouseId",
        SYSTEM_WAREHOUSE_LOCKED:
          "warehouseId",
        WAREHOUSE_NOT_FOUND:
          "warehouseId",
        INVALID_COUNT_SCOPE:
          "itemIds",
        LOCATION_NOT_IN_WAREHOUSE:
          "locationId",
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
    }) as NewCountFormValues;

  const shelvesQuery =
    useLocations(
      values.warehouseId ||
        null,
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

  /*
   * Items with stock in this warehouse (what
   * a count can find); every item when the
   * balances aren't readable.
   */
  const itemOptions =
    useMemo(
      () => {
        const here =
          lookups.balanceRows.filter(
            (row) =>
              row.warehouseId ===
                values.warehouseId &&
              Number(row.qtyOnHand) > 0,
          );

        const rows =
          here.length > 0
            ? here.map(
                (row) => ({
                  id: row.itemId,
                  name: row.itemName,
                  sku: row.sku,
                  hint: isolate(
                    `${formatQty(
                      row.qtyOnHand,
                      lookups.locale,
                    )} ${lookups.unitShort(row.baseUomId)}`,
                  ),
                }),
              )
            : lookups.items.map(
                (item) => ({
                  id: item.id,
                  name: item.name,
                  sku: item.sku,
                  hint: undefined as string | undefined,
                }),
              );

        return rows.sort((a, b) =>
          a.name.localeCompare(
            b.name,
            lookups.locale,
          ),
        );
      },
      [lookups, values.warehouseId],
    );

  const needle =
    itemSearch
      .trim()
      .toLocaleLowerCase();

  const visibleItems =
    itemOptions.filter(
      (item) =>
        !needle ||
        item.name
          .toLocaleLowerCase()
          .includes(needle) ||
        (item.sku ?? "")
          .toLocaleLowerCase()
          .includes(needle) ||
        values.itemIds.includes(
          item.id,
        ),
    );

  const warehouse =
    lookups.warehouseById.get(
      values.warehouseId,
    );

  const onSubmit =
    submit(
      async (form_) => {
        const count =
          await create.mutateAsync(
            toCreateCountRequest(
              form_,
            ),
          );

        toast.success(
          t("counts.form.success", {
            number: isolate(
              count.number,
            ),
            lines: count.linesTotal,
          }),
        );

        onOpenChange(false);
        navigate(
          `/inventory/counts/${count.id}`,
        );
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("counts.form.title")}
      description={t(
        "counts.form.description",
      )}
      submitLabel={t(
        values.type === "full"
          ? "counts.form.submitFull"
          : "counts.form.submit",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <Controller
        control={form.control}
        name="warehouseId"
        render={({ field }) => (
          <FormField
            id="count-warehouse"
            label={t("counts.form.warehouse")}
            required
            error={fieldErrorText(
              errors.warehouseId,
              t,
            )}
          >
            <Select
              aria-label={t(
                "counts.form.warehouse",
              )}
              dir={i18n.dir()}
              value={
                field.value ||
                undefined
              }
              onValueChange={(next) => {
                if (!next) {
                  return;
                }

                field.onChange(next);
                form.setValue(
                  "locationId",
                  "",
                );
                form.setValue(
                  "itemIds",
                  [],
                );
              }}
              placeholder={t(
                "counts.form.warehousePlaceholder",
              )}
              isInvalid={Boolean(
                errors.warehouseId,
              )}
              options={lookups.pickableWarehouses.map(
                (entry) => ({
                  value: entry.id,
                  label: entry.name,
                }),
              )}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="type"
        render={({ field }) => (
          <FormField
            id="count-type"
            label={t("counts.form.type")}
            required
          >
            <SelectableCardGroup
              aria-label={t(
                "counts.form.type",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(next) =>
                field.onChange(next)
              }
              options={[
                {
                  value: "spot",
                  title: (
                    <span className="inline-flex items-center gap-2">
                      <ScanSearch
                        aria-hidden="true"
                        className="size-4 text-brand-primary"
                      />
                      {t("counts.type.spot.label")}
                    </span>
                  ),
                  description: t(
                    "counts.type.spot.description",
                  ),
                },
                {
                  value: "full",
                  title: (
                    <span className="inline-flex items-center gap-2">
                      <Snowflake
                        aria-hidden="true"
                        className="size-4 text-brand-primary"
                      />
                      {t("counts.type.full.label")}
                    </span>
                  ),
                  description: t(
                    "counts.type.full.description",
                  ),
                },
              ]}
            />
          </FormField>
        )}
      />

      {values.type === "full" && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t(
            "counts.form.freezeTitle",
            {
              warehouse:
                warehouse?.name ??
                t("counts.form.theWarehouse"),
            },
          )}
          description={t(
            "counts.form.freezeDescription",
          )}
        />
      )}

      {values.type === "spot" && (
        <>
          <Controller
            control={form.control}
            name="locationId"
            render={({ field }) => (
              <FormField
                id="count-shelf"
                label={t("counts.form.shelf")}
                description={t(
                  "counts.form.shelfHint",
                )}
                error={fieldErrorText(
                  errors.locationId,
                  t,
                )}
              >
                <Select
                  aria-label={t(
                    "counts.form.shelf",
                  )}
                  dir={i18n.dir()}
                  disabled={
                    !values.warehouseId
                  }
                  value={
                    field.value ||
                    "all"
                  }
                  onValueChange={(next) =>
                    field.onChange(
                      next === "all"
                        ? ""
                        : (next ?? ""),
                    )
                  }
                  options={[
                    {
                      value: "all",
                      label: t(
                        "counts.form.anyShelf",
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
            )}
          />

          <Controller
            control={form.control}
            name="itemIds"
            render={({ field }) => (
              <FormField
                id="count-items"
                label={t("counts.form.items")}
                description={
                  field.value.length > 0
                    ? t(
                        "counts.form.itemsChosen",
                        {
                          count:
                            field.value
                              .length,
                        },
                      )
                    : t(
                        "counts.form.itemsHint",
                      )
                }
                error={
                  errors.itemIds?.message
                    ? t(
                        errors.itemIds.message,
                      )
                    : undefined
                }
              >
                <div className="space-y-2">
                  <div className="relative">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
                    />
                    <Input
                      id="count-items"
                      type="search"
                      value={itemSearch}
                      disabled={
                        !values.warehouseId
                      }
                      onChange={(event) =>
                        setItemSearch(
                          event.target
                            .value,
                        )
                      }
                      placeholder={t(
                        "counts.form.itemsSearch",
                      )}
                      className="ps-9"
                    />
                  </div>
                  {values.warehouseId &&
                    (visibleItems.length >
                    0 ? (
                      <div className="max-h-64 overflow-y-auto rounded-card border border-border">
                        <CheckboxList
                          aria-label={t(
                            "counts.form.items",
                          )}
                          value={field.value}
                          onValueChange={
                            field.onChange
                          }
                          isInvalid={Boolean(
                            errors.itemIds,
                          )}
                          options={visibleItems.map(
                            (item) => ({
                              value: item.id,
                              label: item.name,
                              hint: item.hint,
                            }),
                          )}
                        />
                      </div>
                    ) : (
                      <p className="type-caption text-fg-muted">
                        {t(
                          "counts.form.noItems",
                        )}
                      </p>
                    ))}
                </div>
              </FormField>
            )}
          />
        </>
      )}

      <FormField
        id="count-notes"
        label={t("counts.form.notes")}
        error={fieldErrorText(
          errors.notes,
          t,
        )}
      >
        <Textarea
          id="count-notes"
          rows={2}
          maxLength={COUNT_NOTES_MAX}
          placeholder={t(
            "counts.form.notesPlaceholder",
          )}
          {...form.register(
            "notes",
          )}
        />
      </FormField>
    </FormSheet>
  );
}
