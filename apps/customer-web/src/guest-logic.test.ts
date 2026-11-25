import {
  describe,
  expect,
  it,
} from "vitest";

import {
  bookingDays,
  brandingDto,
  draftLines,
  formatMoney,
  kioskPayments,
  kioskPollDelay,
  kioskSettled,
  menuSource,
  readCatalog,
  readPublicMenu,
  readSlots,
  serviceLines,
  tableLabel,
  tableQrAccess,
  tokenFromHash,
} from "./guest-logic";

describe("public menu (Q1 §3)", () => {
  it("reads the top-level shape with menu, branding and names", () => {
    const menu = readPublicMenu({ branch_code: "AB01", branch_name: "Abdoun", restaurant_name: "X", branding: { template: "classic", colors: {} }, menu: { categories: [{ id: "c" }], combos: [], menu_languages: ["ar", "en"] } });

    expect(menu.branch_code).toBe("AB01");
    expect(menu.restaurant_name).toBe("X");
    expect(menu.branding).not.toBeNull();
    expect(menu.menu.categories).toHaveLength(1);
    expect(menu.menu.menu_languages).toEqual(["ar", "en"]);
  });

  it("falls back to the branch box, and never breaks on odd replies", () => {
    expect(readPublicMenu({ branch: { code: "B2", name: "Two" }, menu: {} })).toMatchObject({ branch_code: "B2", branch_name: "Two" });
    expect(readPublicMenu(null).menu).toMatchObject({ categories: [], combos: [], menu_languages: ["ar"] });
    expect(brandingDto(null)).toBeNull();
    expect(brandingDto({ published: { template: "x" } })).toEqual({ template: "x" });
  });

  it("keeps only known QR places", () => {
    expect(menuSource("door")).toBe("door");
    expect(menuSource("tiktok")).toBeNull();
    expect(menuSource(null)).toBeNull();
  });
});

describe("kiosk (Q1 §4)", () => {
  it("takes the device token from the pairing link's fragment only", () => {
    expect(tokenFromHash("#device=abcDEF123456")).toBe("abcDEF123456");
    expect(tokenFromHash("#device=short")).toBeNull();
    expect(tokenFromHash("")).toBeNull();
  });

  it("drops the card while the reader is off", () => {
    expect(kioskPayments(["card", "counter"], true)).toEqual(["card", "counter"]);
    expect(kioskPayments(["card", "counter"], false)).toEqual(["counter"]);
    expect(kioskPayments(["card"], false)).toEqual([]);
    expect(kioskPayments(undefined, true)).toEqual(["card"]);
  });

  it("asks every second for two minutes, then every three", () => {
    expect(kioskPollDelay(0)).toBe(1000);
    expect(kioskPollDelay(121_000)).toBe(3000);
    expect(kioskSettled("confirmed")).toBe(true);
    expect(kioskSettled("payment_declined")).toBe(false);
  });

  it("shows the server's total as money", () => {
    expect(formatMoney("9.5000", "JOD", "en")).toContain("9.500");
  });

  it("sends items only, with their picked options", () => {
    const cart = {
      lines: [
        { key: "a", kind: "item", itemId: "i1", qty: 2, options: [{ groupId: "g1", optionId: "o1" }, { groupId: "builder::x", optionId: "o2" }] },
        { key: "b", kind: "combo", itemId: "c1", qty: 1, options: [] },
      ],
    } as never;

    expect(draftLines(cart)).toEqual([{ item_id: "i1", quantity: 2, modifiers: [{ group_id: "g1", option_id: "o1" }] }]);
  });
});

describe("service panel (C1 §8)", () => {
  const catalog = readCatalog({ allow_note: false, items: [{ id: "n", code: "napkins", names: { ar: "مناديل" }, default_qty: 1, max_qty: 3 }, { id: "w", code: "water", names: { en: "Water" } }, { code: "broken" }] });

  it("reads the catalog with safe limits", () => {
    expect(catalog.allow_note).toBe(false);
    expect(catalog.items.map((item) => item.id)).toEqual(["n", "w"]);
    expect(catalog.items[1]?.max_qty).toBe(99);
  });

  it("sends only what is picked, capped at the most allowed", () => {
    expect(serviceLines({ n: 5, w: 0 }, catalog.items)).toEqual([{ catalog_id: "n", quantity: 3 }]);
    expect(serviceLines({}, catalog.items)).toEqual([]);
  });
});

describe("table booking (C1 §9)", () => {
  it("reads free times; a full time can't be picked", () => {
    expect(readSlots({ slots: [{ time: "19:00", starts_at: "2026-11-10T16:00:00Z", seats_left: 4, available: true }, { time: "19:30", starts_at: "2026-11-10T16:30:00Z", seats_left: 0, available: true }] }).map((slot) => slot.available)).toEqual([true, false]);
    expect(readSlots(null)).toEqual([]);
  });

  it("lists today and the next days", () => {
    expect(bookingDays(new Date(2026, 10, 30), 3)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
  });
});

describe("tableLabel", () => {
  const t = (key: string, options?: Record<string, unknown>) => `${key}:${String(options?.code)}`;

  it("a bare code gets the word for table", () => {
    expect(tableLabel("5", t)).toBe("guest.table:5");
    expect(tableLabel("E2E-T1", t)).toBe("guest.table:E2E-T1");
  });

  it("a table named in words shows as it is", () => {
    expect(tableLabel("طاولة 1", t)).toBe("طاولة 1");
    expect(tableLabel(" Terrace 2 ", t)).toBe("Terrace 2");
  });
});

describe("tableQrAccess (table QR mode)", () => {
  it("menu_and_call: the menu to look at, never ordering", () => {
    expect(tableQrAccess({ table_qr_mode: "menu_and_call", order_start: "anytime", can_order: true })).toEqual({ menuOnly: true, canOrder: false, waitsForWaiter: false });
  });

  it("order + anytime: ordering on an empty table too", () => {
    expect(tableQrAccess({ table_qr_mode: "order", order_start: "anytime", can_order: false })).toEqual({ menuOnly: false, canOrder: true, waitsForWaiter: false });
  });

  it("after the waiter opens (or an older server): can_order decides", () => {
    expect(tableQrAccess({ table_qr_mode: "order", order_start: "after_waiter_opens", can_order: false })).toEqual({ menuOnly: false, canOrder: false, waitsForWaiter: true });
    expect(tableQrAccess({ can_order: true })).toEqual({ menuOnly: false, canOrder: true, waitsForWaiter: false });
    expect(tableQrAccess({})).toEqual({ menuOnly: false, canOrder: true, waitsForWaiter: false });
    expect(tableQrAccess(null).canOrder).toBe(true);
  });
});

describe("the owner's booking limits on the booking link", () => {
  it("reads them from the availability reply or the too-large error; anything else → unknown", async () => {
    const { readBookingRules } = await import("./guest-logic");

    expect(readBookingRules({ slots: [], max_party_size: 12, advance_days: 30 })).toEqual({ maxParty: 12, advanceDays: 30 });
    expect(readBookingRules({ code: "DRC_PARTY_TOO_LARGE", max_party_size: 12 })).toEqual({ maxParty: 12, advanceDays: null });
    expect(readBookingRules({ advance_days: 0 })).toEqual({ maxParty: null, advanceDays: 0 });
    expect(readBookingRules({ max_party_size: 0, advance_days: -1 })).toEqual({ maxParty: null, advanceDays: null });
    expect(readBookingRules(null)).toEqual({ maxParty: null, advanceDays: null });
  });
});
