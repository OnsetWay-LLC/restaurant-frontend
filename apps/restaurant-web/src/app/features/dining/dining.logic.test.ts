import {
  describe,
  expect,
  it,
} from "vitest";

import {
  floorOf,
  guestUrl,
  sheetRows,
  kioskUrl,
  publicMenuUrl,
  tableProblems,
  tableQrUrl,
} from "./dining-common";

describe("tables (POS §3)", () => {
  it("a table has a short name, 1–100 seats and a section", () => {
    expect(tableProblems({ code: "T1", seats: "4", sectionId: "s" })).toEqual({});
    expect(tableProblems({ code: "", seats: "0", sectionId: "" })).toEqual({ code: "errors.code", seats: "errors.seats", section: "errors.section" });
    expect(tableProblems({ code: "x".repeat(21), seats: "101", sectionId: "s" })).toMatchObject({ code: "errors.code", seats: "errors.seats" });
    expect(tableProblems({ code: "طاولة 5", seats: "2", sectionId: "s" })).toEqual({});
  });
});

describe("guest links (QR v1.0 §0, proposed public menu and kiosk)", () => {
  it("guests land in the customer app", () => {
    expect(guestUrl("/qr/t/abc", "https://shop.test")).toBe("https://shop.test/apps/customer/qr/t/abc");
    expect(publicMenuUrl("AB01")).toBe(`/apps/customer/m/AB01`);
    expect(kioskUrl("AB 01")).toBe(`/apps/customer/kiosk/AB%2001`);
  });

  it("the server's full link wins; else the path is put on this site", () => {
    expect(tableQrUrl({ qr_url: "https://menu.example/qr/t/x", qr_path: "/qr/t/x" })).toBe("https://menu.example/qr/t/x");
    expect(tableQrUrl({ qr_url: null, qr_path: "/qr/t/x" })).toBe(`/apps/customer/qr/t/x`);
    expect(tableQrUrl({ qr_url: null, qr_path: null })).toBeNull();
  });
});

describe("server replies of any shape (QR v1.0 §2, POS §3)", () => {
  const row = { table_id: "t1", code: "T1", section_name: "Hall", token: "abc", qr_path: "/qr/t/abc", qr_url: null };

  it("the print sheet reads as one list, whatever wraps it", () => {
    expect(sheetRows([row])).toHaveLength(1);
    expect(sheetRows({ items: [row] })[0]?.code).toBe("T1");
    expect(sheetRows({ branch_id: "b", tables: [{ id: "t2", table_code: "T2", qr_token: "x" }] })[0]).toMatchObject({ table_id: "t2", code: "T2", token: "x" });
    expect(sheetRows({ sections: [{ name: "Terrace", tables: [{ table_id: "t3", code: "P1" }] }] })[0]).toMatchObject({ code: "P1", section_name: "Terrace", token: null });
    expect(sheetRows(null)).toEqual([]);
    expect(sheetRows({ message: "ok" })).toEqual([]);
  });

  it("the floor always has lists", () => {
    expect(floorOf(null, "b")).toEqual({ branch_id: "b", sections: [] });
    expect(floorOf({ sections: [{ id: "s", name: "Hall" }] }, "b").sections[0]?.tables).toEqual([]);
  });
});
