import {
  describe,
  expect,
  it,
} from "vitest";

import {
  canCloseNode,
  canReopenNode,
  closureStatusKey,
  flattenTree,
  namesOf,
  reopenProblem,
  treeOf,
  type ClosureNode,
} from "./periods/branch-close.logic";

const node = (over: Partial<ClosureNode>): ClosureNode => ({ id: "c", period_id: "p", branch_id: "b", status: "open", ...over });

describe("branch close (Z2 §4)", () => {
  it("nests a flat list by parent_branch_id", () => {
    const tree = treeOf([node({ id: "1", branch_id: "ho", is_head_office: true }), node({ id: "2", branch_id: "a", parent_branch_id: "ho" }), node({ id: "3", branch_id: "a1", parent_branch_id: "a" })]);

    expect(tree).toHaveLength(1);
    expect(flattenTree(tree).map((row) => [row.node.id, row.depth])).toEqual([["1", 0], ["2", 1], ["3", 2]]);
  });

  it("keeps an already nested tree and reads {items}", () => {
    const nested = [node({ id: "1", children: [node({ id: "2" })] })];

    expect(treeOf({ items: nested })).toBe(nested);
    expect(treeOf(null)).toEqual([]);
  });

  it("uses can_close, else open children", () => {
    expect(canCloseNode(node({ can_close: false }))).toBe(false);
    expect(canCloseNode(node({ open_children: 2 }))).toBe(false);
    expect(canCloseNode(node({ open_children: 0 }))).toBe(true);
    expect(canCloseNode(node({ status: "closed", can_close: true }))).toBe(false);
    expect(canReopenNode(node({ status: "closed" }))).toBe(true);
    expect(canReopenNode(node({ status: "reopened" }))).toBe(false);
  });

  it("checks the reopen reason and date window", () => {
    expect(reopenProblem({ reason: "x", expected: "2026-11-12" }, "2026-11-10", 14)).toBe("branchClose.errors.reason");
    expect(reopenProblem({ reason: "late bill", expected: "2026-11-09" }, "2026-11-10", 14)).toBe("branchClose.errors.date");
    expect(reopenProblem({ reason: "late bill", expected: "2026-11-25" }, "2026-11-10", 14)).toBe("branchClose.errors.date");
    expect(reopenProblem({ reason: "late bill", expected: "2026-11-24" }, "2026-11-10", 14)).toBeNull();
  });

  it("shows names only and maps unknown statuses", () => {
    expect(namesOf([{ branch_id: "x", branch_name: "Mall" }, { branch_id: "y" }])).toEqual(["Mall"]);
    expect(closureStatusKey("archived")).toBe("open");
  });
});
