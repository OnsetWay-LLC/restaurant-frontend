import { describe, expect, it } from "vitest";

import { filterComboboxOptions } from "./Combobox";

const OPTIONS = [
  { value: "JO", label: "الأردن", keywords: ["JO", "Jordan"] },
  { value: "SA", label: "السعودية", keywords: ["SA", "Saudi Arabia"] },
  { value: "FR", label: "France", keywords: ["FR"] },
];

describe("filterComboboxOptions", () => {
  it("empty query keeps everything", () => {
    expect(filterComboboxOptions(OPTIONS, "  ")).toHaveLength(3);
  });

  it("matches the label and hidden keywords, any case", () => {
    expect(filterComboboxOptions(OPTIONS, "jordan").map((o) => o.value)).toEqual(["JO"]);
    expect(filterComboboxOptions(OPTIONS, "fr").map((o) => o.value)).toEqual(["FR"]);
  });

  it("matches the second line (description)", () => {
    const units = [
      { value: "kg", label: "Kilogram", description: "kg · Weight" },
      { value: "l", label: "Liter", description: "L · Volume" },
    ];

    expect(filterComboboxOptions(units, "volume").map((o) => o.value)).toEqual(["l"]);
  });

  it("ignores hamza forms and accents", () => {
    expect(filterComboboxOptions(OPTIONS, "الاردن").map((o) => o.value)).toEqual(["JO"]);
    expect(filterComboboxOptions(OPTIONS, "francé").map((o) => o.value)).toEqual(["FR"]);
  });
});
