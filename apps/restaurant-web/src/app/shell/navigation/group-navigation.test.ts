import { describe, expect, it } from "vitest";

import { Users } from "lucide-react";

import { groupContainsPath, groupNavigation } from "./group-navigation";

import type { NavigationItem } from "./navigation.types";

const item = (key: string, path: string, sectionKey?: string): NavigationItem => ({
  key,
  labelKey: key,
  icon: Users,
  path,
  sectionKey,
});

const NAV = [
  item("home", "/"),
  item("restaurant", "/organization/restaurant", "organization"),
  item("branches", "/organization/branches", "organization"),
  item("users", "/security/users", "security"),
];

describe("groupNavigation", () => {
  it("groups consecutive items by section, keeping order", () => {
    expect(
      groupNavigation(NAV).map((group) => [
        group.sectionKey,
        group.items.map((entry) => entry.key),
      ]),
    ).toEqual([
      [null, ["home"]],
      ["organization", ["restaurant", "branches"]],
      ["security", ["users"]],
    ]);
  });
});

describe("groupContainsPath", () => {
  const [, organization, security] = groupNavigation(NAV);

  it("matches the page and its sub-pages", () => {
    expect(groupContainsPath(security, "/security/users")).toBe(true);
    expect(groupContainsPath(security, "/security/users/42")).toBe(true);
  });

  it("does not match other sections or look-alike paths", () => {
    expect(groupContainsPath(organization, "/security/users")).toBe(false);
    expect(groupContainsPath(security, "/security/users-archive")).toBe(false);
  });
});
