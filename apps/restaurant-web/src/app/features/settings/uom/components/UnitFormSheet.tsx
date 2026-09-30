import {
  useEffect,
  useMemo,
} from "react";

import {
  Equal,
  Lock,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Combobox,
  FormField,
  InfoBanner,
  Input,
  Select,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  codeFromName,
} from "../../../../lib/random-code";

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
} from "../../../inventory/inventory-format";

import {
  categoryLabel,
  changedFields,
  readNumber,
  unitFormSchema,
  type UnitFormValues,
} from "../../../inventory/uom/uom-logic";

import {
  useCreateUnit,
  useUpdateUnit,
} from "../../../inventory/uom/uom.queries";

import type {
  Unit,
} from "../../../inventory/uom/uom.types";

import {
  useInventoryLookups,
} from "../../../inventory/use-inventory-lookups";

const DECIMALS = [0, 1, 2, 3, 4, 5, 6];

/*
 * ==========================================
 * NEW / EDIT UNIT
 * ==========================================
 *
 * Create: POST /units-of-measure/units
 *   (uom.unit.create, §4.2) — kind
 *   (category), name, symbol, how many of the
 *   kind's base unit it holds (> 0), decimals,
 *   fractions allowed. The unique code is made
 *   here and never shown (retry on
 *   UNIT_CODE_DUPLICATE).
 * Edit:   PATCH /units-of-measure/units/:id
 *   (uom.unit.configure, §4.3) — name, symbol,
 *   decimals, fractions; only what changed.
 *   Kind and factor are fixed. System units
 *   are read-only (never opened here).
 */
export function UnitFormSheet({
  open,
  onOpenChange,
  unit,
  defaultCategoryId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /*
   * null = new unit.
   */
  unit: Unit | null;

  defaultCategoryId?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const isEdit =
    unit !== null;

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const create =
    useCreateUnit();

  const update =
    useUpdateUnit(
      unit?.id ?? "",
    );

  const initial =
    useMemo<UnitFormValues>(
      () =>
        unit
          ? {
              categoryId: unit.categoryId,
              name: unit.name,
              symbol: unit.symbol ?? "",
              factor: String(
                Number(unit.factorToCategoryBase),
              ),
              decimals: unit.decimalPlaces,
              allowFractional:
                unit.allowFractional,
            }
          : {
              categoryId:
                defaultCategoryId ?? "",
              name: "",
              symbol: "",
              factor: "",
              decimals: 2,
              allowFractional: true,
            },
      [unit, defaultCategoryId],
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<UnitFormValues>({
      schema:
        unitFormSchema,
      defaultValues:
        initial,
      fieldCodes: {
        INVALID_FACTOR:
          "factor",
        UOM_CATEGORY_NOT_FOUND:
          "categoryId",
        CATEGORY_INACTIVE:
          "categoryId",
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
      form.reset(initial);
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, unit?.id]);

  const values =
    useWatch({
      control:
        form.control,
    }) as UnitFormValues;

  const category =
    lookups.categoryById.get(
      values.categoryId,
    );

  const baseShort =
    category?.baseUnitId
      ? lookups.unitShort(
          category.baseUnitId,
        )
      : t("units.form.categoryBase");

  const factor =
    readNumber(
      values.factor ?? "",
    );

  const editPatch =
    unit
      ? changedFields(
          {
            name: unit.name,
            symbol: unit.symbol ?? "",
            decimal_places:
              unit.decimalPlaces,
            allow_fractional:
              unit.allowFractional,
          },
          {
            name: (values.name ?? "").trim(),
            symbol: (values.symbol ?? "").trim(),
            decimal_places:
              values.allowFractional
                ? values.decimals
                : 0,
            allow_fractional:
              values.allowFractional,
          },
        )
      : {};

  const onSubmit =
    submit(
      async (form_) => {
        if (unit) {
          if (
            Object.keys(editPatch)
              .length > 0
          ) {
            await update.mutateAsync(
              editPatch,
            );
          }

          toast.success(
            t("units.form.saved", {
              name: form_.name.trim(),
            }),
          );
        } else {
          for (
            let attempt = 0;
            ;
            attempt += 1
          ) {
            try {
              await create.mutateAsync({
                category_id:
                  form_.categoryId,
                code: codeFromName(
                  form_.name,
                  {
                    prefix: "UNIT",
                    attempt,
                  },
                ),
                name: form_.name.trim(),
                symbol: form_.symbol.trim(),
                factor_to_category_base:
                  readNumber(form_.factor),
                decimal_places:
                  form_.allowFractional
                    ? form_.decimals
                    : 0,
                allow_fractional:
                  form_.allowFractional,
              });

              break;
            } catch (error) {
              if (
                attempt < 2 &&
                toApiError(error).code ===
                  "UNIT_CODE_DUPLICATE"
              ) {
                continue;
              }

              throw error;
            }
          }

          toast.success(
            t("units.form.created", {
              name: form_.name.trim(),
            }),
          );
        }

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        isEdit
          ? t("units.form.editTitle", {
              name: unit.name,
            })
          : t("units.form.createTitle")
      }
      description={
        isEdit
          ? undefined
          : t(
              "units.form.createDescription",
            )
      }
      submitLabel={
        isEdit
          ? t("common.save")
          : t("units.form.create")
      }
      submitDisabled={
        isEdit &&
        Object.keys(editPatch)
          .length === 0
      }
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      {isEdit ? (
        <InfoBanner
          tone="neutral"
          icon={<Lock />}
          title={t("units.form.fixedTitle", {
            category: category
              ? categoryLabel(
                  category,
                  t,
                )
              : "—",
            factor: formatQty(
              unit.factorToCategoryBase,
              lookups.locale,
            ),
            base: baseShort,
          })}
          description={t(
            "units.form.fixedDescription",
          )}
        />
      ) : (
        <Controller
          control={form.control}
          name="categoryId"
          render={({ field }) => (
            <FormField
              id="unit-category"
              label={t(
                "units.fields.category",
              )}
              required
              description={t(
                "units.form.categoryHint",
              )}
              error={fieldErrorText(
                errors.categoryId,
                t,
              )}
            >
              <Combobox
                id="unit-category"
                options={lookups.categories
                  .filter(
                    (option) =>
                      option.isActive,
                  )
                  .map((option) => ({
                    value: option.id,
                    label: categoryLabel(
                      option,
                      t,
                    ),
                    description: t(
                      `dimensions.${option.dimension}`,
                    ),
                  }))}
                value={field.value}
                onValueChange={
                  field.onChange
                }
                onBlur={field.onBlur}
                isInvalid={Boolean(
                  errors.categoryId,
                )}
                placeholder={t(
                  "units.form.categoryPlaceholder",
                )}
                emptyLabel={t(
                  "picker.noMatches",
                )}
              />
            </FormField>
          )}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
        <FormField
          id="unit-name"
          label={t("units.fields.name")}
          required
          error={fieldErrorText(
            errors.name,
            t,
          )}
        >
          <Input
            id="unit-name"
            autoComplete="off"
            maxLength={100}
            placeholder={t(
              "units.form.namePlaceholder",
            )}
            {...form.register("name")}
          />
        </FormField>

        <FormField
          id="unit-symbol"
          label={t("units.fields.symbol")}
          required
          error={fieldErrorText(
            errors.symbol,
            t,
          )}
        >
          <Input
            id="unit-symbol"
            autoComplete="off"
            maxLength={20}
            placeholder="bag25"
            {...form.register("symbol")}
          />
        </FormField>
      </div>

      {!isEdit && (
        <>
          <FormField
            id="unit-factor"
            label={t("units.fields.factor", {
              base: baseShort,
            })}
            required
            description={t(
              "units.form.factorHint",
            )}
            error={fieldErrorText(
              errors.factor,
              t,
            )}
          >
            <Input
              id="unit-factor"
              inputMode="decimal"
              dir="ltr"
              autoComplete="off"
              placeholder="25"
              className="text-lg font-semibold tabular-nums"
              {...form.register("factor")}
            />
          </FormField>

          <div
            aria-live="polite"
            className="flex items-center justify-center gap-3 rounded-card border border-brand-primary/25 bg-brand-soft px-4 py-4"
          >
            <span className="type-body font-semibold text-fg">
              1{" "}
              {(values.name ?? "").trim() ||
                t("units.form.thisUnit")}
            </span>
            <Equal
              aria-hidden="true"
              className="size-4 text-brand-primary"
            />
            <span className="type-body font-bold tabular-nums text-brand-primary">
              {Number.isFinite(factor) &&
              factor > 0
                ? formatQty(
                    factor,
                    lookups.locale,
                  )
                : "?"}{" "}
              {baseShort}
            </span>
          </div>
        </>
      )}

      <Controller
        control={form.control}
        name="allowFractional"
        render={({ field }) => (
          <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3.5">
            <span>
              <span className="block type-body-sm font-medium text-fg">
                {t("units.fields.fractional")}
              </span>
              <span className="block type-caption text-fg-secondary">
                {field.value
                  ? t("units.form.fractionalOn")
                  : t("units.form.fractionalOff")}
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

      {values.allowFractional && (
        <Controller
          control={form.control}
          name="decimals"
          render={({ field }) => (
            <FormField
              id="unit-decimals"
              label={t(
                "units.fields.decimals",
              )}
              description={t(
                "units.form.decimalsHint",
                {
                  example: formatQty(
                    3.3355,
                    lookups.locale,
                  ),
                  rounded: new Intl.NumberFormat(
                    lookups.locale,
                    {
                      minimumFractionDigits:
                        field.value,
                      maximumFractionDigits:
                        field.value,
                    },
                  ).format(3.3355),
                },
              )}
            >
              <Select
                aria-label={t(
                  "units.fields.decimals",
                )}
                dir={i18n.dir()}
                value={String(
                  field.value,
                )}
                onValueChange={(next) =>
                  field.onChange(
                    Number(next),
                  )
                }
                options={DECIMALS.map(
                  (count) => ({
                    value: String(count),
                    label: t(
                      "units.decimalsOption",
                      {
                        count,
                      },
                    ),
                  }),
                )}
              />
            </FormField>
          )}
        />
      )}
    </FormSheet>
  );
}
