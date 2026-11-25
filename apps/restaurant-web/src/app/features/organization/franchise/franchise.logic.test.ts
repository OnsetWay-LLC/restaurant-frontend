import {
  describe,
  expect,
  it,
} from "vitest";

import {
  defaultRunMonth,
  nextMonthStart,
  percentText,
  rateDateProblem,
  rateOn,
  ratePercentProblem,
  runActions,
  runMonthProblem,
} from "./franchise.logic";

describe("franchise fees", () => {
  it("charges last month by default, across the year end", () => {
    expect(defaultRunMonth("2026-11-12")).toBe("2026-10");
    expect(defaultRunMonth("2027-01-05")).toBe("2026-12");
    expect(nextMonthStart("2026-12-20")).toBe("2027-01-01");
  });

  it("refuses a future or malformed month", () => {
    expect(runMonthProblem("2026-12", "2026-11-12")).toBe("franchise.errors.futureMonth");
    expect(runMonthProblem("2026-11", "2026-11-12")).toBeNull();
    expect(runMonthProblem("2026-13", "2026-11-12")).toBe("franchise.errors.month");
  });

  it("checks the rate: 0–100, up to 4 decimals", () => {
    expect(ratePercentProblem("7.5")).toBeNull();
    expect(ratePercentProblem("0")).toBeNull();
    expect(ratePercentProblem("100")).toBeNull();
    expect(ratePercentProblem("")).toBe("franchise.errors.rateRequired");
    expect(ratePercentProblem("7.12345")).toBe("franchise.errors.rateFormat");
    expect(ratePercentProblem("101")).toBe("franchise.errors.rateRange");
    expect(ratePercentProblem("-1")).toBe("franchise.errors.rateFormat");
  });

  it("no backdating before this month, no second rate on the same day", () => {
    const rates = [{ rate_percent: "5", effective_from: "2026-12-01" }];

    expect(rateDateProblem("2026-10-31", "2026-11-12")).toBe("franchise.errors.backdated");
    expect(rateDateProblem("2026-11-01", "2026-11-12")).toBeNull();
    expect(rateDateProblem("2026-12-01", "2026-11-12", rates)).toBe("franchise.errors.dateExists");
  });

  it("finds the rate in force on a day", () => {
    const rates = [
      { rate_percent: "5", effective_from: "2026-11-01" },
      { rate_percent: "7.5", effective_from: "2026-12-01" },
    ];

    expect(rateOn(rates, "2026-11-30")?.rate_percent).toBe("5");
    expect(rateOn(rates, "2026-12-31")?.rate_percent).toBe("7.5");
    expect(rateOn(rates, "2026-10-31")).toBeNull();
  });

  it("actions follow the status", () => {
    expect(runActions("draft")).toEqual(["post", "delete"]);
    expect(runActions("posted")).toEqual(["reverse"]);
    expect(runActions("reversed")).toEqual([]);
    expect(percentText("7.5000")).toBe("7.5%");
  });
});
