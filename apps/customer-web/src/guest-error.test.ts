import type { MenuT } from "@onsetway/menu-renderer";
import { describe, expect, it } from "vitest";

import { disabledReason, guestError } from "./guest-api";

const failure = (data: Record<string, unknown>) => ({ isAxiosError: true, message: "403", response: { status: 403, data } });
const t = ((key: string) => key) as unknown as MenuT;

describe("guestError — QR_DISABLED reason", () => {
  it("hall_screen_only gets its own line", () => {
    expect(guestError(t, failure({ code: "QR_DISABLED", reason: "hall_screen_only" }))).toBe("guestErrors.QR_DISABLED_HALL_SCREEN_ONLY");
    expect(guestError(t, failure({ code: "QR_DISABLED", details: { reason: "hall_screen_only" } }))).toBe("guestErrors.QR_DISABLED_HALL_SCREEN_ONLY");
  });

  it("no reason or an unknown one → the general off line", () => {
    expect(guestError(t, failure({ code: "QR_DISABLED" }))).toBe("guestErrors.QR_DISABLED");
    expect(guestError(t, failure({ code: "QR_DISABLED", reason: "qr_disabled" }))).toBe("guestErrors.QR_DISABLED");
    expect(disabledReason(failure({ code: "QR_DISABLED" }))).toBeNull();
  });
});
