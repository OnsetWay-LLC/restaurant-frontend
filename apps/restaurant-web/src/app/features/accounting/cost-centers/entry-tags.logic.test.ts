import {
  describe,
  expect,
  it,
} from "vitest";

import {
  entryTagLines,
} from "./cost-centers.logic";

describe("whole-entry cost center tagging", () => {
  it("names each line by account and note", () => {
    expect(entryTagLines([
      { lineNo: 1, accountName: "Cash", description: "Opening" },
      { lineNo: 2, accountName: "Sales", description: null },
      { lineNo: 3, accountName: "", description: " " },
    ])).toEqual([
      { line_no: 1, label: "Cash — Opening" },
      { line_no: 2, label: "Sales" },
      { line_no: 3, label: "—" },
    ]);
  });
});
