import { describe, expect, it } from "vitest";

import { BackendPendingError, describeLoadError, missingPermissionOf } from "./server-errors";

const http = (status: number, data: Record<string, unknown>) => ({
  kind: "http",
  status,
  code: (data.code as string | undefined) ?? null,
  message: (data.message as string | undefined) ?? undefined,
  data,
});

describe("why a screen couldn't load", () => {
  it("names a missing permission", () => {
    const error = http(403, { code: "PERMISSION_DENIED", message: "Missing permission 'acc.trial-balance.view'" });

    expect(describeLoadError(error).kind).toBe("forbidden");
    expect(missingPermissionOf(error)).toBe("acc.trial-balance.view");
  });

  it("tells a signed-out session apart", () => {
    expect(describeLoadError(http(401, { code: "ACCESS_TOKEN_REQUIRED", message: "Access token is required." })).kind).toBe("session");
  });

  it("knows an endpoint the server doesn't have yet", () => {
    const info = describeLoadError(http(404, { message: "Cannot GET /api/v1/accounting/tax-returns/preview", error: "Not Found", statusCode: 404 }));

    expect(info).toMatchObject({ kind: "missing", messageKey: "server.ENDPOINT_MISSING" });
    expect(describeLoadError(new BackendPendingError("/x")).kind).toBe("missing");
  });

  it("uses the business message of a known code", () => {
    expect(describeLoadError(http(422, { code: "FISCAL_YEAR_NOT_CONFIGURED", message: "Fiscal year not configured" }))).toMatchObject({ kind: "known", messageKey: "server.FISCAL_YEAR_NOT_CONFIGURED" });
    expect(describeLoadError(http(422, { code: "ACC_BOOK_NOT_INITIALIZED", message: "x" })).kind).toBe("known");
  });

  it("keeps the server's sentence for support on a refused request", () => {
    const info = describeLoadError(http(400, { message: ["from must be a date", "property foo should not exist"], statusCode: 400 }));

    expect(info).toMatchObject({ kind: "invalid", messageKey: "server.REQUEST_INVALID" });
    expect(info.detail).toBe("from must be a date · property foo should not exist");
  });

  it("separates the server failing and the network", () => {
    expect(describeLoadError(http(500, { message: "Internal server error" })).kind).toBe("server");
    expect(describeLoadError({ kind: "network", status: null, code: null, data: {} }).kind).toBe("network");
    expect(describeLoadError(http(409, { code: "SOMETHING_NEW" })).kind).toBe("generic");
  });
});
