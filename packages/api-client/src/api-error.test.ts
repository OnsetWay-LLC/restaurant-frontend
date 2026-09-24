import {
  AxiosError,
} from "axios";

import {
  describe,
  expect,
  it,
} from "vitest";

import {
  isApiError,
  toApiError,
} from "./api-error";

describe("toApiError", () => {
  it("classifies an Axios error without response as network", () => {
    const error = new AxiosError(
      "Network Error",
      "ERR_NETWORK",
    );

    expect(toApiError(error)).toEqual({
      kind: "network",
      status: null,
      code: null,
      message: "Network Error",
      data: {},
    });
  });

  it("reads status, Backend code and body from an HTTP error", () => {
    const apiError = toApiError({
      isAxiosError: true,
      message: "Request failed with status code 403",
      response: {
        status: 403,
        data: {
          code: "PERMISSION_DENIED",
          message: "Not allowed",
          missing_permissions: ["org.branch.create"],
        },
      },
    });

    expect(apiError).toEqual({
      kind: "http",
      status: 403,
      code: "PERMISSION_DENIED",
      message: "Not allowed",
      data: {
        code: "PERMISSION_DENIED",
        message: "Not allowed",
        missing_permissions: ["org.branch.create"],
      },
    });
  });

  it("falls back to the Axios message when the body has none", () => {
    const apiError = toApiError({
      isAxiosError: true,
      message: "Request failed with status code 502",
      response: {
        status: 502,
        data: "<html>Bad gateway</html>",
      },
    });

    expect(apiError).toMatchObject({
      kind: "http",
      status: 502,
      code: null,
      message: "Request failed with status code 502",
      data: {},
    });
  });

  it("treats non-HTTP values as unknown", () => {
    expect(toApiError(new Error("boom")).kind).toBe("unknown");
    expect(toApiError("boom").kind).toBe("unknown");
    expect(toApiError(null).kind).toBe("unknown");
  });

  it("returns an existing ApiError unchanged", () => {
    const apiError = toApiError({
      isAxiosError: true,
      response: {
        status: 401,
        data: {
          code: "SEC_SESSION_REVOKED",
        },
      },
    });

    expect(isApiError(apiError)).toBe(true);
    expect(toApiError(apiError)).toBe(apiError);
  });
});
