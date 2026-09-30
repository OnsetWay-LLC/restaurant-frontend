import { describe, expect, it } from "vitest";

import { flattenTree } from "./TreeList";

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
});
