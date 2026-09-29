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

  it("ignores hamza forms and accents", () => {
    expect(filterComboboxOptions(OPTIONS, "الاردن").map((o) => o.value)).toEqual(["JO"]);
    expect(filterComboboxOptions(OPTIONS, "francé").map((o) => o.value)).toEqual(["FR"]);
  });
});
