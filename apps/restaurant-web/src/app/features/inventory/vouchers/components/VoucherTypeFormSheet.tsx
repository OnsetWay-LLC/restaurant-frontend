import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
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
  FormField,
  InfoBanner,
  Input,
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
  isolate,
} from "../../inventory-format";

import {
  useVoucherTypeLabel,
} from "../use-voucher-type-label";

import {
  canEditBaseEffect,
  cleanPrefix,
  offeredBaseEffects,
  voucherNumberExample,
  voucherTypeFormSchema,
  type VoucherTypeFormValues,
} from "../voucher-logic";

import {
  useCreateVoucherType,
  useUpdateVoucherType,
} from "../vouchers.queries";

import {
  type BaseEffect,
  type UpdateVoucherTypeRequestDto,
  type VoucherDirection,
  type VoucherType,
} from "../vouchers.types";

/*
 * ==========================================
 * NEW / EDIT VOUCHER TYPE
 * ==========================================
 *
 * Create: POST /inventory/voucher-types
 * Edit:   PATCH /inventory/voucher-types/:id
 * (inv.voucher_type.manage — head office)
 *
 * - name (shown in the voucher's type list)
 * - direction: in / out — new types only
 *   (never changes)
 * - effect: what it does to stock and the
 *   books (§5.3). Locked on ready-made types
 *   and once a type was used (the server says
 *   VOUCHER_TYPE_IN_USE → the field locks)
 * - order in the list (0 = first)
 * The hidden code is made by the server.
 */
export function VoucherTypeFormSheet({
  open,
  onOpenChange,
  type,
  defaultDirection,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /*
   * null = new type.
   */
  type: VoucherType | null;

  defaultDirection: VoucherDirection;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const typeLabel =
    useVoucherTypeLabel();

  const isEdit =
    type !== null;

  const create =
    useCreateVoucherType();

  const update =
    useUpdateVoucherType(
      type?.id ?? "",
    );

  /*
   * The type the server said is already
   * used (VOUCHER_TYPE_IN_USE): its effect
   * locks.
   */
  const [
    inUseId,
    setInUseId,
  ] =
    useState<string | null>(null);

  const inUse =
    type !== null &&
    inUseId === type.id;

  const effectEditable =
    canEditBaseEffect(
      type,
      inUse,
    );

  const initial =
    useMemo<VoucherTypeFormValues>(
      () =>
        type
          ? {
              name: typeLabel(type),
              direction: type.direction,
              baseEffect: type.baseEffect,
              sortOrder: String(type.sortOrder),
              numberPrefix:
                type.numberPrefix ?? "",
            }
          : {
              name: "",
              direction: defaultDirection,
              baseEffect: "",
              sortOrder: "",
              numberPrefix: "",
            },
      [type, defaultDirection, typeLabel],
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<VoucherTypeFormValues>({
      schema:
        voucherTypeFormSchema,
      defaultValues:
        initial,
      fieldCodes: {
        INVALID_BASE_EFFECT:
          "baseEffect",
        SYSTEM_VOUCHER_TYPE_LOCKED:
          "baseEffect",
        VOUCHER_TYPE_IN_USE:
          "baseEffect",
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
  }, [open, type?.id]);

  const values =
    useWatch({
      control:
        form.control,
    }) as VoucherTypeFormValues;

  const onSubmit =
    submit(
      async (form_) => {
        const name =
          form_.name.trim();

        const sortOrder =
          form_.sortOrder.trim() === ""
            ? undefined
            : Number(form_.sortOrder);

        const prefix =
          cleanPrefix(
            form_.numberPrefix,
          );

        if (type) {
          const patch: UpdateVoucherTypeRequestDto = {};

          if (name !== initial.name) {
            patch.name = name;
          }

          if (
            effectEditable &&
            form_.baseEffect !==
              type.baseEffect
          ) {
            patch.base_effect =
              form_.baseEffect as BaseEffect;
          }

          if (
            sortOrder !== undefined &&
            sortOrder !== type.sortOrder
          ) {
            patch.sort_order = sortOrder;
          }

          if (
            (prefix || null) !==
            type.numberPrefix
          ) {
            patch.number_prefix =
              prefix || null;
          }

          if (
            Object.keys(patch)
              .length > 0
          ) {
            try {
              await update.mutateAsync(
                patch,
              );
            } catch (error) {
              if (
                toApiError(error).code ===
                "VOUCHER_TYPE_IN_USE"
              ) {
                setInUseId(type.id);
              }

              throw error;
            }
          }

          toast.success(
            t("voucherTypes.form.saved", {
              name: isolate(name),
            }),
          );
        } else {
          await create.mutateAsync({
            name,
            direction:
              form_.direction,
            base_effect:
              form_.baseEffect as BaseEffect,
            ...(sortOrder !== undefined
              ? {
                  sort_order:
                    sortOrder,
                }
              : {}),
            ...(prefix
              ? {
                  number_prefix:
                    prefix,
                }
              : {}),
          });

          toast.success(
            t("voucherTypes.form.created", {
              name: isolate(name),
            }),
          );
        }

        onOpenChange(false);
      },
    );

  /*
   * No new "purchase" type (a goods receipt
   * does that); a type already set to it
   * keeps it.
   */
  const effects =
    offeredBaseEffects(
      values.direction ??
        defaultDirection,
      isEdit
        ? type?.baseEffect
        : null,
    );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        isEdit
          ? t("voucherTypes.form.editTitle", {
              name: isolate(
                typeLabel(type),
              ),
            })
          : t("voucherTypes.form.createTitle")
      }
      description={t(
        "voucherTypes.form.description",
      )}
      submitLabel={
        isEdit
          ? t("common.save")
          : t("voucherTypes.form.create")
      }
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="voucher-type-name"
        label={t("voucherTypes.fields.name")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="voucher-type-name"
          autoComplete="off"
          maxLength={100}
          placeholder={t(
            "voucherTypes.form.namePlaceholder",
          )}
          isInvalid={Boolean(
            errors.name,
          )}
          {...form.register("name")}
        />
      </FormField>

      <Controller
        control={form.control}
        name="direction"
        render={({ field }) => (
          <div className="grid gap-2">
            <p className="type-label font-medium text-fg">
              {t("voucherTypes.fields.direction")}
            </p>
            <SelectableCardGroup
              aria-label={t(
                "voucherTypes.fields.direction",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(next) => {
                field.onChange(next);
                form.setValue(
                  "baseEffect",
                  "",
                );
              }}
              className="grid gap-2 sm:grid-cols-2"
              options={(["in", "out"] as const).map(
                (direction) => ({
                  value: direction,
                  disabled: isEdit,
                  title: (
                    <span className="inline-flex items-center gap-2">
                      {direction === "in" ? (
                        <ArrowDownToLine
                          aria-hidden="true"
                          className="size-4 text-success"
                        />
                      ) : (
                        <ArrowUpFromLine
                          aria-hidden="true"
                          className="size-4 text-warning"
                        />
                      )}
                      {t(
                        `vouchers.direction.${direction}`,
                      )}
                    </span>
                  ),
                  description: t(
                    `voucherTypes.directionHint.${direction}`,
                  ),
                }),
              )}
            />
          </div>
        )}
      />

      <Controller
        control={form.control}
        name="baseEffect"
        render={({ field }) => (
          <div className="grid gap-2">
            <p className="type-label font-medium text-fg">
              {t("voucherTypes.fields.effect")}
              <span className="text-danger">
                {" *"}
              </span>
            </p>
            {!effectEditable && (
              <InfoBanner
                tone="neutral"
                icon={<Lock />}
                title={
                  type?.isSystem
                    ? t("voucherTypes.form.effectLockedSystem")
                    : t("voucherTypes.form.effectLockedUsed")
                }
              />
            )}
            <SelectableCardGroup
              aria-label={t(
                "voucherTypes.fields.effect",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={
                field.onChange
              }
              className="grid gap-2"
              options={effects.map(
                (effect) => ({
                  value: effect,
                  disabled:
                    !effectEditable,
                  title: t(
                    `vouchers.effects.${values.direction ?? defaultDirection}.${effect}.label`,
                  ),
                  description: t(
                    `vouchers.effects.${values.direction ?? defaultDirection}.${effect}.description`,
                  ),
                }),
              )}
            />
            {errors.baseEffect && (
              <p className="type-caption text-danger">
                {fieldErrorText(
                  errors.baseEffect,
                  t,
                )}
              </p>
            )}
          </div>
        )}
      />

      <FormField
        id="voucher-type-order"
        label={t("voucherTypes.fields.order")}
        description={t(
          "voucherTypes.form.orderHint",
        )}
        error={fieldErrorText(
          errors.sortOrder,
          t,
        )}
      >
        <Input
          id="voucher-type-order"
          inputMode="numeric"
          dir="ltr"
          autoComplete="off"
          placeholder="0"
          className="max-w-32 tabular-nums"
          isInvalid={Boolean(
            errors.sortOrder,
          )}
          {...form.register(
            "sortOrder",
          )}
        />
      </FormField>

      <FormField
        id="voucher-type-prefix"
        label={`${t(
          "voucherTypes.fields.prefix",
        )} (${t(
          "common.optional",
        )})`}
        description={t(
          "voucherTypes.form.prefixHint",
          {
            example:
              voucherNumberExample(
                values.numberPrefix ??
                  "",
                values.direction ??
                  defaultDirection,
                t(
                  "voucherTypes.form.prefixBranch",
                ),
              ),
          },
        )}
        error={fieldErrorText(
          errors.numberPrefix,
          t,
        )}
      >
        <Input
          id="voucher-type-prefix"
          dir="ltr"
          autoComplete="off"
          maxLength={10}
          placeholder="KIT"
          className="max-w-40 uppercase"
          isInvalid={Boolean(
            errors.numberPrefix,
          )}
          {...form.register(
            "numberPrefix",
          )}
        />
      </FormField>
    </FormSheet>
  );
}
