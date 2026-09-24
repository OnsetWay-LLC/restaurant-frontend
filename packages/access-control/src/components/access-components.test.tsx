import { renderToStaticMarkup } from "react-dom/server";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { makeAccessProfile } from "../testing";

import type { AccessProfile } from "../types";

const getMyAccessProfile = vi.fn<() => Promise<AccessProfile>>();

vi.mock("../api", () => ({
  getMyAccessProfile: () => getMyAccessProfile(),
}));

const { clearAccessProfile, loadMyAccessProfile } = await import(
  "../store/access-profile.store"
);

const { Can } = await import("./Can");
const { RequirePermission } = await import("./RequirePermission");
const { AccessScopeProvider } = await import("../scope");

async function signInAs(profile: AccessProfile) {
  clearAccessProfile();
  getMyAccessProfile.mockResolvedValueOnce(profile);
  await loadMyAccessProfile();
}

const cashier = makeAccessProfile({
  apps: ["pos"],
  tenant: ["org.branch.view"],
});

const owner = makeAccessProfile({
  apps: ["restaurant", "pos", "kds"],
  tenant: ["org.branch.view", "org.branch.create"],
});

const branchManager = makeAccessProfile({
  apps: ["restaurant"],
  branches: { "branch-a": ["org.branch.view", "org.branch.update"] },
});

describe("<Can>", () => {
  beforeEach(() => {
    getMyAccessProfile.mockReset();
  });

  it("hides “Add branch” from a cashier", async () => {
    await signInAs(cashier);

    const html = renderToStaticMarkup(
      <Can permission="org.branch.create" fallback="hidden">
        <button>Add branch</button>
      </Can>,
    );

    expect(html).toBe("hidden");
  });

  it("shows “Add branch” to the owner", async () => {
    await signInAs(owner);

    const html = renderToStaticMarkup(
      <Can permission="org.branch.create">
        <button>Add branch</button>
      </Can>,
    );

    expect(html).toBe("<button>Add branch</button>");
  });

  it("uses the branch scope when provided", async () => {
    await signInAs(branchManager);

    const tenant = renderToStaticMarkup(
      <Can permission="org.branch.update" fallback="no">
        yes
      </Can>,
    );

    const branch = renderToStaticMarkup(
      <AccessScopeProvider scope={{ type: "branch", branchId: "branch-a" }}>
        <Can permission="org.branch.update" fallback="no">
          yes
        </Can>
      </AccessScopeProvider>,
    );

    const otherBranch = renderToStaticMarkup(
      <AccessScopeProvider scope={{ type: "branch", branchId: "branch-b" }}>
        <Can permission="org.branch.update" fallback="no">
          yes
        </Can>
      </AccessScopeProvider>,
    );

    expect([tenant, branch, otherBranch]).toEqual(["no", "yes", "no"]);
  });
});

describe("<RequirePermission>", () => {
  it("renders the page when allowed, the fallback otherwise", async () => {
    await signInAs(cashier);

    expect(
      renderToStaticMarkup(
        <RequirePermission permission="org.branch.view" fallback="403">
          page
        </RequirePermission>,
      ),
    ).toBe("page");

    expect(
      renderToStaticMarkup(
        <RequirePermission permission="sec.role.create" fallback="403">
          page
        </RequirePermission>,
      ),
    ).toBe("403");
  });
});
