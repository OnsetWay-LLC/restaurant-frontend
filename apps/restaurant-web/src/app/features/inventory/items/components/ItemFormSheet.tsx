import {
  useEffect,
  useMemo,
  useRef,
} from "react";

import {
  Building2,
  Lightbulb,
  Lock,
  MapPin,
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
  SelectableCardGroup,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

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
  UnitPicker,
} from "../../uom/components/UnitPicker";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  buildItemPatch,
  itemFormSchema,
  NAME_MAX,
  NEW_ITEM,
  normalizeSku,
  SKU_MAX,
  suggestSku,
  toCreateItemRequest,
  type ItemFormValues,
} from "../item-logic";

import {
  useCreateItem,
  useUpdateItem,
} from "../items.queries";

import {
  COSTING_METHODS,
  type Item,
} from "../items.types";

/*
 * ==========================================
 * NEW / EDIT ITEM
 * ==========================================
 *
 * Create: POST /inventory/items (Items §2)
 *   name, SKU, base unit, where it's used
 *   (whole restaurant or one branch), costing
 * Edit:   PATCH /inventory/items/:id (§5)
 *   name and SKU only — what changed
 *
 * - The SKU starts from the name (people can
 *   change it); upper-case like the server
 *   saves it. Taken → shown on the field.
 * - The base unit is the smallest unit the
 *   item is counted or weighed in; other
 *   units (box, carton) are added on the
 *   item's Units tab. It's linked by the
 *   server on creation (UOM §5.0).
 * - Batch tracking stays off (not built, §7).
 * - Base unit, branch and costing can't
 *   change here after creation (§5 table).
 */
export function ItemFormSheet({
  open,
  onOpenChange,
  item,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /*
   * null = new item.
   */
  item: Item | null;

  onCreated?: (item: Item) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const isEdit =
    item !== null;

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const {
    branches,
  } =
    useBranchContext();

  const createItem =
    useCreateItem();

  const updateItem =
    useUpdateItem(
      item?.id ?? "",
    );

  const initial =
    useMemo<ItemFormValues>(
      () =>
        item
          ? {
              ...NEW_ITEM,
              name: item.name,
              sku: item.sku,
              baseUomId: item.baseUomId,
              allowNegativeStock:
                item.allowNegativeStock,
            }
          : NEW_ITEM,
      [item],
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<ItemFormValues>({
      schema:
        itemFormSchema,
      defaultValues:
        initial,
      fieldCodes: {
        ITEM_SKU_DUPLICATE:
          "sku",
        UOM_INACTIVE:
          "baseUomId",
        UNIT_INACTIVE:
          "baseUomId",
        UNIT_NOT_FOUND:
          "baseUomId",
        BRANCH_NOT_FOUND:
          "branchId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  /*
   * People typed their own SKU: stop
   * suggesting one from the name.
   */
  const skuTouched =
    useRef(false);

  useEffect(() => {
    if (open) {
      form.reset(initial);
      clearAlert();
      skuTouched.current = isEdit;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.id]);

  const watched =
    useWatch({
      control:
        form.control,
    }) as ItemFormValues;

  useEffect(() => {
    if (
      isEdit ||
      skuTouched.current
    ) {
      return;
    }

    const current =
      form.getValues("sku");

    const next =
      suggestSku(
        watched.name ?? "",
      );

    /*
     * Non-Latin names get a random SKU once,
     * not a new one on every key.
     */
    if (
      next.startsWith("ITEM-") &&
      current.startsWith("ITEM-")
    ) {
      return;
    }

    form.setValue(
      "sku",
      (watched.name ?? "").trim()
        ? next
        : "",
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watched.name, isEdit]);

  const changed =
    !isEdit ||
    Object.keys(
      buildItemPatch(
        item,
        {
          name:
            watched.name ??
            "",
          sku:
            watched.sku ??
            "",
          allowNegativeStock:
            watched.allowNegativeStock,
        },
      ),
    ).length > 0;

  const onSubmit =
    submit(
      async (values) => {
        if (item) {
          const patch =
            buildItemPatch(
              item,
              values,
            );

          if (
            Object.keys(patch)
              .length > 0
          ) {
            await updateItem.mutateAsync(
              patch,
            );
          }

          toast.success(
            t("items.form.saved", {
              name: values.name.trim(),
            }),
          );
        } else {
          if (!values.baseUomId) {
            form.setError(
              "baseUomId",
              {
                message:
                  "items.form.errors.baseUnitRequired",
              },
              {
                shouldFocus: true,
              },
            );

            return;
          }

          const created =
            await createItem.mutateAsync(
              toCreateItemRequest(
                values,
              ),
            );

          toast.success(
            t("items.form.created", {
              name: created.name,
            }),
          );

          onCreated?.(created);
        }

        onOpenChange(false);
      },
    );

  const baseUnit =
    item
      ? lookups.unitOf(
          item.baseUomId,
        )
      : null;

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        isEdit
          ? t("items.form.editTitle", {
              name: item.name,
            })
          : t("items.form.createTitle")
      }
      description={
        isEdit
          ? undefined
          : t(
              "items.form.createDescription",
            )
      }
      submitLabel={
        isEdit
          ? t("common.save")
          : t("items.form.create")
      }
      submitDisabled={
        !changed ||
        (!isEdit &&
          !lookups.canViewUnits)
      }
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="item-name"
        label={t("items.fields.name")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="item-name"
          autoComplete="off"
          maxLength={NAME_MAX}
          placeholder={t(
            "items.form.namePlaceholder",
          )}
          {...form.register("name")}
        />
      </FormField>

      <Controller
        control={form.control}
        name="sku"
        render={({ field }) => (
          <FormField
            id="item-sku"
            label={t("items.fields.sku")}
            required
            description={t(
              "items.form.skuHint",
            )}
            error={fieldErrorText(
              errors.sku,
              t,
            )}
          >
            <Input
              id="item-sku"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              maxLength={SKU_MAX}
              className="font-mono uppercase tracking-wide"
              value={field.value}
              onChange={(event) => {
                skuTouched.current = true;
                field.onChange(
                  normalizeSku(
                    event.target.value,
                  ),
                );
              }}
              onBlur={field.onBlur}
            />
          </FormField>
        )}
      />

      {isEdit ? (
        <InfoBanner
          tone="neutral"
          icon={<Lock />}
          title={t("items.form.fixedTitle", {
            unit:
              baseUnit?.name ??
              t("balances.baseUnit"),
            scope: lookups.branchName(
              item.branchId,
            ),
          })}
          description={t(
            "items.form.fixedDescription",
          )}
        />
      ) : (
        <>
          {/* Base unit */}
          <Controller
            control={form.control}
            name="baseUomId"
            render={({ field }) => (
              <FormField
                id="item-base-unit"
                label={t(
                  "items.fields.baseUnit",
                )}
                required
                description={t(
                  "items.form.baseUnitHint",
                )}
                error={fieldErrorText(
                  errors.baseUomId,
                  t,
                )}
              >
                {lookups.canViewUnits ? (
                  <UnitPicker
                    id="item-base-unit"
                    value={field.value}
                    onChange={
                      field.onChange
                    }
                    onBlur={field.onBlur}
                    isInvalid={Boolean(
                      errors.baseUomId,
                    )}
                    placeholder={t(
                      "items.form.baseUnitPlaceholder",
                    )}
                  />
                ) : (
                  <InfoBanner
                    tone="warning"
                    icon={<Lock />}
                    title={t(
                      "items.form.noUnits.title",
                    )}
                    description={t(
                      "items.form.noUnits.description",
                    )}
                  />
                )}
              </FormField>
            )}
          />

          <div className="flex gap-3 rounded-card border border-brand-primary/20 bg-brand-soft px-4 py-3">
            <Lightbulb
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-brand-primary"
            />
            <p className="type-body-sm text-fg-secondary">
              {t("items.form.baseUnitTip")}
            </p>
          </div>

          {/* Where it's used */}
          <Controller
            control={form.control}
            name="scope"
            render={({ field }) => (
              <div className="grid gap-2">
                <p className="type-label font-medium text-fg">
                  {t("items.fields.scope")}
                </p>
                <SelectableCardGroup
                  aria-label={t(
                    "items.fields.scope",
                  )}
                  dir={i18n.dir()}
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(value);

                    if (
                      value ===
                      "restaurant"
                    ) {
                      form.setValue(
                        "branchId",
                        "",
                      );
                    }
                  }}
                  className="grid gap-2 sm:grid-cols-2"
                  options={[
                    {
                      value: "restaurant",
                      title: (
                        <span className="inline-flex items-center gap-2">
                          <Building2
                            aria-hidden="true"
                            className="size-4 text-brand-primary"
                          />
                          {t(
                            "items.scope.restaurant.label",
                          )}
                        </span>
                      ),
                      description: t(
                        "items.scope.restaurant.description",
                      ),
                    },
                    {
                      value: "branch",
                      title: (
                        <span className="inline-flex items-center gap-2">
                          <MapPin
                            aria-hidden="true"
                            className="size-4 text-brand-primary"
                          />
                          {t(
                            "items.scope.branch.label",
                          )}
                        </span>
                      ),
                      description: t(
                        "items.scope.branch.description",
                      ),
                    },
                  ]}
                />
              </div>
            )}
          />

          {watched.scope === "branch" && (
            <Controller
              control={form.control}
              name="branchId"
              render={({ field }) => (
                <FormField
                  id="item-branch"
                  label={t(
                    "items.fields.branch",
                  )}
                  required
                  error={fieldErrorText(
                    errors.branchId,
                    t,
                  )}
                >
                  <Combobox
                    id="item-branch"
                    options={branches.map(
                      (branch) => ({
                        value:
                          branch.id,
                        label:
                          branch.name,
                      }),
                    )}
                    value={field.value}
                    onValueChange={
                      field.onChange
                    }
                    onBlur={
                      field.onBlur
                    }
                    placeholder={t(
                      "items.form.branchPlaceholder",
                    )}
                    emptyLabel={t(
                      "common.noMatches",
                    )}
                  />
                </FormField>
              )}
            />
          )}

          {/* Costing */}
          <Controller
            control={form.control}
            name="costingMethod"
            render={({ field }) => (
              <div className="grid gap-2">
                <p className="type-label font-medium text-fg">
                  {t("items.fields.costing")}
                </p>
                <SelectableCardGroup
                  aria-label={t(
                    "items.fields.costing",
                  )}
                  dir={i18n.dir()}
                  value={field.value}
                  onValueChange={
                    field.onChange
                  }
                  className="grid gap-2 sm:grid-cols-2"
                  options={COSTING_METHODS.map(
                    (method) => ({
                      value: method,
                      title: t(
                        `warehouses.costing.${method}`,
                      ),
                      description: t(
                        `items.costing.${method}`,
                      ),
                    }),
                  )}
                />
                <p className="type-caption text-fg-muted">
                  {t("items.form.costingFixed")}
                </p>
              </div>
            )}
          />
        </>
      )}

      {/* Negative stock (Batches v1.2 §1.4, §6) */}
      <Controller
        control={form.control}
        name="allowNegativeStock"
        render={({ field }) => (
          <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3.5">
            <span>
              <span className="block type-body-sm font-medium text-fg">
                {t("items.fields.allowNegative")}
              </span>
              <span className="block type-caption text-fg-secondary">
                {field.value
                  ? t("items.form.negativeOn")
                  : t("items.form.negativeOff")}
              </span>
            </span>
            <Switch
              checked={field.value}
              onCheckedChange={
                field.onChange
              }
            />
          </label>
        )}
      />
    </FormSheet>
  );
}
