import { beforeEach, describe, expect, it } from "vitest";

import {
  DEFAULT_TOAST_DURATION,
  MAX_TOASTS,
  clearToasts,
  getToasts,
  subscribeToasts,
  toast,
} from "./toast-store";

describe("toast store", () => {
  beforeEach(() => {
    clearToasts();
  });

  it("adds newest first with the default duration", () => {
    toast.success("Saved");
    toast.error("Failed", { description: "Try again" });

    expect(getToasts().map((item) => [item.tone, item.title])).toEqual([
      ["error", "Failed"],
      ["success", "Saved"],
    ]);
    expect(getToasts()[1].duration).toBe(DEFAULT_TOAST_DURATION);
  });

  it(`keeps at most ${MAX_TOASTS}`, () => {
    for (let index = 0; index < 5; index += 1) {
      toast.info(`#${index}`);
    }

    expect(getToasts().map((item) => item.title)).toEqual(["#4", "#3", "#2"]);
  });

  it("dismisses one and notifies subscribers", () => {
    let calls = 0;
    const unsubscribe = subscribeToasts(() => {
      calls += 1;
    });

    const id = toast.success("One");
    toast.dismiss(id);

    expect(getToasts()).toEqual([]);
    expect(calls).toBe(2);

    unsubscribe();
  });
});
