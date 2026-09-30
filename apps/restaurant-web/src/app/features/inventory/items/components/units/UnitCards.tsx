import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  ArrowLeftRight,
  Droplets,
  Pencil,
  Scale,
  ShoppingCart,
  Star,
  Tag,
  Truck,
} from "lucide-react";

import {
  Controller,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ErrorState,
  FormField,
  IconTile,
  Input,
  Select,
  SelectableCardGroup,
  Skeleton,
  Spinner,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../../lib/server-errors";

import {
  useDebouncedValue,
} from "../../../../../lib/use-debounced-value";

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
  readQtyInput,
} from "../../../inventory-format";

import {
  densityFormSchema,
  readNumber,
  type DensityFormValues,
} from "../../../uom/uom-logic";

import {
  useConversion,
  useDefaultUnits,
  useDensity,
  useSetDefaultUnits,
  useSetDensity,
} from "../../../uom/uom.queries";

import {
  DENSITY_SOURCES,
  type DefaultUnits,
  type ItemUnit,
} from "../../../uom/uom.types";

import {
  useInventoryLookups,
} from "../../../use-inventory-lookups";

import type {
  Item,
} from "../../items.types";

/*
 * A titled card for the Units tab.
 */
export function UnitsCard({
  icon,
  title,
  description,
  action,
  children,
}: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-card border border-border bg-surface p-5 shadow-sm dark:shadow-none">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <IconTile
            icon={icon}
            size="md"
          />
          <div className="min-w-0">
            <h3 className="type-body font-semibold text-fg">
              {title}
            </h3>
            {description && (
              <p className="type-body-sm text-fg-secondary">
                {description}
              </p>
            )}
          </div>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function useShowError() {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  return (error: unknown) => {
    const mapped =
      mapServerError(
        error,
      );

    toast.error(
      t(
        mapped.alert?.messageKey ??
          "server.GENERIC",
        mapped.alert?.values,
      ),
    );
  };
}

/*
 * ==========================================
 * DEFAULT UNITS
 * ==========================================
 *
 * GET / PUT …/items/:id/default-units (§10)
 * The unit suggested when buying, taking out
 * and selling. Only units linked to the item
 * can be chosen; "sale" can be cleared
 * (null). Only changed fields are sent.
 */
const DEFAULT_ROLES = [
  { key: "purchase", icon: <Truck /> },
  { key: "issue", icon: <ShoppingCart /> },
  { key: "sale", icon: <Tag /> },
] as const;

const NONE = "__none__";

export function DefaultUnitsCard({
  item,
  links,
  canConfigure,
}: {
  item: Item;
  links: readonly ItemUnit[];
  canConfigure: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const query =
    useDefaultUnits(
      item.id,
      canConfigure,
    );

  const save =
    useSetDefaultUnits(item.id);

  const showError =
    useShowError();

  /*
   * What people changed, over the saved
   * values.
   */
  const [
    edits,
    setEdits,
  ] =
    useState<Partial<DefaultUnits>>({});

  const draft: DefaultUnits | null =
    query.data
      ? {
          ...query.data,
          ...edits,
        }
      : null;

  const setDraft =
    (next: DefaultUnits) =>
      setEdits(next);

  if (!canConfigure) {
    return null;
  }

  const changed =
    Boolean(draft && query.data) &&
    DEFAULT_ROLES.some(
      ({ key }) =>
        draft?.[key] !==
        query.data?.[key],
    );

  async function onSave() {
    if (!draft || !query.data) {
      return;
    }

    const body: Record<string, string | null> = {};

    for (const { key } of DEFAULT_ROLES) {
      if (draft[key] !== query.data[key]) {
        body[`${key}_unit_id`] =
          draft[key];
      }
    }

    try {
      await save.mutateAsync(body);

      setEdits({});

      toast.success(
        t("defaults.saved"),
      );
    } catch (error) {
      showError(error);
    }
  }

  return (
    <UnitsCard
      icon={<Star />}
      title={t("defaults.title")}
      description={t(
        "defaults.description",
      )}
      action={
        <Button
          size="sm"
          disabled={
            !changed ||
            save.isPending
          }
          isLoading={save.isPending}
          loadingText={t(
            "common.saving",
          )}
          onClick={() => {
            void onSave();
          }}
        >
          {t("common.save")}
        </Button>
      }
    >
      {query.isPending || !draft ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-16 rounded-card" />
          <Skeleton className="h-16 rounded-card" />
          <Skeleton className="h-16 rounded-card" />
        </div>
      ) : query.isError ? (
        <ErrorState
          title={tCommon("composite.errorTitle")}
          description={tCommon(
            "composite.errorDescription",
          )}
          retryLabel={tCommon("composite.retry")}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {DEFAULT_ROLES.map(
            ({ key, icon }) => (
              <FormField
                key={key}
                id={`default-${key}`}
                label={
                  <span className="inline-flex items-center gap-1.5 [&>svg]:size-3.5 [&>svg]:text-brand-primary">
                    {icon}
                    {t(`roles.${key}.label`)}
                  </span>
                }
                description={t(
                  `defaults.${key}Hint`,
                )}
              >
                <Select
                  aria-label={t(
                    `roles.${key}.label`,
                  )}
                  dir={i18n.dir()}
                  value={
                    draft[key] ?? NONE
                  }
                  onValueChange={(next) =>
                    setDraft({
                      ...draft,
                      [key]:
                        next === NONE
                          ? null
                          : next,
                    })
                  }
                  options={[
                    ...(key === "sale"
                      ? [
                          {
                            value: NONE,
                            label: t(
                              "defaults.none",
                            ),
                          },
                        ]
                      : draft[key] === null
                        ? [
                            {
                              value: NONE,
                              label: t(
                                "defaults.baseFallback",
                                {
                                  unit: lookups.unitName(
                                    item.baseUomId,
                                  ),
                                },
                              ),
                            },
                          ]
                        : []),
                    ...links.map(
                      (link) => ({
                        value:
                          link.unitId,
                        label:
                          lookups.unitName(
                            link.unitId,
                          ),
                      }),
                    ),
                  ]}
                />
              </FormField>
            ),
          )}
        </div>
      )}
    </UnitsCard>
  );
}

/*
 * ==========================================
 * DENSITY
 * ==========================================
 *
 * GET / PUT …/items/:id/density (§14)
 * Mass per volume (olive oil: 0.92 kg per
 * L) — lets the server convert weight ↔
 * volume for this item. No density yet →
 * a friendly empty state.
 */
export function DensityCard({
  item,
  canConfigure,
}: {
  item: Item;
  canConfigure: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const query =
    useDensity(
      item.id,
      canConfigure,
    );

  const [
    editing,
    setEditing,
  ] =
    useState(false);

  if (!canConfigure) {
    return null;
  }

  const density =
    query.data;

  return (
    <UnitsCard
      icon={<Droplets />}
      title={t("density.title")}
      description={t(
        "density.description",
      )}
      action={
        query.isSuccess && (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setEditing(true)
            }
          >
            <Pencil
              aria-hidden="true"
              className="size-4"
            />
            {density
              ? t("density.edit")
              : t("density.set")}
          </Button>
        )
      }
    >
      {query.isPending ? (
        <Skeleton className="h-16 rounded-card" />
      ) : query.isError ? (
        <ErrorState
          title={tCommon("composite.errorTitle")}
          description={tCommon(
            "composite.errorDescription",
          )}
          retryLabel={tCommon("composite.retry")}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : density ? (
        <div className="flex flex-wrap items-center gap-3 rounded-card bg-brand-soft px-4 py-3">
          <p className="type-body font-bold tabular-nums text-fg">
            {t("density.value", {
              volume: `1 ${lookups.unitShort(
                density.volumeUnitId,
              )}`,
              mass: `${formatQty(
                density.value,
                lookups.locale,
              )} ${lookups.unitShort(
                density.massUnitId,
              )}`,
            })}
          </p>
          <span className="type-caption text-fg-secondary">
            {t(
              `density.sources.${density.source}`,
            )}
          </span>
        </div>
      ) : (
        <p className="rounded-card border border-dashed border-border px-4 py-3 type-body-sm text-fg-secondary">
          {t("density.none")}
        </p>
      )}

      <DensitySheet
        open={editing}
        onOpenChange={setEditing}
        item={item}
        initial={density ?? null}
      />
    </UnitsCard>
  );
}

function DensitySheet({
  open,
  onOpenChange,
  item,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: Item;
  initial: {
    value: string;
    massUnitId: string;
    volumeUnitId: string;
    source: DensityFormValues["source"];
  } | null;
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

  const save =
    useSetDensity(item.id);

  const start: DensityFormValues = {
    value: initial
      ? String(
          Number(initial.value),
        )
      : "",
    massUnitId:
      initial?.massUnitId ?? "",
    volumeUnitId:
      initial?.volumeUnitId ?? "",
    source:
      initial?.source ?? "manual",
  };

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<DensityFormValues>({
      schema:
        densityFormSchema,
      defaultValues:
        start,
      fieldCodes: {
        INVALID_DENSITY_VALUE:
          "value",
        DENSITY_NOT_APPLICABLE:
          "massUnitId",
        CATEGORY_MISMATCH:
          "massUnitId",
      },
    });

  useEffect(() => {
    if (open) {
      form.reset(start);
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  /*
   * Without uom.category.view we can't tell
   * weight from volume: list every unit and
   * let the server check (CATEGORY_MISMATCH).
   */
  const hasDimensions =
    lookups.categories.length > 0;

  const dimensionOf =
    (unitId: string) =>
      lookups.categoryById.get(
        lookups.unitById.get(unitId)
          ?.categoryId ?? "",
      )?.dimension;

  const onSubmit =
    submit(
      async (values) => {
        await save.mutateAsync({
          density_value:
            readNumber(values.value),
          mass_unit_id:
            values.massUnitId,
          volume_unit_id:
            values.volumeUnitId,
          source: values.source,
        });

        toast.success(
          t("density.saved", {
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
      title={t("density.sheetTitle", {
        item: item.name,
      })}
      description={t(
        "density.sheetDescription",
      )}
      submitLabel={t("common.save")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="density-value"
        label={t("density.valueLabel")}
        required
        description={t(
          "density.valueHint",
        )}
        error={fieldErrorText(
          errors.value,
          t,
        )}
      >
        <Input
          id="density-value"
          inputMode="decimal"
          dir="ltr"
          autoComplete="off"
          placeholder="0.92"
          className="text-lg font-semibold tabular-nums"
          {...form.register("value")}
        />
      </FormField>

      <div className="grid gap-3 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="massUnitId"
          render={({ field }) => (
            <FormField
              id="density-mass"
              label={t("density.mass")}
              required
              error={fieldErrorText(
                errors.massUnitId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "density.mass",
                )}
                dir={i18n.dir()}
                value={
                  field.value ||
                  undefined
                }
                onValueChange={
                  field.onChange
                }
                placeholder={t(
                  "density.pick",
                )}
                options={lookups.units
                  .filter(
                    (unit) =>
                      unit.isActive &&
                      (!hasDimensions || dimensionOf(unit.id) === "weight"),
                  )
                  .map((unit) => ({
                    value: unit.id,
                    label:
                      lookups.unitName(
                        unit.id,
                      ),
                  }))}
              />
            </FormField>
          )}
        />

        <Controller
          control={form.control}
          name="volumeUnitId"
          render={({ field }) => (
            <FormField
              id="density-volume"
              label={t("density.volume")}
              required
              error={fieldErrorText(
                errors.volumeUnitId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "density.volume",
                )}
                dir={i18n.dir()}
                value={
                  field.value ||
                  undefined
                }
                onValueChange={
                  field.onChange
                }
                placeholder={t(
                  "density.pick",
                )}
                options={lookups.units
                  .filter(
                    (unit) =>
                      unit.isActive &&
                      (!hasDimensions || dimensionOf(unit.id) === "volume"),
                  )
                  .map((unit) => ({
                    value: unit.id,
                    label:
                      lookups.unitName(
                        unit.id,
                      ),
                  }))}
              />
            </FormField>
          )}
        />
      </div>

      <Controller
        control={form.control}
        name="source"
        render={({ field }) => (
          <div className="grid gap-2">
            <p className="type-label font-medium text-fg">
              {t("density.source")}
            </p>
            <SelectableCardGroup
              aria-label={t(
                "density.source",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={
                field.onChange
              }
              className="grid gap-2 sm:grid-cols-3"
              options={DENSITY_SOURCES.map(
                (source) => ({
                  value: source,
                  title: t(
                    `density.sources.${source}`,
                  ),
                }),
              )}
            />
          </div>
        )}
      />
    </FormSheet>
  );
}

/*
 * ==========================================
 * TRY A CONVERSION
 * ==========================================
 *
 * POST /units-of-measure/convert (§11, §15)
 * — "5 kg = 5000 g", "500 mL = 0.46 kg" (with
 * density). The path shows how the server
 * got there (ML → DENSITY → KG).
 */
export function ConversionCard({
  item,
  links,
  canConvert,
}: {
  item: Item;
  links: readonly ItemUnit[];
  canConvert: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const [
    qty,
    setQty,
  ] =
    useState("1");

  const [
    from,
    setFrom,
  ] =
    useState("");

  const [
    to,
    setTo,
  ] =
    useState(item.baseUomId);

  /*
   * Any linked unit, plus the other units of
   * the same kind (kg ↔ g) and — with a
   * density — across weight / volume.
   */
  const unitIds = [
    ...new Set([
      item.baseUomId,
      ...links.map(
        (link) => link.unitId,
      ),
    ]),
  ];

  const fromId =
    from ||
    unitIds.find(
      (id) =>
        id !== item.baseUomId,
    ) ||
    item.baseUomId;

  const typed =
    readQtyInput(qty);

  const body =
    useDebouncedValue(
      typed && fromId && to
        ? {
            item_id: item.id,
            from_unit_id: fromId,
            to_unit_id: to,
            qty: typed,
          }
        : null,
      300,
    );

  const result =
    useConversion(
      body,
      canConvert,
    );

  if (!canConvert) {
    return null;
  }

  const options =
    unitIds.map((id) => ({
      value: id,
      label:
        lookups.unitName(id),
    }));

  const errorKey =
    result.isError
      ? mapServerError(result.error)
          .alert?.messageKey
      : undefined;

  return (
    <UnitsCard
      icon={<ArrowLeftRight />}
      title={t("convert.title")}
      description={t(
        "convert.description",
      )}
    >
      <div className="grid items-end gap-3 sm:grid-cols-[8rem_1fr_auto_1fr]">
        <FormField
          id="convert-qty"
          label={t("convert.qty")}
        >
          <Input
            id="convert-qty"
            inputMode="decimal"
            dir="ltr"
            value={qty}
            onChange={(event) =>
              setQty(
                event.target.value,
              )
            }
            className="font-semibold tabular-nums"
          />
        </FormField>
        <FormField
          id="convert-from"
          label={t("convert.from")}
        >
          <Select
            aria-label={t("convert.from")}
            dir={i18n.dir()}
            value={fromId}
            onValueChange={setFrom}
            options={options}
          />
        </FormField>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t("convert.swap")}
          className="mb-1 justify-self-center"
          onClick={() => {
            setFrom(to);
            setTo(fromId);
          }}
        >
          <ArrowLeftRight
            aria-hidden="true"
            className="size-4"
          />
        </Button>
        <FormField
          id="convert-to"
          label={t("convert.to")}
        >
          <Select
            aria-label={t("convert.to")}
            dir={i18n.dir()}
            value={to}
            onValueChange={setTo}
            options={options}
          />
        </FormField>
      </div>

      <div
        aria-live="polite"
        className="mt-4 flex min-h-14 flex-wrap items-center gap-3 rounded-card bg-surface-muted/70 px-4 py-3"
      >
        <Scale
          aria-hidden="true"
          className="size-5 shrink-0 text-brand-primary"
        />
        {!body ? (
          <p className="type-body-sm text-fg-muted">
            {t("convert.enterQty")}
          </p>
        ) : result.isFetching &&
          !result.data ? (
          <Spinner
            size="sm"
            label={t("convert.working")}
          />
        ) : errorKey ? (
          <p className="type-body-sm text-danger">
            {tErrors(errorKey)}
          </p>
        ) : result.data ? (
          <div className="min-w-0">
            <p className="type-body font-bold tabular-nums text-fg">
              {lookups.qtyWithUnit(
                result.data.qty_input,
                body.from_unit_id,
              )}{" "}
              ={" "}
              <span className="text-brand-primary">
                {lookups.qtyWithUnit(
                  result.data.qty_converted,
                  body.to_unit_id,
                )}
              </span>
            </p>
            {result.data.conversion_path
              .length > 2 && (
              <p
                dir="ltr"
                className="font-mono type-caption text-fg-muted rtl:text-end"
              >
                {result.data.conversion_path.join(
                  " → ",
                )}
              </p>
            )}
          </div>
        ) : null}
      </div>
    </UnitsCard>
  );
}
