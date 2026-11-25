import { describe, expect, it } from "vitest";

import { isNamedTable, tableLabel } from "./table-label";

const t = (key: string, options?: Record<string, unknown>) => `${key}:${String(options?.code)}`;

describe("tableLabel", () => {
  it("a bare number or code gets the word for table", () => {
    expect(tableLabel("8", t)).toBe("table:8");
    expect(tableLabel(" E2E-T1 ", t)).toBe("table:E2E-T1");
    expect(tableLabel("8", t, "panel.table")).toBe("panel.table:8");
  });

  it("a name that already says table shows as it is, in any language", () => {
    for (const name of ["طاولة 8", "Table 8", "Tisch8", "Mesa 3", "Tavolo 2", "masa 5", "8号桌", "الطاولة1"]) {
      expect(tableLabel(name, t)).toBe(name);
      expect(isNamedTable(name)).toBe(true);
    }
  });

  it("a name in words shows as it is", () => {
    expect(tableLabel(" Terrace 2 ", t)).toBe("Terrace 2");
    expect(isNamedTable("A1")).toBe(false);
  });
});
