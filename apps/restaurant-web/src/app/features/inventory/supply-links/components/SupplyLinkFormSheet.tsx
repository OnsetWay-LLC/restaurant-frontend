import {
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  ArrowDown,
  ArrowRight,
  Power,
  Store,
  Truck,
  Warehouse as WarehouseIcon,
} from "lucide-react";

import {
  Controller,
} from "react-hook-form";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  SelectableCardGroup,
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
  SupplierPicker,
} from "../../../purchasing/suppliers/components/SupplierPicker";

import {
  useSupplier,
} from "../../../purchasing/suppliers/suppliers.queries";

import {
  PUR,
} from "../../../purchasing/purchasing-permissions";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  ANY_SUPPLIER,
  SUPPLY_LINK_FORM_DEFAULTS,
  supplyLinkFormSchema,
  toCreateSupplyLinkRequest,
  type SupplyLinkFormValues,
} from "../supply-links-logic";

import {
  useCreateSupplyLink,
  useUpdateSupplyLink,
} from "../supply-links.queries";

import {
  FlowEnd,
} from "./SupplyLinkRow";

/*
 * ==========================================
 * NEW SUPPLY LINK
 * ==========================================
 *
 * POST /inventory/warehouse-supply-links
 * (inv.warehouse_supply_link.create)
 *
 * Read as a sentence:
 *
 *   1. From   [ Warehouse | Supplier ]  →  which one
 *   2. To     [ warehouse ]
 *   3. Priority (1 = asked first)
 *
 *   ┌ Main store ──▶ Khalda store ──────────┐
 *   │ "Main store can send transfers to     │
 *   │  Khalda store."                       │
 *   └───────────────────────────────────────┘
 *
 * Branch → main is allowed (returns). The
 * server refuses a warehouse to itself,
 * system warehouses and duplicates — a
 * switched-off duplicate can be switched
 * back on from here.
 */
export function SupplyLinkFormSheet({
  onOpenChange,
  presetTargetId = "",
  presetSourceId = "",
}: {
  onOpenChange: (open: boolean) => void;
  presetTargetId?: string;
  presetSourceId?: string;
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

  const canViewSuppliers =
    useCan(PUR.supplierView);

  const create =
    useCreateSupplyLink();

  const update =
    useUpdateSupplyLink();

  /*
   * 409 ALREADY_EXISTS on a switched-off
   * link: offer to switch it back on.
   */
  const [
    existingOff,
    setExistingOff,
  ] =
    useState<{ linkId: string; route: string } | null>(null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<SupplyLinkFormValues>({
      schema:
        supplyLinkFormSchema,
      defaultValues: {
        ...SUPPLY_LINK_FORM_DEFAULTS,
        sourceWarehouseId: presetSourceId,
        targetWarehouseId: presetTargetId,
      },
      fieldCodes: {
        WAREHOUSE_SUPPLY_LINK_ALREADY_EXISTS: "targetWarehouseId",
        WAREHOUSE_SUPPLY_SELF_LINK_NOT_ALLOWED: "targetWarehouseId",
        SYSTEM_WAREHOUSE_LOCKED: "targetWarehouseId",
        WAREHOUSE_ARCHIVED: "targetWarehouseId",
        WAREHOUSE_NOT_FOUND: "targetWarehouseId",
        SUPPLIER_NOT_FOUND: "supplierId",
        SUPPLIER_ARCHIVED: "supplierId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    form.watch();

  /*
   * The offer only fits the route it was
   * found for (it disappears when people
   * change "From" or "To").
   */
  const route =
    [values.sourceType, values.sourceWarehouseId, values.supplierId, values.targetWarehouseId].join("|");

  const switchedOffId =
    existingOff?.route === route
      ? existingOff.linkId
      : null;

  const warehouseOptions =
    useMemo(
      () =>
        lookups.pickableWarehouses
          .filter((warehouse) => warehouse.isActive)
          .map((warehouse) => ({
            value: warehouse.id,
            label: warehouse.name,
            description: warehouse.branchId
              ? lookups.branchName(warehouse.branchId)
              : t("supplyLinks.mainWarehouse"),
            group: warehouse.type === "parent"
              ? t("supplyLinks.groups.main")
              : t("supplyLinks.groups.branches"),
          }))
          .sort((a, b) => a.group.localeCompare(b.group, lookups.locale) || a.label.localeCompare(b.label, lookups.locale)),
      [lookups, t],
    );

  const source =
    lookups.pickableWarehouses.find(
      (warehouse) =>
        warehouse.id ===
        values.sourceWarehouseId,
    );

  const target =
    lookups.pickableWarehouses.find(
      (warehouse) =>
        warehouse.id ===
        values.targetWarehouseId,
    );

  const pickedSupplier =
    useSupplier(
      values.sourceType === "supplier" &&
        values.supplierId &&
        values.supplierId !== ANY_SUPPLIER
        ? values.supplierId
        : null,
    );

  const supplierName =
    pickedSupplier.data?.name ?? "";

  const onSubmit =
    submit(
      async (formValues) => {
        try {
          await create.mutateAsync(
            toCreateSupplyLinkRequest(
              formValues,
            ),
          );
        } catch (error) {
          const apiError =
            toApiError(error);

          if (
            apiError.code === "WAREHOUSE_SUPPLY_LINK_ALREADY_EXISTS" &&
            apiError.data.is_active === false &&
            typeof apiError.data.link_id === "string"
          ) {
            setExistingOff({
              linkId: apiError.data.link_id,
              route,
            });
            return;
          }

          throw error;
        }

        toast.success(
          t("supplyLinks.form.created"),
        );

        onOpenChange(false);
      },
    );

  async function switchOn() {
    if (!switchedOffId) {
      return;
    }

    await update.mutateAsync({
      linkId: switchedOffId,
      body: {
        is_active: true,
      },
    });

    toast.success(
      t("supplyLinks.form.switchedOn"),
    );

    onOpenChange(false);
  }

  const sentence =
    !target
      ? null
      : values.sourceType === "warehouse"
        ? source
          ? t("supplyLinks.form.sentence.warehouse", {
              source: source.name,
              target: target.name,
            })
          : null
        : values.supplierId === ANY_SUPPLIER
          ? t("supplyLinks.form.sentence.anySupplier", {
              target: target.name,
            })
          : values.supplierId
            ? t("supplyLinks.form.sentence.supplier", {
                supplier: supplierName || t("supplyLinks.supplier"),
                target: target.name,
              })
            : null;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("supplyLinks.form.title")}
      description={t("supplyLinks.form.description")}
      submitLabel={t("supplyLinks.form.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="lg"
    >
      {/* 1. From */}
      <Step
        number={1}
        title={t("supplyLinks.form.from")}
      >
        <Controller
          control={form.control}
          name="sourceType"
          render={({ field }) => (
            <SelectableCardGroup
              aria-label={t("supplyLinks.form.from")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(next) => {
                field.onChange(next);
                form.setValue("supplierId", next === "supplier" ? ANY_SUPPLIER : "");
              }}
              className="grid gap-2 sm:grid-cols-2"
              options={[
                {
                  value: "warehouse",
                  title: (
                    <span className="flex items-center gap-2">
                      <WarehouseIcon aria-hidden="true" className="size-4 text-brand-primary" />
                      {t("supplyLinks.form.fromWarehouse")}
                    </span>
                  ),
                  description: t("supplyLinks.form.fromWarehouseHint"),
                },
                {
                  value: "supplier",
                  title: (
                    <span className="flex items-center gap-2">
                      <Truck aria-hidden="true" className="size-4 text-brand-primary" />
                      {t("supplyLinks.form.fromSupplier")}
                    </span>
                  ),
                  description: t("supplyLinks.form.fromSupplierHint"),
                  disabled: !canViewSuppliers,
                },
              ]}
            />
          )}
        />

        {values.sourceType === "warehouse" ? (
          <Controller
            control={form.control}
            name="sourceWarehouseId"
            render={({ field }) => (
              <FormField
                id="link-source"
                label={t("supplyLinks.form.sourceWarehouse")}
                required
                error={fieldErrorText(errors.sourceWarehouseId, t)}
              >
                <Combobox
                  id="link-source"
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  isInvalid={Boolean(errors.sourceWarehouseId)}
                  options={warehouseOptions}
                  placeholder={t("supplyLinks.form.pickWarehouse")}
                  emptyLabel={t("supplyLinks.form.noWarehouses")}
                />
              </FormField>
            )}
          />
        ) : (
          <div className="space-y-3">
            <SegmentedControl
              aria-label={t("supplyLinks.form.whichSupplier")}
              dir={i18n.dir()}
              size="sm"
              value={values.supplierId === ANY_SUPPLIER ? "any" : "one"}
              onValueChange={(next) =>
                form.setValue("supplierId", next === "any" ? ANY_SUPPLIER : "", {
                  shouldDirty: true,
                })
              }
              options={[
                {
                  value: "any",
                  label: t("supplyLinks.anySupplier"),
                  icon: <Store />,
                },
                {
                  value: "one",
                  label: t("supplyLinks.form.oneSupplier"),
                  icon: <Truck />,
                },
              ]}
            />

            {values.supplierId !== ANY_SUPPLIER && (
              <Controller
                control={form.control}
                name="supplierId"
                render={({ field }) => (
                  <FormField
                    id="link-supplier"
                    label={t("supplyLinks.supplier")}
                    required
                    error={fieldErrorText(errors.supplierId, t)}
                  >
                    <SupplierPicker
                      id="link-supplier"
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      isInvalid={Boolean(errors.supplierId)}
                    />
                  </FormField>
                )}
              />
            )}
          </div>
        )}
      </Step>

      <div
        aria-hidden="true"
        className="flex justify-center"
      >
        <ArrowDown className="size-5 text-brand-primary" />
      </div>

      {/* 2. To */}
      <Step
        number={2}
        title={t("supplyLinks.form.to")}
      >
        <Controller
          control={form.control}
          name="targetWarehouseId"
          render={({ field }) => (
            <FormField
              id="link-target"
              label={t("supplyLinks.form.targetWarehouse")}
              required
              error={fieldErrorText(errors.targetWarehouseId, t)}
            >
              <Combobox
                id="link-target"
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                isInvalid={Boolean(errors.targetWarehouseId)}
                options={warehouseOptions.map((option) => ({
                  ...option,
                  disabled:
                    values.sourceType === "warehouse" &&
                    option.value === values.sourceWarehouseId,
                }))}
                placeholder={t("supplyLinks.form.pickWarehouse")}
                emptyLabel={t("supplyLinks.form.noWarehouses")}
              />
            </FormField>
          )}
        />
      </Step>

      {/* 3. Priority */}
      <Step
        number={3}
        title={t("supplyLinks.form.priority")}
      >
        <Controller
          control={form.control}
          name="priority"
          render={({ field }) => (
            <FormField
              id="link-priority"
              label={t("supplyLinks.form.priority")}
              description={t("supplyLinks.form.priorityHint")}
              error={fieldErrorText(errors.priority, t)}
            >
              <Input
                id="link-priority"
                type="number"
                inputMode="numeric"
                min={1}
                max={99}
                dir="ltr"
                className="w-28 tabular-nums"
                isInvalid={Boolean(errors.priority)}
                value={Number.isNaN(field.value) ? "" : field.value}
                onChange={(event) =>
                  field.onChange(event.target.valueAsNumber)
                }
                onBlur={field.onBlur}
              />
            </FormField>
          )}
        />
      </Step>

      {/* Preview */}
      {target && sentence && (
        <div className="rounded-card border border-brand-primary/30 bg-brand-primary/5 p-4">
          <p className="mb-3 type-caption font-semibold text-fg-muted">
            {t("supplyLinks.form.preview")}
          </p>
          <div className="flex items-center gap-2.5">
            <FlowEnd
              end={
                values.sourceType === "warehouse" && source
                  ? {
                      kind: "warehouse",
                      id: null,
                      name: source.name,
                      warehouseType: source.type,
                      branchId: source.branchId,
                      branchName: source.branchId ? lookups.branchName(source.branchId) : null,
                    }
                  : values.supplierId === ANY_SUPPLIER
                    ? { kind: "anySupplier", id: null, name: "", warehouseType: null, branchId: null, branchName: null }
                    : { kind: "supplier", id: null, name: supplierName, warehouseType: null, branchId: null, branchName: null }
              }
            />
            <ArrowRight
              aria-hidden="true"
              className="size-5 shrink-0 text-brand-primary rtl:rotate-180"
            />
            <FlowEnd
              end={{
                kind: "warehouse",
                id: null,
                name: target.name,
                warehouseType: target.type,
                branchId: target.branchId,
                branchName: target.branchId ? lookups.branchName(target.branchId) : null,
              }}
            />
          </div>
          <p className="mt-3 type-body-sm font-medium text-fg">
            {sentence}
          </p>
        </div>
      )}

      {switchedOffId && (
        <InfoBanner
          tone="warning"
          icon={<Power />}
          title={t("supplyLinks.form.existsOff.title")}
          description={t("supplyLinks.form.existsOff.description")}
          action={
            <Button
              size="sm"
              isLoading={update.isPending}
              onClick={() => {
                void switchOn();
              }}
            >
              {t("supplyLinks.form.existsOff.action")}
            </Button>
          }
        />
      )}
    </FormSheet>
  );
}

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 type-body font-semibold text-fg">
        <span className="flex size-6 items-center justify-center rounded-full bg-brand-primary/10 type-caption font-bold text-brand-primary">
          {number}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}
