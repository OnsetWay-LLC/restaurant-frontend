import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Select,
  Switch,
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
  isolate,
} from "../../inventory-format";

import type {
  Item,
} from "../../items/items.types";

import {
  useItemUnitOptions,
} from "../../uom/use-item-unit-options";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  reorderFormSchema,
  reorderToForm,
  toReorderRequest,
  type ReorderFormValues,
} from "../reorder-logic";

import {
  useSetReorderPolicy,
} from "../reorder.queries";

import type {
  ReorderPolicy,
} from "../reorder.types";

/*
 * ==========================================
 * SET THE REORDER LEVEL
 * ==========================================
 *
 * PUT /inventory/items/:id/reorder-policy
 * (inv.reorder_policy.configure, head office
 * only — v1.5 §3.3)
 *
 * - "Watch this item" on/off (off sends
 *   reorder_level: null → alerts close)
 * - Level (> 0): alert when a branch has this
 *   much or less
 * - Suggested order quantity (optional)
 * - Unit of both (base by default)
 *
 * Saving re-checks every branch at once.
 *
 * Mounted per opening.
 */
export function ReorderPolicySheet({
  item,
  policy,
  onOpenChange,
}: {
  item: Item;
  policy: ReorderPolicy | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups();

  const save =
    useSetReorderPolicy(
      item.id,
    );

  const {
    options: unitOptions,
  } =
    useItemUnitOptions(
      {
        id: item.id,
        baseUomId:
          item.baseUomId,
      },
      lookups,
    );

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ReorderFormValues>({
      schema:
        reorderFormSchema,
      defaultValues:
        reorderToForm(
          policy,
          item.baseUomId,
        ),
      fieldCodes: {
        INVALID_REORDER_LEVEL:
          "level",
        INVALID_REORDER_QTY:
          "qty",
        INCOMPATIBLE_UOM:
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
    }) as ReorderFormValues;

  const hadLevel =
    Boolean(policy?.level);

  const onSubmit =
    submit(
      async (form_) => {
        await save.mutateAsync(
          toReorderRequest(
            form_,
            item.baseUomId,
          ),
        );

        toast.success(
          form_.watch
            ? t("reorder.form.saved", {
                item: isolate(
                  item.name,
                ),
              })
            : t("reorder.form.stopped", {
                item: isolate(
                  item.name,
                ),
              }),
        );

        onOpenChange(false);
      },
    );

  const unit =
    lookups.unitShort(
      values.uomId,
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("reorder.form.title")}
      description={t(
        "reorder.form.description",
        {
          item: item.name,
        },
      )}
      submitLabel={t(
        "reorder.form.submit",
      )}
      submitVariant={
        !values.watch
          ? "destructive"
          : "primary"
      }
      submitDisabled={
        !values.watch &&
        !hadLevel
      }
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      {hadLevel && (
        <Controller
          control={form.control}
          name="watch"
          render={({ field }) => (
            <label className="flex items-start justify-between gap-4 rounded-card border border-border px-4 py-3">
              <span className="space-y-0.5">
                <span className="block type-label text-fg">
                  {t("reorder.form.watch")}
                </span>
                <span className="block type-caption text-fg-secondary">
                  {t("reorder.form.watchHint")}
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
      )}

      {values.watch && (
        <>
          <div className="grid gap-3 sm:grid-cols-[1fr_minmax(0,11rem)]">
            <FormField
              id="reorder-level"
              label={t("reorder.form.level")}
              required
              description={t(
                "reorder.form.levelHint",
              )}
              error={fieldErrorText(
                errors.level,
                t,
              )}
            >
              <Input
                id="reorder-level"
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                placeholder="0"
                className="text-lg font-semibold tabular-nums"
                isInvalid={Boolean(
                  errors.level,
                )}
                {...form.register(
                  "level",
                )}
              />
            </FormField>

            <Controller
              control={form.control}
              name="uomId"
              render={({ field }) => (
                <FormField
                  id="reorder-unit"
                  label={t("movements.form.unit")}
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
                    value={
                      field.value ||
                      undefined
                    }
                    onValueChange={(next) => {
                      if (next) {
                        field.onChange(next);
                      }
                    }}
                    options={unitOptions}
                  />
                </FormField>
              )}
            />
          </div>

          <FormField
            id="reorder-qty"
            label={t("reorder.form.qty")}
            description={t(
              "reorder.form.qtyHint",
            )}
            error={fieldErrorText(
              errors.qty,
              t,
            )}
          >
            <Input
              id="reorder-qty"
              inputMode="decimal"
              autoComplete="off"
              dir="ltr"
              placeholder="0"
              className="tabular-nums"
              isInvalid={Boolean(
                errors.qty,
              )}
              {...form.register(
                "qty",
              )}
            />
          </FormField>

          {values.level.trim() &&
            !errors.level && (
              <p
                aria-live="polite"
                className="rounded-card border border-brand-primary/25 bg-brand-soft px-4 py-3 type-body-sm text-fg"
              >
                {t("reorder.form.preview", {
                  level: isolate(
                    `${values.level.trim()} ${unit}`,
                  ),
                })}
              </p>
            )}
        </>
      )}

      {!values.watch && (
        <p className="rounded-card border border-warning/25 bg-warning/10 px-4 py-3 type-body-sm text-fg">
          {t("reorder.form.stopPreview")}
        </p>
      )}
    </FormSheet>
  );
}
