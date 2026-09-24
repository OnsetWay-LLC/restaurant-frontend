import { beforeEach, describe, expect, it, vi } from "vitest";

import { makeAccessProfile } from "../testing";

import type { AccessProfile } from "../types";

const getMyAccessProfile = vi.fn<() => Promise<AccessProfile>>();

vi.mock("../api", () => ({
  getMyAccessProfile: () => getMyAccessProfile(),
}));

const {
  clearAccessProfile,
  getAccessProfileState,
  loadMyAccessProfile,
} = await import("./access-profile.store");

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

const ahmad = makeAccessProfile({ userId: "ahmad", apps: ["restaurant"] });
const sara = makeAccessProfile({ userId: "sara", apps: ["pos"] });

describe("access profile store", () => {
  beforeEach(() => {
    getMyAccessProfile.mockReset();
    clearAccessProfile();
  });

  it("loads once while a request is running", async () => {
    const request = deferred<AccessProfile>();
    getMyAccessProfile.mockReturnValue(request.promise);

    const first = loadMyAccessProfile();
    const second = loadMyAccessProfile();

    expect(getMyAccessProfile).toHaveBeenCalledTimes(1);
    expect(getAccessProfileState().status).toBe("loading");

    request.resolve(ahmad);

    await expect(first).resolves.toBe(ahmad);
    await expect(second).resolves.toBe(ahmad);
    expect(getAccessProfileState()).toMatchObject({
      status: "ready",
      profile: ahmad,
    });
  });

  it("drops a late response from before clear (no stale user)", async () => {
    const ahmadRequest = deferred<AccessProfile>();
    getMyAccessProfile.mockReturnValueOnce(ahmadRequest.promise);

    const ahmadLoad = loadMyAccessProfile();

    // Ahmad signs out while his request is still running.
    clearAccessProfile();

    // Sara signs in.
    getMyAccessProfile.mockResolvedValueOnce(sara);
    await loadMyAccessProfile();

    // Ahmad's response arrives late.
    ahmadRequest.resolve(ahmad);
    await ahmadLoad;

    expect(getAccessProfileState().profile).toBe(sara);
  });

  it("a late response after clear keeps the state empty", async () => {
    const request = deferred<AccessProfile>();
    getMyAccessProfile.mockReturnValueOnce(request.promise);

    const load = loadMyAccessProfile();
    clearAccessProfile();

    request.resolve(ahmad);
    await load;

    expect(getAccessProfileState()).toMatchObject({
      status: "idle",
      profile: null,
    });
  });

  it("does not keep the previous profile while reloading", async () => {
    getMyAccessProfile.mockResolvedValueOnce(ahmad);
    await loadMyAccessProfile();

    const request = deferred<AccessProfile>();
    getMyAccessProfile.mockReturnValueOnce(request.promise);

    const reload = loadMyAccessProfile(true);

    expect(getAccessProfileState()).toMatchObject({
      status: "loading",
      profile: null,
    });

    request.resolve(sara);
    await reload;
  });

  it("error, then retry succeeds", async () => {
    const failure = new Error("offline");
    getMyAccessProfile.mockRejectedValueOnce(failure);

    await expect(loadMyAccessProfile()).rejects.toBe(failure);
    expect(getAccessProfileState()).toMatchObject({
      status: "error",
      error: failure,
    });

    getMyAccessProfile.mockResolvedValueOnce(ahmad);
    await loadMyAccessProfile(true);

    expect(getAccessProfileState()).toMatchObject({
      status: "ready",
      profile: ahmad,
      error: null,
    });
  });
});
