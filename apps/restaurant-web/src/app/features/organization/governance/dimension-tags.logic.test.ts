import {
  describe,
  expect,
  it,
} from "vitest";

import {
  replaceDimensionPick,
  sameIdSet,
  tagValueIds,
} from "./governance.logic";

describe("dimension tags (N6 §4)", () => {
  it("reads the picked values from any reply shape", () => {
    expect(tagValueIds({ entity_type: "branch", value_ids: ["a", "b", "a"] })).toEqual(["a", "b"]);
    expect(tagValueIds({ items: [{ value_id: "x" }, { dimension_value_id: "y" }] })).toEqual(["x", "y"]);
    expect(tagValueIds([{ id: "v1" }, "v2"])).toEqual(["v1", "v2"]);
    expect(tagValueIds({ tags: [{ value_id: "t" }] })).toEqual(["t"]);
    expect(tagValueIds(null)).toEqual([]);
  });

  it("compares sets and swaps one dimension's part", () => {
    expect(sameIdSet(["a", "b"], ["b", "a"])).toBe(true);
    expect(sameIdSet(["a"], ["a", "b"])).toBe(false);
    expect(replaceDimensionPick(["a", "x"], ["a", "b"], ["b"])).toEqual(["x", "b"]);
    expect(replaceDimensionPick(["x"], ["a"], ["a", "zz"])).toEqual(["x", "a"]);
  });
});
