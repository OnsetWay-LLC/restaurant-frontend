import {
  z,
} from "zod";

import type {
  InventorySettings,
  UpdateInventorySettingsDto,
} from "../../inventory/batches/batches.types";

/*
 * Inventory settings form (Batches v1.2 §6).
 * Messages = keys in restaurant/inventory.
 */
export const inventorySettingsSchema = z.object({
  nearExpiryAlertDays: z
    .string()
    .trim()
    .regex(/^\d+$/, "settings.errors.daysWhole")
    .refine((value) => Number(value) <= 3650, "settings.errors.daysMax"),
  allowNegativeStock: z.boolean(),
  autoVoucherForMovements: z.boolean(),
});

export type InventorySettingsValues = z.infer<typeof inventorySettingsSchema>;

/*
 * PUT takes only what changed (§6) — an
 * empty body is NOTHING_TO_UPDATE.
 */
export function buildSettingsPatch(
  current: InventorySettings,
  values: InventorySettingsValues,
): UpdateInventorySettingsDto {
  const patch: UpdateInventorySettingsDto = {};
  const days = Number(values.nearExpiryAlertDays);

  if (days !== current.nearExpiryAlertDays) {
    patch.near_expiry_alert_days = days;
  }

  if (values.allowNegativeStock !== current.allowNegativeStock) {
    patch.allow_negative_stock = values.allowNegativeStock;
  }

  if (values.autoVoucherForMovements !== current.autoVoucherForMovements) {
    patch.auto_voucher_for_movements = values.autoVoucherForMovements;
  }

  return patch;
}
