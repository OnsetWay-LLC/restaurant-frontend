import { describe, expect, it } from "vitest";

import { orderedWeekdays, toggleWeekday } from "./WeekdayPicker";

describe("WeekdayPicker", () => {
  it("starts the week on the given day", () => {
    expect(orderedWeekdays(6)).toEqual([6, 0, 1, 2, 3, 4, 5]);
    expect(orderedWeekdays(0)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("toggles a day and keeps the list sorted", () => {
    expect(toggleWeekday([5, 1], 3)).toEqual([1, 3, 5]);
    expect(toggleWeekday([1, 3, 5], 3)).toEqual([1, 5]);
  });
});
