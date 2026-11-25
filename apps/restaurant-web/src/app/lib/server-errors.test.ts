import { describe, expect, it } from "vitest";

import { BackendPendingError, KNOWN_SERVER_CODES, loadErrorOf, mapServerError, missingPermissionOf } from "./server-errors";

/*
 * errors.json of every language, read at
 * build time.
 */
const ERROR_FILES = import.meta.glob<{ server: Record<string, string> }>(
  "../../../../../packages/i18n/src/locales/*/errors.json",
  { eager: true, import: "default" },
);

function httpError(status: number, data: Record<string, unknown> = {}) {
  return { isAxiosError: true, response: { status, data } };
}

describe("mapServerError", () => {
  it("puts a mapped code under its field", () => {
    expect(
      mapServerError(httpError(409, { code: "BRANCH_CODE_ALREADY_EXISTS" }), {
        BRANCH_CODE_ALREADY_EXISTS: "code",
      }),
    ).toEqual({
      field: { name: "code", messageKey: "server.BRANCH_CODE_ALREADY_EXISTS" },
    });
  });

  it("privilege escalation → alert with the missing permissions", () => {
    expect(
      mapServerError(
        httpError(403, {
          code: "SEC_PRIVILEGE_ESCALATION_DENIED",
          missing_permissions: ["app.pos.access"],
        }),
      ),
    ).toEqual({
      alert: {
        messageKey: "server.SEC_PRIVILEGE_ESCALATION_DENIED",
        detailsKey: "server.SEC_PRIVILEGE_ESCALATION_DENIED_details",
        details: ["app.pos.access"],
      },
    });
  });

  it("stock only in expired / blocked batches → alert with both amounts", () => {
    expect(
      mapServerError(
        httpError(409, { code: "NO_AVAILABLE_BATCH", qty_on_hand: "8.0000", qty_available: "0.0000" }),
      ),
    ).toEqual({
      alert: {
        messageKey: "server.NO_AVAILABLE_BATCH",
        values: { onHand: "8", available: "0" },
      },
    });
  });

  it("FEFO skipped without a reason → under the reason field", () => {
    expect(
      mapServerError(httpError(422, { code: "OVERRIDE_REASON_REQUIRED" }), {
        OVERRIDE_REASON_REQUIRED: "reason",
      }),
    ).toEqual({
      field: { name: "reason", messageKey: "server.OVERRIDE_REASON_REQUIRED" },
    });
  });

  it("unbalanced journal entry → alert with the difference", () => {
    expect(
      mapServerError(httpError(422, { code: "JOURNAL_ENTRY_UNBALANCED", difference: "0.5000" })),
    ).toEqual({
      alert: {
        messageKey: "server.JOURNAL_ENTRY_UNBALANCED",
        values: { difference: "0.5" },
      },
    });
  });

  it("HR and accounting codes have their own message", () => {
    for (const code of ["DUPLICATE_NATIONAL_ID", "PERIOD_LOCKED", "SELF_APPROVAL_NOT_ALLOWED", "BATCH_EXPIRED"]) {
      expect(mapServerError(httpError(409, { code }))).toEqual({
        alert: { messageKey: `server.${code}` },
      });
    }
  });

  it("item still has stock → alert with how much is left", () => {
    expect(
      mapServerError(httpError(409, { code: "ITEM_HAS_STOCK", qty_on_hand: "12.5000" })),
    ).toEqual({
      alert: {
        messageKey: "server.ITEM_HAS_STOCK",
        values: { qty: new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(12.5) },
      },
    });
  });

  it("PAYMENT_METHOD_ACCOUNT_MISMATCH names the account and says what fits the method (2026-11-23 §1)", () => {
    expect(mapServerError(httpError(422, { code: "PAYMENT_METHOD_ACCOUNT_MISMATCH", payment_method: "cash", account_code: "1102001" }))).toEqual({
      alert: { messageKey: "server.PAYMENT_METHOD_ACCOUNT_MISMATCH_cash", values: { account: "1102001" } },
    });
    expect(mapServerError(httpError(422, { code: "PAYMENT_METHOD_ACCOUNT_MISMATCH", payment_method: "barter" })).alert).toEqual({
      messageKey: "server.PAYMENT_METHOD_ACCOUNT_MISMATCH",
      values: { account: "—" },
    });

    for (const [file, json] of Object.entries(ERROR_FILES)) {
      for (const method of ["cash", "bank_transfer", "cheque", "card", "wallet"]) {
        expect(json.server[`PAYMENT_METHOD_ACCOUNT_MISMATCH_${method}`], `${file} → ${method}`).toContain("{{account}}");
      }
    }
  });

  it("every known code has a message in all 9 languages", () => {
    const languages = Object.keys(ERROR_FILES);

    expect(languages).toHaveLength(9);

    for (const [file, json] of Object.entries(ERROR_FILES)) {
      for (const code of KNOWN_SERVER_CODES) {
        expect(json.server[code], `${file} → ${code}`).toBeTypeOf("string");
      }
    }
  });

  it("shelf codes (v1.5 §1) have their own message", () => {
    for (const code of [
      "SYSTEM_WAREHOUSE_LOCKED",
      "LOCATION_CODE_DUPLICATE",
      "LOCATION_HAS_STOCK",
      "LOCATION_REQUIRED",
      "WAREHOUSE_HAS_NO_LOCATIONS",
      "TRANSFER_REVERSAL_NOT_ALLOWED",
      "SAME_LOCATION",
    ]) {
      expect(mapServerError(httpError(422, { code }))).toEqual({
        alert: { messageKey: `server.${code}` },
      });
    }
  });

  it("items and UOM codes have their own message", () => {
    for (const code of [
      "ITEM_SKU_DUPLICATE",
      "BASE_UNIT_LOCKED_HAS_MOVEMENTS",
      "QTY_FRACTION_ON_INDIVISIBLE_UNIT",
      "CONVERSION_PATH_NOT_FOUND",
      "SYSTEM_UNIT_READONLY",
    ]) {
      expect(mapServerError(httpError(422, { code }))).toEqual({
        alert: { messageKey: `server.${code}` },
      });
    }
  });

  it("plan limit → alert with the limit", () => {
    expect(
      mapServerError(httpError(403, { code: "ENTITLEMENT_EXCEEDED", limit: 5 })),
    ).toEqual({
      alert: { messageKey: "server.ENTITLEMENT_EXCEEDED", values: { limit: 5 } },
    });
  });

  it("known code without a field → alert", () => {
    expect(
      mapServerError(httpError(422, { code: "ROLE_INHERITANCE_CYCLE" })).alert
        ?.messageKey,
    ).toBe("server.ROLE_INHERITANCE_CYCLE");
  });

  it("an endpoint not built yet gives the not-connected alert", () => {
    expect(mapServerError(new BackendPendingError("POST /security/users"))).toEqual({
      alert: { messageKey: "server.NOT_CONNECTED" },
    });
  });

  it("duplicate user email goes under the email field", () => {
    expect(
      mapServerError(httpError(409, { code: "SEC_USER_EMAIL_EXISTS" }), {
        SEC_USER_EMAIL_EXISTS: "email",
      }).field,
    ).toEqual({ name: "email", messageKey: "server.SEC_USER_EMAIL_EXISTS" });
  });

  it.each([
    [httpError(403), "server.PERMISSION_DENIED"],
    [httpError(404), "server.NOT_FOUND"],
    [httpError(400, { message: ["x"] }), "server.VALIDATION"],
    [httpError(500), "server.GENERIC"],
    [{ isAxiosError: true, message: "Network Error" }, "server.NETWORK"],
    [httpError(409, { code: "SOMETHING_NEW" }), "server.GENERIC"],
  ])("fallbacks %#", (error, key) => {
    expect(mapServerError(error).alert?.messageKey).toBe(key);
  });
});

describe("403 without the permission", () => {
  it("finds the missing permission (field or message)", () => {
    expect(missingPermissionOf(httpError(403, { required_permission: "inv.warehouse.view" }))).toBe("inv.warehouse.view");
    expect(missingPermissionOf(httpError(403, { message: "Missing permission 'trf.transfer_request.update'" }))).toBe("trf.transfer_request.update");
    expect(missingPermissionOf(httpError(403, {}))).toBeNull();
    expect(missingPermissionOf(httpError(500, { permission: "x.y.view" }))).toBeNull();
  });

  it("a load error: forbidden or not", () => {
    expect(loadErrorOf(httpError(403, { permission: "inv.warehouse.view" }))).toMatchObject({ forbidden: true });
    expect(loadErrorOf(httpError(403, { permission: "inv.warehouse.view" })).permission).not.toBeNull();
    expect(loadErrorOf(httpError(403, {}))).toEqual({ forbidden: true, permission: null });
    expect(loadErrorOf(httpError(500, {}))).toEqual({ forbidden: false, permission: null });
  });

  it("an action's 403 names the permission", () => {
    expect(mapServerError(httpError(403, { code: "PERMISSION_DENIED", required_permission: "trf.transfer_request.update" })).alert?.messageKey).toBe(
      "server.PERMISSION_DENIED_NEEDS",
    );
  });
});
