import { describe, expect, it } from "vitest";

import { Users } from "lucide-react";

import { buildNavigation, getAllowedFeatures } from "./build-navigation";

import type { FeatureDefinition } from "./feature.types";

const feature = (
  key: string,
  section: FeatureDefinition["section"],
  permission?: string,
  hidden?: boolean,
): FeatureDefinition => ({
  key,
  section,
  path: key,
  labelKey: key,
  icon: Users,
  permission,
  hidden,
  element: null,
});

const FEATURES = [
  feature("warehouses", "inventory", "inv.warehouse.view"),
  feature("branches", "organization", "org.branch.view"),
  feature("users", "security", "sec.user.view"),
  feature("user-profile", "security", "sec.user.view", true),
  feature("roles", "security", "sec.permission.view"),
];

const keys = (items: { key: string }[]) => items.map((item) => item.key);

describe("buildNavigation", () => {
  it("owner: home, then every allowed screen in section order", () => {
    const items = buildNavigation(
      FEATURES,
      new Set([
        "org.branch.view",
        "sec.user.view",
        "sec.permission.view",
        "inv.warehouse.view",
      ]),
    );

    expect(keys(items)).toEqual(["home", "branches", "users", "roles", "warehouses"]);
  });

  it("hides detail pages and forbidden screens; empty sections vanish", () => {
    const items = buildNavigation(FEATURES, new Set(["org.branch.view"]));

    expect(keys(items)).toEqual(["home", "branches"]);
    expect(items.some((item) => item.sectionKey === "security")).toBe(false);
  });

  it("never links other apps (POS opens from /apps)", () => {
    const items = buildNavigation(FEATURES, new Set(["app.pos.access"]));

    expect(keys(items)).toEqual(["home"]);
    expect(items.some((item) => item.external)).toBe(false);
  });
});

describe("getAllowedFeatures", () => {
  it("keeps features that need no permission", () => {
    expect(
      keys(getAllowedFeatures([feature("open", "security")], new Set())),
    ).toEqual(["open"]);
  });
});
