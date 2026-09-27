import { describe, expect, it } from "vitest";

import { parseListParams, updateListParams } from "./use-list-url-state";

describe("parseListParams", () => {
  it("reads search, page and known filters only", () => {
    expect(
      parseListParams(
        new URLSearchParams("search=ahmad&status=active&page=3&junk=x"),
        ["status"],
      ),
    ).toEqual({ search: "ahmad", page: 3, filters: { status: "active" } });
  });

  it("bad page values fall back to 1", () => {
    for (const page of ["0", "-2", "abc", "1.5"]) {
      expect(parseListParams(new URLSearchParams(`page=${page}`), []).page).toBe(1);
    }
  });
});

describe("updateListParams", () => {
  it("changing the search resets the page", () => {
    const next = updateListParams(new URLSearchParams("search=a&page=4"), {
      search: "ahmad",
    });

    expect(next.toString()).toBe("search=ahmad");
  });

  it("changing the page keeps the search; page 1 is not written", () => {
    expect(
      updateListParams(new URLSearchParams("search=a"), { page: 2 }).toString(),
    ).toBe("search=a&page=2");

    expect(
      updateListParams(new URLSearchParams("search=a&page=2"), { page: 1 }).toString(),
    ).toBe("search=a");
  });

  it("empty values are removed", () => {
    expect(
      updateListParams(new URLSearchParams("status=active&search=a"), {
        status: null,
        search: "",
      }).toString(),
    ).toBe("");
  });
});
