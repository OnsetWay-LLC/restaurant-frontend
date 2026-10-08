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

describe("decideLauncherTarget — employees and «Apps» buttons", () => {
  const one = makeAccessProfile({ apps: ["pos"] });
  const none = makeAccessProfile({ apps: [] });
  const many = makeAccessProfile({ apps: ["restaurant", "pos"] });

  it("waits while asking whether the user is an employee (0 or 1 app)", () => {
    expect(decideLauncherTarget(one, APP_CATALOG, { stay: false, link: "pending" }).type).toBe("wait");
    expect(decideLauncherTarget(none, APP_CATALOG, { stay: false, link: "pending" }).type).toBe("wait");
  });

  it("2+ apps never wait (the choice shows right away)", () => {
    expect(decideLauncherTarget(many, APP_CATALOG, { stay: false, link: "pending" }).type).toBe("choose");
  });

  it("linked employee with one app stays on /apps (punch strip + their app)", () => {
    const target = decideLauncherTarget(one, APP_CATALOG, { stay: false, link: "linked" });

    expect(target.type).toBe("choose");
    expect(target.type === "choose" && target.apps.map((app) => app.code)).toEqual(["pos"]);
  });

  it("not linked, one app → opened directly (as before)", () => {
    expect(decideLauncherTarget(one, APP_CATALOG, { stay: false, link: "not_linked" }).type).toBe("open");
    expect(decideLauncherTarget(one, APP_CATALOG, { stay: false, link: "unavailable" }).type).toBe("open");
    expect(decideLauncherTarget(one, APP_CATALOG, { stay: false, link: "not_active" }).type).toBe("open");
  });

  it("?stay=1 (an «Apps» button) never bounces back into the only app", () => {
    expect(decideLauncherTarget(one, APP_CATALOG, { stay: true, link: "not_linked" }).type).toBe("choose");
    expect(decideLauncherTarget(one, APP_CATALOG, { stay: true, link: "pending" }).type).toBe("choose");
  });

  it("linked employee with no app → «My account»; not linked → no access", () => {
    expect(decideLauncherTarget(none, APP_CATALOG, { stay: false, link: "linked" }).type).toBe("account");
    expect(decideLauncherTarget(none, APP_CATALOG, { stay: true, link: "linked" }).type).toBe("account");
    expect(decideLauncherTarget(none, APP_CATALOG, { stay: false, link: "not_linked" }).type).toBe("none");
  });
});
