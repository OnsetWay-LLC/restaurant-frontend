import { describe, expect, it } from "vitest";

import { makeAccessProfile } from "@onsetway/access-control/testing";

import { APP_CATALOG } from "../config/app-catalog";

import { decideLauncherTarget } from "./launcher-target";

describe("decideLauncherTarget", () => {
  it("0 apps → none (/no-access)", () => {
    expect(
      decideLauncherTarget(makeAccessProfile({ apps: [] }), APP_CATALOG),
    ).toEqual({ type: "none" });
  });

  it("1 app → open it directly (cashier → POS)", () => {
    const target = decideLauncherTarget(
      makeAccessProfile({ apps: ["pos"] }),
      APP_CATALOG,
    );

    expect(target.type).toBe("open");
    expect(target.type === "open" && target.app.href).toBe("/apps/pos/");
  });

  it("2+ apps → choose, in catalog order (owner)", () => {
    const target = decideLauncherTarget(
      makeAccessProfile({ apps: ["kds", "restaurant", "pos"] }),
      APP_CATALOG,
    );

    expect(target.type).toBe("choose");
    expect(
      target.type === "choose" && target.apps.map((app) => app.code),
    ).toEqual(["restaurant", "pos", "kds"]);
  });

  it("ignores applications the frontend does not know", () => {
    const profile = makeAccessProfile({ apps: ["restaurant"] });

    profile.applications.push({
      code: "unknown" as never,
      tenantAccess: true,
      branchIds: [],
    });

    expect(decideLauncherTarget(profile, APP_CATALOG).type).toBe("open");
  });
});
