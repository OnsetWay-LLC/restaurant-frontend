import {
  describe,
  expect,
  it,
} from "vitest";

import {
  buildDimensionReport,
  toCsv,
  type ReportEntity,
  type ReportValue,
} from "./dimension-report.logic";

const values: ReportValue[] = [
  { id: "amman", parentId: null, name: "Amman" },
  { id: "west", parentId: "amman", name: "West Amman" },
  { id: "east", parentId: "amman", name: "East Amman" },
  { id: "south", parentId: null, name: "South" },
];

const branch = (id: string, valueIds: string[], net: number): ReportEntity => ({
  kind: "branch",
  id,
  name: id,
  branchId: id,
  valueIds,
  figures: { revenue: net + 100, expense: 100, net },
});

describe("dimension report", () => {
  it("rolls children up into the parent and keeps tree order", () => {
    const report = buildDimensionReport(values, [branch("halween", ["west"], 500), branch("city", ["east"], 300)]);

    expect(report.rows.map((row) => [row.name, row.depth])).toEqual([["Amman", 0], ["West Amman", 1], ["East Amman", 1], ["South", 0]]);
    expect(report.rows[0].figures.net).toBe(800);
    expect(report.rows[1].figures.net).toBe(500);
    expect(report.total.net).toBe(800);
    expect(report.unusedValues).toEqual(["South"]);
  });

  it("lists untagged branches with their figures", () => {
    const report = buildDimensionReport(values, [branch("halween", ["west"], 500), branch("airport", [], 200)]);

    expect(report.untaggedBranches).toEqual(["airport"]);
    expect(report.untaggedFigures.net).toBe(200);
  });

  it("a parent + its child on one branch counts once; two separate values are flagged", () => {
    const twice = buildDimensionReport(values, [branch("halween", ["amman", "west"], 500)]);

    expect(twice.rows[0].figures.net).toBe(500);
    expect(twice.multiTagged).toEqual([]);

    const split = buildDimensionReport(values, [branch("halween", ["west", "south"], 500)]);

    expect(split.multiTagged).toEqual(["halween"]);
    expect(split.total.net).toBe(500);
  });

  it("skips a cost center whose branch is already counted", () => {
    const center: ReportEntity = { kind: "cost_center", id: "k", name: "Kitchen", branchId: "halween", valueIds: ["west"], figures: { revenue: 0, expense: 50, net: -50 } };
    const report = buildDimensionReport(values, [branch("halween", ["west"], 500), center]);

    expect(report.rows[1].centers).toEqual(["Kitchen"]);
    expect(report.rows[1].figures.net).toBe(500);
  });

  it("csv has a BOM and quotes cells with commas", () => {
    expect(toCsv(["a", "b"], [["x,y", 1]])).toBe('﻿a,b\r\n"x,y",1\r\n');
  });
});
