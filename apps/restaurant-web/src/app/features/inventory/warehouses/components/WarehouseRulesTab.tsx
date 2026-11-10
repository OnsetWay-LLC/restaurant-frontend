import {
  useMemo,
  useState,
} from "react";

import {
  Gauge,
  ListChecks,
  ShieldCheck,
  Thermometer,
  X,
} from "lucide-react";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ChoiceChip,
  ErrorState,
  FormField,
  Input,
  Meter,
  Select,
  SelectableCardGroup,
  Skeleton,
  StatusBadge,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
  type FormAlert,
} from "../../../../lib/server-errors";

import {
  useCanForBranch,
} from "../../../../lib/use-head-office-can";

import {
  FormAlertBox,
} from "../../../../templates/FormAlertBox";

import {
  SettingsCard,
} from "../../components/SettingsCard";

import {
  formatQty,
} from "../../inventory-format";

import {
  INV,
} from "../../inventory-permissions";

import {
  ItemPicker,
} from "../../items/components/ItemPicker";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  OCCUPANCY_TONE,
  buildRulesPatch,
  rulesToForm,
  validateRulesForm,
  type RulesFormErrors,
} from "../warehouse-rules-logic";

import {
  useAllowedItems,
  useOccupancy,
  useRemoveAllowedItem,
  useReplaceAllowedItems,
  useUpdateWarehouseRules,
  useWarehouseRules,
} from "../warehouse-rules.queries";

import {
  ALLOWED_ITEMS_MODES,
  type AllowedItem,
  type AllowedItemsMode,
  type WarehouseRules,
  type WarehouseRulesForm,
} from "../warehouse-rules.types";

import type {
  Warehouse,
} from "../warehouses.types";

/*
 * ==========================================
 * RULES TAB (one warehouse) — W4 §8
 * ==========================================
 *
 * - Occupancy: how full it is (warning at
 *   80 %, full at 100 %) — display only
 * - Rules: temperature range (°C), capacity
 *   (+ unit), allowed items mode, negative
 *   stock
 * - Allowed items: the list strict mode
 *   enforces on stock coming in
 *
 * Changes need inv.warehouse.rules.manage on
 * the warehouse's branch (the restaurant's
 * own warehouse: restaurant-wide).
 */
export function WarehouseRulesTab({
  warehouse,
}: {
  warehouse: Warehouse;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const query =
    useWarehouseRules(
      warehouse.id,
    );

  const allowed =
    useAllowedItems(
      warehouse.id,
    );

  return (
    <div className="space-y-4">
      <OccupancyCard
        warehouseId={warehouse.id}
      />

      {query.isPending || allowed.isPending ? (
        <Skeleton className="h-64 w-full rounded-card" />
      ) : query.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : (
        <>
          <RulesForm
            key={JSON.stringify(query.data)}
            warehouse={warehouse}
            rules={query.data}
            allowedCount={allowed.data?.length ?? 0}
          />
          <AllowedItemsCard
            warehouse={warehouse}
            items={allowed.data ?? []}
            mode={query.data.allowedItemsMode}
          />
        </>
      )}

      <p className="type-caption text-fg-muted">
        {t("warehouseRules.footnote")}
      </p>
    </div>
  );
}

function OccupancyCard({
  warehouseId,
}: {
  warehouseId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const query =
    useOccupancy(warehouseId);

  if (query.isPending) {
    return <Skeleton className="h-24 w-full rounded-card" />;
  }

  if (query.isError) {
    return null;
  }

  const occupancy =
    query.data;

  const tone =
    OCCUPANCY_TONE[occupancy.status] ?? "neutral";

  return (
    <SettingsCard
      icon={<Gauge />}
      title={t("warehouseRules.occupancy.title")}
      description={
        occupancy.status === "not_configured"
          ? t("warehouseRules.occupancy.notConfigured")
          : t("warehouseRules.occupancy.value", {
              occupied: lookups.qtyWithUnit(
                occupancy.occupied ?? 0,
                occupancy.capacityUnitId,
              ),
              max: lookups.qtyWithUnit(
                occupancy.maxCapacity ?? 0,
                occupancy.capacityUnitId,
              ),
            })
      }
      action={
        occupancy.status !== "not_configured" ? (
          <StatusBadge
            status={
              tone === "danger"
                ? "error"
                : tone === "warning"
                  ? "warning"
                  : "success"
            }
          >
            {t(`warehouseRules.occupancy.status.${occupancy.status}`)}
          </StatusBadge>
        ) : undefined
      }
    >
      {occupancy.status !== "not_configured" && (
        <div className="space-y-1.5">
          <Meter
            value={occupancy.percent ?? 0}
            max={100}
            tone={tone}
            label={t("warehouseRules.occupancy.title")}
          />
          <p className="flex flex-wrap justify-between gap-2 type-caption text-fg-secondary">
            <span className="tabular-nums">
              {formatQty(occupancy.percent ?? 0, lookups.locale)}%
            </span>
            {occupancy.itemsNotConvertible > 0 && (
              <span>
                {t("warehouseRules.occupancy.notConvertible", {
                  count: occupancy.itemsNotConvertible,
                })}
              </span>
            )}
          </p>
        </div>
      )}
    </SettingsCard>
  );
}

function RulesForm({
  warehouse,
  rules,
  allowedCount,
}: {
  warehouse: Warehouse;
  rules: WarehouseRules;
  allowedCount: number;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const canManage =
    useCanForBranch(
      INV.warehouseRulesManage,
      warehouse.branchId,
    ) &&
    !warehouse.isSystem &&
    !warehouse.archivedAt;

  const save =
    useUpdateWarehouseRules(
      warehouse.id,
    );

  const [
    form,
    setForm,
  ] =
    useState<WarehouseRulesForm>(
      () => rulesToForm(rules),
    );

  const [
    errors,
    setErrors,
  ] =
    useState<RulesFormErrors>({});

  const [
    alert,
    setAlert,
  ] =
    useState<FormAlert | null>(null);

  const isDirty =
    useMemo(
      () =>
        Object.keys(
          buildRulesPatch(
            rules,
            form,
          ),
        ).length > 0,
      [rules, form],
    );

  const change =
    (next: Partial<WarehouseRulesForm>) => {
      setErrors({});
      setForm((current) => ({
        ...current,
        ...next,
      }));
    };

  const error =
    (field: keyof WarehouseRulesForm) =>
      errors[field]
        ? t(errors[field])
        : undefined;

  const onSubmit =
    async () => {
      const found =
        validateRulesForm(
          form,
          allowedCount,
        );

      setErrors(found);
      setAlert(null);

      if (Object.keys(found).length > 0) {
        return;
      }

      try {
        await save.mutateAsync(
          buildRulesPatch(
            rules,
            form,
          ),
        );

        toast.success(
          t("warehouseRules.saved"),
        );
      } catch (failure) {
        setAlert(
          mapServerError(failure).alert ?? {
            messageKey: "server.GENERIC",
          },
        );
      }
    };

  const numberInput =
    (field: "tempMin" | "tempMax" | "maxCapacity", label: string, suffix?: string) => (
      <FormField
        id={`rules-${field}`}
        label={label}
        error={error(field)}
      >
        <div className="flex items-center gap-2">
          <Input
            id={`rules-${field}`}
            inputMode="decimal"
            dir="ltr"
            autoComplete="off"
            className="max-w-32 tabular-nums"
            disabled={!canManage}
            isInvalid={Boolean(errors[field])}
            placeholder={t("warehouseRules.notSet")}
            value={form[field]}
            onChange={(event) =>
              change({
                [field]:
                  event.target.value,
              })
            }
          />
          {suffix && (
            <span className="type-body-sm text-fg-secondary">
              {suffix}
            </span>
          )}
        </div>
      </FormField>
    );

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit();
      }}
      className="space-y-4"
    >
      <FormAlertBox alert={alert} />

      <SettingsCard
        icon={<Thermometer />}
        title={t("warehouseRules.temperature.title")}
        description={t(
          "warehouseRules.temperature.description",
        )}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {numberInput("tempMin", t("warehouseRules.temperature.min"), "°C")}
          {numberInput("tempMax", t("warehouseRules.temperature.max"), "°C")}
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<Gauge />}
        title={t("warehouseRules.capacity.title")}
        description={t(
          "warehouseRules.capacity.description",
        )}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {numberInput("maxCapacity", t("warehouseRules.capacity.max"))}
          <FormField
            id="rules-capacity-unit"
            label={t("warehouseRules.capacity.unit")}
            error={error("capacityUnitId")}
          >
            <Select
              aria-label={t("warehouseRules.capacity.unit")}
              dir={i18n.dir()}
              disabled={!canManage || !lookups.canViewUnits}
              isInvalid={Boolean(errors.capacityUnitId)}
              value={form.capacityUnitId || undefined}
              placeholder={t("warehouseRules.capacity.pickUnit")}
              onValueChange={(value) =>
                change({
                  capacityUnitId: value,
                })
              }
              options={lookups.units
                .filter(
                  (unit) =>
                    unit.isActive ||
                    unit.id === form.capacityUnitId,
                )
                .map(
                  (unit) => ({
                    value: unit.id,
                    label: lookups.unitName(unit.id),
                  }),
                )}
            />
          </FormField>
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<ListChecks />}
        title={t("warehouseRules.mode.title")}
        description={t(
          "warehouseRules.mode.description",
        )}
      >
        <SelectableCardGroup
          aria-label={t("warehouseRules.mode.title")}
          dir={i18n.dir()}
          value={form.allowedItemsMode}
          isInvalid={Boolean(errors.allowedItemsMode)}
          onValueChange={(value) => {
            if (canManage) {
              change({
                allowedItemsMode:
                  value as AllowedItemsMode,
              });
            }
          }}
          className="grid gap-2 sm:grid-cols-3"
          options={ALLOWED_ITEMS_MODES.map(
            (mode) => ({
              value: mode,
              title: t(`warehouseRules.mode.${mode}.title`),
              description: t(
                `warehouseRules.mode.${mode}.description`,
              ),
              disabled: !canManage,
            }),
          )}
        />
        {errors.allowedItemsMode && (
          <p
            role="alert"
            className="type-caption text-danger"
          >
            {t(errors.allowedItemsMode)}
          </p>
        )}
      </SettingsCard>

      <SettingsCard
        icon={<ShieldCheck />}
        title={t("warehouseRules.negative.title")}
        description={
          form.allowNegativeStock
            ? t("warehouseRules.negative.on")
            : t("warehouseRules.negative.off")
        }
        action={
          <Switch
            aria-label={t("warehouseRules.negative.title")}
            checked={form.allowNegativeStock}
            disabled={!canManage}
            onCheckedChange={(checked) =>
              change({
                allowNegativeStock:
                  checked,
              })
            }
          />
        }
      />

      {canManage && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={
              !isDirty ||
              save.isPending
            }
            onClick={() => {
              setForm(rulesToForm(rules));
              setErrors({});
              setAlert(null);
            }}
          >
            {t("transferSettings.discard")}
          </Button>
          <Button
            type="submit"
            disabled={!isDirty}
            isLoading={save.isPending}
            loadingText={t("common.saving")}
          >
            {t("common.save")}
          </Button>
        </div>
      )}
    </form>
  );
}

function AllowedItemsCard({
  warehouse,
  items,
  mode,
}: {
  warehouse: Warehouse;
  items: AllowedItem[];
  mode: AllowedItemsMode;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups();

  const showError =
    useErrorToast();

  const canManage =
    useCanForBranch(
      INV.warehouseRulesManage,
      warehouse.branchId,
    ) &&
    !warehouse.isSystem &&
    !warehouse.archivedAt;

  const replace =
    useReplaceAllowedItems(
      warehouse.id,
    );

  const remove =
    useRemoveAllowedItem(
      warehouse.id,
    );

  const add =
    async (itemId: string) => {
      if (items.some((item) => item.itemId === itemId)) {
        return;
      }

      try {
        await replace.mutateAsync([
          ...items.map((item) => item.itemId),
          itemId,
        ]);
        toast.success(
          t("warehouseRules.allowed.added"),
        );
      } catch (error) {
        showError(error);
      }
    };

  const drop =
    async (itemId: string) => {
      try {
        await remove.mutateAsync(itemId);
      } catch (error) {
        showError(error);
      }
    };

  return (
    <SettingsCard
      icon={<ListChecks />}
      title={t("warehouseRules.allowed.title", {
        count: items.length,
      })}
      description={
        mode === "off"
          ? t("warehouseRules.allowed.offHint")
          : t(`warehouseRules.allowed.hint.${mode}`)
      }
    >
      {canManage && (
        <FormField
          id="allowed-add"
          label={t("warehouseRules.allowed.add")}
        >
          <ItemPicker
            id="allowed-add"
            value=""
            selected={null}
            disabled={replace.isPending}
            onSelect={(item) => {
              if (item) {
                void add(item.id);
              }
            }}
            placeholder={t("movements.form.itemPlaceholder")}
          />
        </FormField>
      )}

      {items.length === 0 ? (
        <p className="type-body-sm text-fg-muted">
          {t("warehouseRules.allowed.empty")}
        </p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {items.map(
            (item) => {
              const name =
                item.name ??
                lookups.itemName(item.itemId);

              return (
                <li key={item.itemId}>
                  {canManage ? (
                    <ChoiceChip
                      selected
                      icon={<X />}
                      aria-label={t("warehouseRules.allowed.remove", {
                        name,
                      })}
                      disabled={remove.isPending}
                      onClick={() => {
                        void drop(item.itemId);
                      }}
                    >
                      {name}
                    </ChoiceChip>
                  ) : (
                    <span className="rounded-full bg-surface-muted px-2.5 py-0.5 type-caption text-fg">
                      {name}
                    </span>
                  )}
                </li>
              );
            },
          )}
        </ul>
      )}
    </SettingsCard>
  );
}
