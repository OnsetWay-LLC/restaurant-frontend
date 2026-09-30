import {
  toApiError,
} from "@onsetway/api-client";

/*
 * ==========================================
 * SERVER ERROR → WHERE TO SHOW IT
 * ==========================================
 *
 * The Backend answers with `error.code`
 * (contracts: "use error.code, not message").
 * Each form says which codes belong to which
 * field; everything else becomes one clear
 * alert at the top of the form.
 *
 * Messages are keys in the `errors` namespace:
 * server.<CODE>.
 */
/*
 * A screen whose Backend endpoint is not
 * built yet (e.g. create user, Addendum §8).
 * Shown as "not connected yet", never as a
 * generic failure.
 */
export class BackendPendingError extends Error {
  readonly endpoint: string;

  constructor(endpoint: string) {
    super(`Backend endpoint not available yet: ${endpoint}`);
    this.name = "BackendPendingError";
    this.endpoint = endpoint;
  }
}

export type FieldCodeMap<TField extends string> = Partial<
  Record<string, TField>
>;

export interface FormAlert {
  messageKey: string;

  /*
   * i18n interpolation values, e.g. { limit }.
   */
  values?: Record<string, unknown>;

  /*
   * Extra lines, e.g. missing permissions.
   */
  detailsKey?: string;

  details?: string[];
}

export interface MappedServerError<TField extends string> {
  field?: {
    name: TField;
    messageKey: string;
  };

  alert?: FormAlert;
}

/*
 * Codes that have their own message in
 * errors.server (anything else → GENERIC).
 */
export const KNOWN_SERVER_CODES = new Set([
  "PERMISSION_DENIED",
  "SEC_PRIVILEGE_ESCALATION_DENIED",
  "ENTITLEMENT_EXCEEDED",
  "RESTAURANT_UPDATE_EMPTY",
  "RESTAURANT_PROFILE_NOT_FOUND",
  "BRANCH_UPDATE_EMPTY",
  "INSTANCE_LIMITS_NOT_CONFIGURED",
  "SCOPE_OUT_OF_BOUNDS",
  "WAREHOUSE_NOT_FOUND",
  "INVALID_WAREHOUSE_BRANCH_ASSIGNMENT",
  "WAREHOUSE_ALREADY_FROZEN",
  "WAREHOUSE_NOT_FROZEN",
  "WAREHOUSE_SUPPLY_LINK_ALREADY_EXISTS",
  "WAREHOUSE_SUPPLY_SELF_LINK_NOT_ALLOWED",
  "INVALID_WAREHOUSE_SUPPLY_DIRECTION",
  "WAREHOUSE_SUPPLY_LINK_NOT_FOUND",
  "INSUFFICIENT_STOCK",
  "WAREHOUSE_FROZEN",
  "MOVEMENT_ALREADY_REVERSED",
  "MOVEMENT_NOT_FOUND",
  "DUPLICATE_SOURCE_REFERENCE",
  "ZERO_QUANTITY_MOVEMENT",
  "ITEM_NOT_FOUND_OR_INACTIVE",
  "ITEM_NOT_FOUND",
  "INCOMPATIBLE_UOM",
  "INVALID_CONVERSION_FACTOR",
  "BASE_UNIT_REQUIRED",
  "BRANCH_CODE_ALREADY_EXISTS",
  "HEAD_OFFICE_ALREADY_EXISTS",
  "INVALID_PARENT_BRANCH",
  "INVALID_HEAD_OFFICE_PARENT",
  "ROLE_CODE_ALREADY_EXISTS",
  "ROLE_NOT_FOUND",
  "ROLE_INACTIVE",
  "PARENT_ROLE_NOT_FOUND",
  "PARENT_ROLE_INACTIVE",
  "ROLE_INHERITANCE_CYCLE",
  "INVALID_PERMISSION",
  "DUPLICATE_ROLE_PERMISSION",
  "USER_NOT_FOUND",
  "SEC_SCOPE_BRANCH_REQUIRED",
  "SEC_SCOPE_BRANCH_INVALID",
  "TENANT_SCOPE_ID_NOT_ALLOWED",
  "USER_ROLE_ASSIGNMENT_NOT_FOUND",
  "USER_ROLE_REVOKE_CONFLICT",
  "WAREHOUSE_CODE_ALREADY_EXISTS",
  "SEC_USER_EMAIL_EXISTS",
  "SEC_USERNAME_EXISTS",
  "SEC_USER_PHONE_EXISTS",
  "SEC_SELF_STATUS_CHANGE_DENIED",
  "BRANCH_NOT_FOUND",
  "EMAIL_ALREADY_VERIFIED",
  "USER_EMAIL_MISSING",
  "EMAIL_DELIVERY_FAILED",
  /*
   * Inventory — Items.md
   */
  "ITEM_SKU_DUPLICATE",
  "UOM_INACTIVE",
  "NOTHING_TO_UPDATE",
  "ITEM_HAS_STOCK",
  /*
   * UOM-contract.md §18
   */
  "UNIT_NOT_FOUND",
  "UNIT_LINK_NOT_FOUND",
  "DENSITY_NOT_DEFINED",
  "SYSTEM_UNIT_READONLY",
  "UNIT_INACTIVE",
  "INVALID_FACTOR",
  "CATEGORY_MISMATCH",
  "UNIT_NOT_LINKED_TO_ITEM",
  "PARENT_UNIT_NOT_FOUND",
  "MAX_UNIT_LEVELS_EXCEEDED",
  "CIRCULAR_UNIT_HIERARCHY",
  "CONVERSION_PATH_NOT_FOUND",
  "DENSITY_NOT_APPLICABLE",
  "INVALID_DENSITY_VALUE",
  "DUAL_DISPLAY_UNIT_REQUIRED",
  "QTY_FRACTION_ON_INDIVISIBLE_UNIT",
  "ALTERNATE_UNIT_ALREADY_LINKED",
  "CONCURRENT_REVISION_CONFLICT",
  "BASE_UNIT_LOCKED_HAS_MOVEMENTS",
  "UOM_CATEGORY_NOT_FOUND",
  "INVALID_DIMENSION",
  "UOM_CATEGORY_CODE_DUPLICATE",
  "CATEGORY_NAME_DUPLICATE",
  "SYSTEM_CATEGORY_READONLY",
  "UOM_CATEGORY_UPDATE_EMPTY",
  "CATEGORY_INACTIVE",
  "UNIT_CODE_DUPLICATE",
  "UOM_UNIT_UPDATE_EMPTY",
]);

function formatAmount(value: unknown): string {
  const number = Number(value);

  return Number.isFinite(number)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(number)
    : "—";
}

function stringList(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
    ? value
    : undefined;
}

export function mapServerError<TField extends string>(
  error: unknown,
  fieldCodes: FieldCodeMap<TField> = {},
): MappedServerError<TField> {
  if (error instanceof BackendPendingError) {
    return { alert: { messageKey: "server.NOT_CONNECTED" } };
  }

  const apiError = toApiError(error);

  if (apiError.kind === "network") {
    return { alert: { messageKey: "server.NETWORK" } };
  }

  const code = apiError.code;

  /*
   * Field-level: shown under the field.
   */
  const fieldName = code ? fieldCodes[code] : undefined;

  if (code && fieldName) {
    return {
      field: {
        name: fieldName,
        messageKey: KNOWN_SERVER_CODES.has(code)
          ? `server.${code}`
          : "server.VALIDATION",
      },
    };
  }

  if (code === "SEC_PRIVILEGE_ESCALATION_DENIED") {
    return {
      alert: {
        messageKey: "server.SEC_PRIVILEGE_ESCALATION_DENIED",
        detailsKey: "server.SEC_PRIVILEGE_ESCALATION_DENIED_details",
        details: stringList(apiError.data.missing_permissions),
      },
    };
  }

  if (code === "ENTITLEMENT_EXCEEDED") {
    return {
      alert: {
        messageKey: "server.ENTITLEMENT_EXCEEDED",
        values: { limit: apiError.data.limit ?? "—" },
      },
    };
  }

  /*
   * Stock contract §4.5: how much there is,
   * in the item's base unit.
   */
  if (code === "INSUFFICIENT_STOCK") {
    return {
      alert: {
        messageKey: "server.INSUFFICIENT_STOCK",
        values: {
          available: formatAmount(apiError.data.qty_on_hand),
        },
      },
    };
  }

  /*
   * Items §5: can't archive while stock is
   * left — say how much (base unit).
   */
  if (code === "ITEM_HAS_STOCK") {
    return {
      alert: {
        messageKey: "server.ITEM_HAS_STOCK",
        values: {
          qty: formatAmount(apiError.data.qty_on_hand),
        },
      },
    };
  }

  if (code && KNOWN_SERVER_CODES.has(code)) {
    return { alert: { messageKey: `server.${code}` } };
  }

  if (apiError.status === 403) {
    return { alert: { messageKey: "server.PERMISSION_DENIED" } };
  }

  if (apiError.status === 404) {
    return { alert: { messageKey: "server.NOT_FOUND" } };
  }

  if (apiError.status === 400 || apiError.status === 422) {
    return { alert: { messageKey: "server.VALIDATION" } };
  }

  return { alert: { messageKey: "server.GENERIC" } };
}
