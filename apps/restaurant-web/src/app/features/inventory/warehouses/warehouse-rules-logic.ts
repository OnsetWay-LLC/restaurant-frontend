import {
  type AccessGrant,
  type AccessGrantDto,
  type AccessGrantForm,
  type AllowedItem,
  type AllowedItemDto,
  type CreateAccessGrantDto,
  type Occupancy,
  type OccupancyDto,
  type WarehouseRules,
  type WarehouseRulesDto,
  type WarehouseRulesForm,
  type WarehouseRulesPatchDto,
} from "./warehouse-rules.types";

/*
 * ==========================================
 * WAREHOUSE RULES — PURE LOGIC (W4 §8)
 * ==========================================
 */
const textOrNull = (value: string | number | null | undefined): string | null =>
  value === null || value === undefined || value === "" ? null : String(Number(value));

const NUMBER = /^-?\d+([.,]\d{1,2})?$/;
const POSITIVE = /^\d+([.,]\d{1,4})?$/;

const readNumber = (text: string, pattern = NUMBER): number | null => {
  const trimmed = text.trim();

  return pattern.test(trimmed) ? Number(trimmed.replace(",", ".")) : null;
};

export function mapRules(dto: WarehouseRulesDto): WarehouseRules {
  return {
    tempMin: textOrNull(dto.temp_min),
    tempMax: textOrNull(dto.temp_max),
    maxCapacity: textOrNull(dto.max_capacity),
    capacityUnitId: dto.capacity_unit_id ?? null,
    allowedItemsMode: dto.allowed_items_mode ?? "off",
    // default true = no change (BR-WHS-12)
    allowNegativeStock: dto.allow_negative_stock ?? true,
  };
}

export function rulesToForm(rules: WarehouseRules): WarehouseRulesForm {
  return {
    tempMin: rules.tempMin ?? "",
    tempMax: rules.tempMax ?? "",
    maxCapacity: rules.maxCapacity ?? "",
    capacityUnitId: rules.capacityUnitId ?? "",
    allowedItemsMode: rules.allowedItemsMode,
    allowNegativeStock: rules.allowNegativeStock,
  };
}

export type RulesFormErrors = Partial<Record<keyof WarehouseRulesForm, string>>;

/*
 * Temperatures: both or none, min below max
 * (TEMPERATURE_RANGE_INCOMPLETE / _INVALID).
 * Capacity: above zero, needs its unit
 * (CAPACITY_UNIT_REQUIRED). Strict mode with
 * an empty list is refused (ALLOWED_ITEMS_EMPTY).
 */
export function validateRulesForm(form: WarehouseRulesForm, allowedCount: number): RulesFormErrors {
  const errors: RulesFormErrors = {};
  const hasMin = Boolean(form.tempMin.trim());
  const hasMax = Boolean(form.tempMax.trim());
  const min = hasMin ? readNumber(form.tempMin) : null;
  const max = hasMax ? readNumber(form.tempMax) : null;

  if (hasMin && min === null) {
    errors.tempMin = "warehouseRules.errors.number";
  }

  if (hasMax && max === null) {
    errors.tempMax = "warehouseRules.errors.number";
  }

  if (!errors.tempMin && !errors.tempMax) {
    if (hasMin !== hasMax) {
      errors[hasMin ? "tempMax" : "tempMin"] = "warehouseRules.errors.tempIncomplete";
    } else if (min !== null && max !== null && min >= max) {
      errors.tempMax = "warehouseRules.errors.tempRange";
    }
  }

  if (form.maxCapacity.trim()) {
    const capacity = readNumber(form.maxCapacity, POSITIVE);

    if (capacity === null || capacity <= 0) {
      errors.maxCapacity = "warehouseRules.errors.capacity";
    } else if (!form.capacityUnitId) {
      errors.capacityUnitId = "warehouseRules.errors.unitRequired";
    }
  }

  if (form.allowedItemsMode === "strict" && allowedCount === 0) {
    errors.allowedItemsMode = "warehouseRules.errors.strictEmpty";
  }

  return errors;
}

/*
 * PATCH: only what changed; a cleared field
 * is sent as null. Clearing the capacity
 * clears its unit too.
 */
export function buildRulesPatch(rules: WarehouseRules, form: WarehouseRulesForm): WarehouseRulesPatchDto {
  const patch: WarehouseRulesPatchDto = {};
  const num = (text: string, pattern?: RegExp) => (text.trim() ? readNumber(text, pattern) : null);

  const tempMin = num(form.tempMin);
  const tempMax = num(form.tempMax);

  if (textOrNull(tempMin) !== rules.tempMin || textOrNull(tempMax) !== rules.tempMax) {
    patch.temp_min = tempMin;
    patch.temp_max = tempMax;
  }

  const capacity = num(form.maxCapacity, POSITIVE);
  const unit = capacity === null ? null : form.capacityUnitId || null;

  if (textOrNull(capacity) !== rules.maxCapacity || unit !== rules.capacityUnitId) {
    patch.max_capacity = capacity;
    patch.capacity_unit_id = unit;
  }

  if (form.allowedItemsMode !== rules.allowedItemsMode) {
    patch.allowed_items_mode = form.allowedItemsMode;
  }

  if (form.allowNegativeStock !== rules.allowNegativeStock) {
    patch.allow_negative_stock = form.allowNegativeStock;
  }

  return patch;
}

export function mapAllowedItems(data: AllowedItemDto[] | { items: AllowedItemDto[] } | { item_ids: string[] }): AllowedItem[] {
  if (!Array.isArray(data) && "item_ids" in data) {
    return data.item_ids.map((itemId) => ({ itemId, name: null }));
  }

  const rows = Array.isArray(data) ? data : (data.items ?? []);

  return rows
    .map((row) => ({ itemId: row.item_id ?? row.id ?? "", name: row.item_name ?? row.name ?? null }))
    .filter((row) => row.itemId);
}

export function mapOccupancy(dto: OccupancyDto): Occupancy {
  const percent = dto.occupancy_percent === null || dto.occupancy_percent === undefined ? null : Number(dto.occupancy_percent);

  return {
    maxCapacity: textOrNull(dto.max_capacity),
    capacityUnitId: dto.capacity_unit_id ?? null,
    occupied: textOrNull(dto.occupied),
    percent: percent !== null && Number.isFinite(percent) ? percent : null,
    status: dto.status ?? "not_configured",
    itemsCounted: dto.items_counted ?? 0,
    itemsNotConvertible: dto.items_not_convertible ?? 0,
  };
}

export const OCCUPANCY_TONE: Record<Occupancy["status"], "success" | "warning" | "danger" | "neutral"> = {
  ok: "success",
  warning: "warning",
  full: "danger",
  not_configured: "neutral",
};

export function mapGrant(dto: AccessGrantDto): AccessGrant {
  return {
    id: dto.id,
    userId: dto.user_id,
    userName: dto.user_full_name ?? dto.full_name ?? dto.username ?? null,
    level: dto.access_level === "operate" ? "operate" : "view",
    expiresAt: dto.expires_at ?? null,
  };
}

/*
 * A grant still counts until its end.
 */
export function isGrantValid(grant: AccessGrant, now: Date): boolean {
  return !grant.expiresAt || new Date(grant.expiresAt).getTime() > now.getTime();
}

/*
 * One valid grant = restricted warehouse.
 */
export function isRestricted(grants: readonly AccessGrant[], now: Date): boolean {
  return grants.some((grant) => isGrantValid(grant, now));
}

export type GrantFormErrors = Partial<Record<keyof AccessGrantForm, string>>;

export function validateGrantForm(form: AccessGrantForm, today: string): GrantFormErrors {
  const errors: GrantFormErrors = {};

  if (!form.userId) {
    errors.userId = "warehouseAccess.errors.userRequired";
  }

  if (form.expiresOn && form.expiresOn <= today) {
    errors.expiresOn = "warehouseAccess.errors.expiryFuture";
  }

  return errors;
}

/*
 * The grant ends at the end of the chosen day
 * (local time).
 */
export function toCreateGrant(form: AccessGrantForm): CreateAccessGrantDto {
  return {
    user_id: form.userId,
    access_level: form.level,
    ...(form.expiresOn ? { expires_at: new Date(`${form.expiresOn}T23:59:59`).toISOString() } : {}),
  };
}
