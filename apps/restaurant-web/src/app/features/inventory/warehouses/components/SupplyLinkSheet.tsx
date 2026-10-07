import {
  useMemo,
} from "react";

import {
  ArrowRight,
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
  IconTile,
  Input,
  SegmentedControl,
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
  WAREHOUSE_TYPE_ICON,
} from "../../components/inventory-style";

import {
  supplyLinkProblem,
  supplyLinkSchema,
  type SupplyLinkFormValues,
} from "../warehouse-logic";

import {
  useCreateSupplyLink,
} from "../warehouses.queries";

import type {
  SupplyLink,
  Warehouse,
} from "../warehouses.types";

/*
 * ==========================================
 * NEW SUPPLY LINK
 * ==========================================
 *
 * POST /inventory/warehouse-supply-links
 * (inv.warehouse_supply_link.create, §9)
 * { source_warehouse_id, target_warehouse_id,
 *   priority }
 *
 * From this warehouse's page: "this warehouse
 * supplies…" or "…is supplied by". Priority 1
 * = asked first. Checked before sending: not
 * itself, never branch → restaurant-wide, no
 * duplicate (the server checks again). No
 * edit / delete in the contract (§ Rules 7).
 *
 * Mounted per opening.
 */
export function SupplyLinkSheet({
  warehouse,
  warehouses,
  links,
  onOpenChange,
}: {
  warehouse: Warehouse;
  warehouses: readonly Warehouse[];
  links: readonly SupplyLink[];
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const createLink =
    useCreateSupplyLink();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<SupplyLinkFormValues>({
      schema:
        supplyLinkSchema,
      defaultValues: {
        direction:
          warehouse.type === "parent"
            ? "supplies"
            : "suppliedBy",
        otherWarehouseId: "",
        priority: 1,
      },
      fieldCodes: {
        WAREHOUSE_SUPPLY_LINK_ALREADY_EXISTS:
          "otherWarehouseId",
        WAREHOUSE_SUPPLY_SELF_LINK_NOT_ALLOWED:
          "otherWarehouseId",
        INVALID_WAREHOUSE_SUPPLY_DIRECTION:
          "otherWarehouseId",
        WAREHOUSE_NOT_FOUND:
          "otherWarehouseId",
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
    }) as SupplyLinkFormValues;

  const other =
    warehouses.find(
      (item) =>
        item.id ===
        values.otherWarehouseId,
    );

  const [source, target] =
    values.direction === "supplies"
      ? [warehouse, other]
      : [other, warehouse];

  const problem =
    supplyLinkProblem(
      source,
      target,
      links,
    );

  /*
   * Only warehouses that can make a valid
   * link in the chosen direction.
   */
  const options =
    useMemo(
      () =>
        warehouses
          .filter(
            (item) =>
              item.id !==
                warehouse.id &&
              !item.isSystem,
          )
          .map((item) => {
            const pair =
              values.direction === "supplies"
                ? [warehouse, item]
                : [item, warehouse];

            const reason =
              supplyLinkProblem(
                pair[0],
                pair[1],
                links,
              );

            return {
              value: item.id,
              label: reason
                ? `${item.name} — ${t(`links.problems.${reason}Short`)}`
                : item.name,
              disabled:
                reason !== null,
            };
          }),
      [warehouses, warehouse, links, values.direction, t],
    );

  const onSubmit =
    submit(
      async (form) => {
        if (
          !source ||
          !target ||
          problem
        ) {
          return;
        }

        await createLink.mutateAsync({
          source_warehouse_id:
            source.id,
          target_warehouse_id:
            target.id,
          priority:
            form.priority,
        });

        toast.success(
          t("links.form.created", {
            source: source.name,
            target: target.name,
          }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("links.form.title")}
      description={t(
        "links.form.description",
      )}
      submitLabel={t(
        "links.form.submit",
      )}
      submitDisabled={
        Boolean(problem)
      }
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <Controller
        control={form.control}
        name="direction"
        render={({ field }) => (
          <FormField
            id="link-direction"
            label={t(
              "links.form.direction",
            )}
          >
            <SegmentedControl
              aria-label={t(
                "links.form.direction",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                form.setValue(
                  "otherWarehouseId",
                  "",
                );
              }}
              options={[
                {
                  value: "supplies",
                  label: t(
                    "links.form.supplies",
                    {
                      name: warehouse.name,
                    },
                  ),
                },
                {
                  value: "suppliedBy",
                  label: t(
                    "links.form.suppliedBy",
                    {
                      name: warehouse.name,
                    },
                  ),
                },
              ]}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="otherWarehouseId"
        render={({ field }) => (
          <FormField
            id="link-other"
            label={
              values.direction ===
              "supplies"
                ? t("links.form.target")
                : t("links.form.source")
            }
            required
            error={fieldErrorText(
              errors.otherWarehouseId,
              t,
            )}
          >
            <Combobox
              options={options}
              value={field.value}
              onValueChange={
                field.onChange
              }
              onBlur={field.onBlur}
              placeholder={t(
                "links.form.pick",
              )}
              emptyLabel={t(
                "common.noMatches",
              )}
            />
          </FormField>
        )}
      />

      <FormField
        id="link-priority"
        label={t("links.form.priority")}
        description={t(
          "links.form.priorityHint",
        )}
        error={fieldErrorText(
          errors.priority,
          t,
        )}
      >
        <Input
          id="link-priority"
          type="number"
          inputMode="numeric"
          min={1}
          max={99}
          className="w-28 tabular-nums"
          {...form.register(
            "priority",
            {
              valueAsNumber:
                true,
            },
          )}
        />
      </FormField>

      {/* Preview: source → target */}
      {source && target && (
        <div
          aria-live="polite"
          className={`
            rounded-card
            border
            p-4
            ${
              problem
                ? "border-danger/30 bg-danger/10"
                : "border-brand-primary/25 bg-brand-soft"
            }
          `}
        >
          <div className="flex items-center gap-3">
            <FlowEnd warehouse={source} />
            <ArrowRight
              aria-hidden="true"
              className="size-5 shrink-0 text-brand-primary rtl:rotate-180"
            />
            <FlowEnd warehouse={target} />
          </div>

          {problem && (
            <p className="mt-3 flex items-center gap-1.5 type-body-sm font-medium text-danger">
              <TriangleAlert
                aria-hidden="true"
                className="size-4"
              />
              {t(`links.problems.${problem}`)}
            </p>
          )}
        </div>
      )}
    </FormSheet>
  );
}

function FlowEnd({
  warehouse,
}: {
  warehouse: Warehouse;
}) {
  const Icon =
    WAREHOUSE_TYPE_ICON[warehouse.type];

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <IconTile
        icon={<Icon />}
        size="sm"
        shape="circle"
        className="bg-surface"
      />
      <span className="truncate type-body-sm font-semibold text-fg">
        {warehouse.name}
      </span>
    </div>
  );
}
