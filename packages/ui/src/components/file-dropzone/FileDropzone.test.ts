import { describe, expect, it } from "vitest";

import { formatFileSize } from "./FileDropzone";

describe("formatFileSize", () => {
  it("picks the unit and rounds to one decimal", () => {
    expect(formatFileSize(14, "en")).toBe("14 byte");
    expect(formatFileSize(2_400, "en")).toBe("2.3 kB");
    expect(formatFileSize(3_250_000, "en")).toBe("3.1 MB");
    expect(formatFileSize(-5, "en")).toBe("0 byte");
  });
});
