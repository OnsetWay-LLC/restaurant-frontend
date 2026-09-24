import {
  describe,
  expect,
  it,
} from "vitest";

import {
  mapAuthApiError,
} from "./auth-error.mapper";

function httpError(
  status: number,
  data: unknown,
) {
  return {
    message:
      `Request failed with status code ${status}`,

    response: {
      status,
      data,
    },
  };
}

describe("mapAuthApiError", () => {
  it("maps an Axios error without response to NETWORK_ERROR", () => {
    expect(
      mapAuthApiError({
        isAxiosError:
          true,
        message:
          "Network Error",
      }),
    ).toEqual({
      status: null,
      code: "NETWORK_ERROR",
      message: "Network Error",
    });
  });

  it("does not mistake a programming error for a network error", () => {
    expect(
      mapAuthApiError(
        new Error("API client is not configured."),
      ).code,
    ).toBe("UNKNOWN");
  });

  it("keeps known contract codes and extra fields", () => {
    expect(
      mapAuthApiError(
        httpError(429, {
          code: "MFA_RESEND_TOO_SOON",
          message: "Too soon",
          retry_after_seconds: 35,
        }),
      ),
    ).toEqual({
      status: 429,
      code: "MFA_RESEND_TOO_SOON",
      message: "Too soon",
      retryAfterSeconds: 35,
      attemptsRemaining: undefined,
    });

    expect(
      mapAuthApiError(
        httpError(401, {
          code: "INVALID_MFA_CODE",
          attempts_remaining: 3,
        }),
      ),
    ).toMatchObject({
      status: 401,
      code: "INVALID_MFA_CODE",
      attemptsRemaining: 3,
    });
  });

  it("maps an unknown 400 code to VALIDATION_ERROR", () => {
    expect(
      mapAuthApiError(
        httpError(400, {
          code: "SOMETHING_NEW",
        }),
      ).code,
    ).toBe("VALIDATION_ERROR");
  });

  it("maps any other unknown code to UNKNOWN", () => {
    expect(
      mapAuthApiError(
        httpError(500, {}),
      ).code,
    ).toBe("UNKNOWN");

    expect(
      mapAuthApiError(
        "boom",
      ),
    ).toEqual({
      status: null,
      code: "UNKNOWN",
    });
  });
});
