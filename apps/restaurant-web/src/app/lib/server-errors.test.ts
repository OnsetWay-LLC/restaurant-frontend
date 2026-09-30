import { describe, expect, it } from "vitest";

import { BackendPendingError, mapServerError } from "./server-errors";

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
