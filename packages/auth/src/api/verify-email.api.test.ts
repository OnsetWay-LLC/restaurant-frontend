import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const post = vi.hoisted(() => vi.fn());

vi.mock("@onsetway/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@onsetway/api-client")>()),
  getApiClient: () => ({ post }),
}));

import {
  resetVerifyEmailRequests,
  verifyEmail,
} from "./verify-email.api";

import {
  mapAuthApiError,
} from "./auth-error.mapper";

afterEach(() => {
  post.mockReset();
  resetVerifyEmailRequests();
});

describe("verifyEmail (Email Verification v1.3 §2)", () => {
  it("sends the token once, even when called twice (StrictMode)", async () => {
    post.mockResolvedValue({ data: { success: true, email: "employee@example.com" } });

    const [first, second] = await Promise.all([verifyEmail("T1"), verifyEmail("T1")]);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("/auth/verify-email", { token: "T1" });
    expect(first).toEqual({ email: "employee@example.com" });
    expect(second).toBe(first);
  });

  it("maps an invalid / expired / used link", async () => {
    post.mockRejectedValue({
      isAxiosError: true,
      response: { status: 400, data: { code: "INVALID_OR_EXPIRED_VERIFICATION_TOKEN" } },
    });

    await expect(verifyEmail("OLD")).rejects.toMatchObject({
      code: "INVALID_OR_EXPIRED_VERIFICATION_TOKEN",
    });
  });

  it("lets 'Try again' really retry after a network failure", async () => {
    post
      .mockRejectedValueOnce({ isAxiosError: true, message: "Network Error", request: {} })
      .mockResolvedValueOnce({ data: { success: true, email: "a@b.co" } });

    await expect(verifyEmail("T2")).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    await expect(verifyEmail("T2")).resolves.toEqual({ email: "a@b.co" });
    expect(post).toHaveBeenCalledTimes(2);
  });
});

describe("login: EMAIL_NOT_VERIFIED", () => {
  it("is a known auth code (403, no token issued)", () => {
    expect(
      mapAuthApiError({
        isAxiosError: true,
        response: { status: 403, data: { code: "EMAIL_NOT_VERIFIED" } },
      }),
    ).toMatchObject({ status: 403, code: "EMAIL_NOT_VERIFIED" });
  });
});
