import { describe, expect, it } from "vitest";

import { flattenTree, visibleRows } from "./TreeList";

const node = (id: string, parentId: string | null) => ({ id, parentId, content: id });

describe("flattenTree", () => {
  it("lists children under their parent, depth first", () => {
    const rows = flattenTree([
      node("carton", "box"),
      node("piece", null),
      node("box", "piece"),
      node("kg", null),
    ]);

    expect(rows.map((row) => [row.node.id, row.depth])).toEqual([
      ["piece", 0],
      ["box", 1],
      ["carton", 2],
      ["kg", 0],
    ]);
  });

  it("shows a node with a missing parent as a root", () => {
    expect(flattenTree([node("a", "gone")]).map((row) => row.depth)).toEqual([0]);
  });

  it("marks the last sibling", () => {
    const rows = flattenTree([node("root", null), node("a", "root"), node("b", "root")]);

    expect(rows.map((row) => row.isLast)).toEqual([true, false, true]);
  });

  it("knows which rows have children and their ancestors", () => {
    const rows = flattenTree([node("1", null), node("11", "1"), node("1101", "11")]);

    expect(rows.map((row) => [row.node.id, row.hasChildren, row.ancestors])).toEqual([
      ["1", true, []],
      ["11", true, ["1"]],
      ["1101", false, ["11", "1"]],
    ]);
  });
});

describe("visibleRows", () => {
  it("hides everything under a folded row", () => {
    const rows = flattenTree([
      node("1", null),
      node("11", "1"),
      node("1101", "11"),
      node("2", null),
    ]);

    expect(visibleRows(rows, new Set(["11"])).map((row) => row.node.id)).toEqual(["1", "11", "2"]);
    expect(visibleRows(rows, new Set(["1"])).map((row) => row.node.id)).toEqual(["1", "2"]);
    expect(visibleRows(rows, new Set()).map((row) => row.node.id)).toHaveLength(4);
  });
});