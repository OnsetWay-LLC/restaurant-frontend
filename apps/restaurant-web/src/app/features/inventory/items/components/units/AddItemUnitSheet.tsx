import {
  useEffect,
} from "react";

import {
  Equal,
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
  CheckboxList,
  Combobox,
  FormField,
  Input,
  SegmentedControl,
  toast,
} from "@onsetway/ui";

import {
  useServerForm,
} from "../../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../../security/users/components/field-error";

import {
  formatQty,
} from "../../../inventory-format";

import {
  UnitPicker,
} from "../../../uom/components/UnitPicker";

import {
  itemUnitFormSchema,
  readNumber,
  type ItemUnitFormValues,
} from "../../../uom/uom-logic";

import {
  useAddItemUnit,
} from "../../../uom/uom.queries";

import {
  OPERATIONAL_ROLES,
  type ItemUnit,
} from "../../../uom/uom.types";

import {
  useInventoryLookups,
} from "../../../use-inventory-lookups";

import type {
  Item,
} from "../../items.types";

const MAX_LEVEL = 4;

const EMPTY: ItemUnitFormValues = {
  mode: "simple",
  unitId: "",
  parentLinkId: "",
  factor: "",
  roles: [],
};

/*
 * ==========================================
 * ADD A UNIT TO AN ITEM
 * ==========================================
 *
 * POST /units-of-measure/items/:id/units
 * (uom.item-unit.configure, UOM §7–8)
 *
 * Simple  — relative to the base unit:
 *   "1 kg = 1000 g"   { unit_id, factor_to_base }
 * Pack    — inside another unit of the item:
 *   "1 carton = 10 boxes"
 *   { unit_id, parent_item_unit_id,
 *     factor_to_parent } — the server works
 *   out the total (240 pieces); at most 5
 *   levels.
 *
 * Roles say where the unit is used: buying
 * (purchase), taking out (issue), selling
 * (sale). "alternate" is always sent.
 */
export function AddItemUnitSheet({
  open,
  onOpenChange,
  item,
  links,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: Item;
  links: readonly ItemUnit[];
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const add =
    useAddItemUnit(item.id);

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<ItemUnitFormValues>({
      schema:
        itemUnitFormSchema,
      defaultValues:
        EMPTY,
      fieldCodes: {
        ALTERNATE_UNIT_ALREADY_LINKED:
          "unitId",
        UNIT_INACTIVE:
          "unitId",
        UNIT_NOT_FOUND:
          "unitId",
        CATEGORY_MISMATCH:
          "unitId",
        INVALID_FACTOR:
          "factor",
        PARENT_UNIT_NOT_FOUND:
          "parentLinkId",
        MAX_UNIT_LEVELS_EXCEEDED:
          "parentLinkId",
        CIRCULAR_UNIT_HIERARCHY:
          "parentLinkId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  useEffect(() => {
    if (open) {
      form.reset(EMPTY);
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const values =
    useWatch({
      control:
        form.control,
    }) as ItemUnitFormValues;

  const linkedUnitIds =
    new Set(
      links.map(
        (link) => link.unitId,
      ),
    );

  const parent =
    links.find(
      (link) =>
        link.id ===
        values.parentLinkId,
    );

  const newName =
    values.unitId
      ? lookups.unitName(
          values.unitId,
        )
      : t("itemUnits.add.thisUnit");

  const referenceUnitId =
    values.mode === "compound"
      ? parent?.unitId
      : item.baseUomId;

  const referenceName =
    referenceUnitId
      ? lookups.unitShort(
          referenceUnitId,
        )
      : "…";

  const factor =
    readNumber(
      values.factor ?? "",
    );

  const factorValid =
    Number.isFinite(factor) &&
    factor > 0;

  const onSubmit =
    submit(
      async (form_) => {
        const roles = [
          "alternate" as const,
          ...form_.roles,
        ];

        await add.mutateAsync(
          form_.mode === "compound"
            ? {
                unit_id: form_.unitId,
                parent_item_unit_id:
                  form_.parentLinkId,
                factor_to_parent:
                  readNumber(form_.factor),
                roles,
              }
            : {
                unit_id: form_.unitId,
                factor_to_base:
                  readNumber(form_.factor),
                roles,
              },
        );

        toast.success(
          t("itemUnits.add.saved", {
            unit: lookups.unitName(
              form_.unitId,
            ),
            item: item.name,
          }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("itemUnits.add.title", {
        item: item.name,
      })}
      description={t(
        "itemUnits.add.description",
      )}
      submitLabel={t(
        "itemUnits.add.submit",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <Controller
        control={form.control}
        name="mode"
        render={({ field }) => (
          <FormField
            id="item-unit-mode"
            label={t("itemUnits.add.mode")}
            description={
              field.value === "compound"
                ? t("itemUnits.add.compoundHint")
                : t("itemUnits.add.simpleHint")
            }
          >
            <SegmentedControl
              aria-label={t(
                "itemUnits.add.mode",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(next) => {
                field.onChange(next);
                form.setValue(
                  "parentLinkId",
                  "",
                );
              }}
              options={[
                {
                  value: "simple",
                  label: t(
                    "itemUnits.add.simple",
                  ),
                },
                {
                  value: "compound",
                  label: t(
                    "itemUnits.add.compound",
                  ),
                },
              ]}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="unitId"
        render={({ field }) => (
          <FormField
            id="item-unit-unit"
            label={t("itemUnits.add.unit")}
            required
            description={t(
              "itemUnits.add.unitHint",
            )}
            error={fieldErrorText(
              errors.unitId,
              t,
            )}
          >
            <UnitPicker
              id="item-unit-unit"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isInvalid={Boolean(
                errors.unitId,
              )}
              include={(unit) =>
                !linkedUnitIds.has(
                  unit.id,
                )
              }
              placeholder={t(
                "itemUnits.add.unitPlaceholder",
              )}
            />
          </FormField>
        )}
      />

      {values.mode === "compound" && (
        <Controller
          control={form.control}
          name="parentLinkId"
          render={({ field }) => (
            <FormField
              id="item-unit-parent"
              label={t(
                "itemUnits.add.parent",
              )}
              required
              description={t(
                "itemUnits.add.parentHint",
              )}
              error={fieldErrorText(
                errors.parentLinkId,
                t,
              )}
            >
              <Combobox
                id="item-unit-parent"
                options={links.map(
                  (link) => ({
                    value: link.id,
                    label:
                      lookups.unitName(
                        link.unitId,
                      ),
                    description:
                      link.unitId ===
                      item.baseUomId
                        ? t("itemUnits.base")
                        : t(
                            "itemUnits.equalsBase",
                            {
                              factor: formatQty(
                                link.factorToBase,
                                lookups.locale,
                              ),
                              base: lookups.unitShort(
                                item.baseUomId,
                              ),
                            },
                          ),
                    disabled:
                      link.levelOrder >=
                      MAX_LEVEL,
                  }),
                )}
                value={field.value}
                onValueChange={
                  field.onChange
                }
                onBlur={field.onBlur}
                isInvalid={Boolean(
                  errors.parentLinkId,
                )}
                placeholder={t(
                  "itemUnits.add.parentPlaceholder",
                )}
                emptyLabel={t(
                  "picker.noMatches",
                )}
              />
            </FormField>
          )}
        />
      )}

      <FormField
        id="item-unit-factor"
        label={t(
          "itemUnits.add.factor",
          {
            unit: newName,
            reference:
              referenceName,
          },
        )}
        required
        error={fieldErrorText(
          errors.factor,
          t,
        )}
      >
        <Input
          id="item-unit-factor"
          inputMode="decimal"
          dir="ltr"
          autoComplete="off"
          placeholder="24"
          className="text-lg font-semibold tabular-nums"
          {...form.register("factor")}
        />
      </FormField>

      {/* "1 carton = 24 kg" */}
      <div
        aria-live="polite"
        className="flex items-center justify-center gap-3 rounded-card border border-brand-primary/25 bg-brand-soft px-4 py-4 text-center"
      >
        <span className="type-body font-semibold text-fg">
          1 {newName}
        </span>
        <Equal
          aria-hidden="true"
          className="size-4 text-brand-primary"
        />
        <span className="type-body font-bold tabular-nums text-brand-primary">
          {factorValid
            ? formatQty(
                factor,
                lookups.locale,
              )
            : "?"}{" "}
          {referenceName}
        </span>
      </div>

      <Controller
        control={form.control}
        name="roles"
        render={({ field }) => (
          <FormField
            id="item-unit-roles"
            label={t("itemUnits.add.roles")}
            description={t(
              "itemUnits.add.rolesHint",
            )}
          >
            <CheckboxList
              aria-label={t(
                "itemUnits.add.roles",
              )}
              value={field.value}
              onValueChange={(next) =>
                field.onChange(
                  next.filter((role) =>
                    (
                      OPERATIONAL_ROLES as readonly string[]
                    ).includes(role),
                  ),
                )
              }
              options={OPERATIONAL_ROLES.map(
                (role) => ({
                  value: role,
                  label: t(
                    `roles.${role}.label`,
                  ),
                  hint: t(
                    `roles.${role}.hint`,
                  ),
                }),
              )}
            />
          </FormField>
        )}
      />
    </FormSheet>
  );
}
