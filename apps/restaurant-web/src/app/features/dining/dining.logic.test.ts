import {
  describe,
  expect,
  it,
} from "vitest";

import {
  bookingUrl,
  onlineOrderUrl,
  publicQrUrl,
  floorOf,
  guestUrl,
  kioskProblems,
  publicOrigin,
  qrKioskBody,
  qrTableBody,
  saveDroppingUnknown,
  TABLE_QR_FIELDS,
  KIOSK_TEXT_FIELDS,
  kioskTexts,
  publicMenuSourceUrl,
  rejectsUnknownFields,
  sheetRows,
  publicMenuUrl,
  tableProblems,
  tableQrUrl,
  visitsOf,
} from "./dining-common";

import {
  canCancelKioskOrder,
  canResolveRefund,
  canRetryRefund,
  kioskPairUrl,
  listOf,
  needsAttention,
} from "./kiosk-common";

import {
  reportOf,
  serviceCode,
  serviceItemProblems,
  serviceSettingsProblems,
  splitSeconds,
} from "./service-common";

describe("tables (POS §3)", () => {
  it("a table has a short name, 1–100 seats and a section", () => {
    expect(tableProblems({ code: "T1", seats: "4", sectionId: "s" })).toEqual({});
    expect(tableProblems({ code: "", seats: "0", sectionId: "" })).toEqual({ code: "errors.code", seats: "errors.seats", section: "errors.section" });
    expect(tableProblems({ code: "x".repeat(21), seats: "101", sectionId: "s" })).toMatchObject({ code: "errors.code", seats: "errors.seats" });
    expect(tableProblems({ code: "طاولة 5", seats: "2", sectionId: "s" })).toEqual({});
  });
});

describe("guest links (QR v1.0 §0, Q1 §3–§4, C1 §9)", () => {
  it("guests land in the customer app", () => {
    expect(guestUrl("/qr/t/abc", "https://shop.test")).toBe("https://shop.test/apps/customer/qr/t/abc");
    // phones can't open "localhost": the configured LAN address wins
    expect(publicOrigin("http://192.168.1.126:8080/")).toBe("http://192.168.1.126:8080");
    expect(publicOrigin("")).toBe(globalThis.location?.origin ?? "");
    expect(publicMenuUrl("AB01")).toBe(`${publicOrigin()}/apps/customer/m/AB01`);
    expect(publicMenuSourceUrl("AB01", "door")).toBe(`${publicOrigin()}/apps/customer/m/AB01?src=door`);
    expect(bookingUrl("AB 01")).toBe(`${publicOrigin()}/apps/customer/r/AB%2001`);
    expect(onlineOrderUrl("AB 01")).toBe(`${publicOrigin()}/apps/customer/order/AB%2001`);
    expect(publicQrUrl("order", "AB01", "flyer")).toBe(`${publicOrigin()}/apps/customer/order/AB01?src=flyer`);
    expect(publicQrUrl("menu", "AB01", "door")).toBe(`${publicOrigin()}/apps/customer/m/AB01?src=door`);
    expect(kioskPairUrl("tok/1", "https://shop.test")).toBe("https://shop.test/apps/customer/kiosk#device=tok%2F1");
  });

  it("the server's full link wins; else the path is put on this site", () => {
    expect(tableQrUrl({ qr_url: "http://localhost:3000/qr/t/x", qr_path: "/qr/t/x" })).toBe(`${publicOrigin()}/apps/customer/qr/t/x`);
    expect(tableQrUrl({ qr_url: "http://localhost:3000/qr/t/y", qr_path: null })).toBe(`${publicOrigin()}/apps/customer/qr/t/y`);
    expect(tableQrUrl({ qr_url: null, qr_path: "/qr/t/x" })).toBe(`${publicOrigin()}/apps/customer/qr/t/x`);
    expect(tableQrUrl({ qr_url: null, qr_path: null })).toBeNull();
  });
});

describe("server replies of any shape (QR v1.0 §2, POS §3)", () => {
  const row = { table_id: "t1", code: "T1", section_name: "Hall", token: "abc", qr_path: "/qr/t/abc", qr_url: null };

  it("the print sheet is a plain list (Q1 §2, BREAKING), older wrappers still read", () => {
    expect(sheetRows([{ ...row, seats: 4, bound: true }])[0]).toMatchObject({ code: "T1", seats: 4, bound: true });
    expect(sheetRows([{ table_id: "t9", code: "T9", token: null, qr_path: null, qr_url: null, bound: false }])[0]).toMatchObject({ token: null, bound: false });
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

describe("kiosk (Q1 §4.4–§4.5, X1 §14–§16)", () => {
  it("settings need a payment, 30–600 s idle and a connector code", () => {
    expect(kioskProblems({ payments: ["card"], idle: "60", provider: "disabled", connector: "" })).toEqual({});
    expect(kioskProblems({ payments: [], idle: "20", provider: "connector", connector: " " })).toEqual({ payments: "kiosk.errors.payments", idle: "kiosk.errors.idle", connector: "kiosk.errors.connector" });
    expect(kioskProblems({ payments: ["counter"], idle: "601", provider: "mock", connector: "" })).toEqual({ idle: "kiosk.errors.idle" });
  });

  it("flags what the manager must act on", () => {
    expect(needsAttention({ status: "confirmed", pos_error: "kitchen down", refund_status: null })).toBe("pos_error");
    expect(needsAttention({ status: "cancelled", pos_error: null, refund_status: "manual_required" })).toBe("refund");
    expect(needsAttention({ status: "cancelled", pos_error: null, refund_status: "refunded" })).toBeNull();
    expect(needsAttention({ status: "awaiting_payment", pos_error: null, refund_status: null })).toBeNull();
  });

  it("offers only the actions the server allows", () => {
    expect(canCancelKioskOrder({ status: "payment_declined" })).toBe(true);
    expect(canCancelKioskOrder({ status: "confirmed" })).toBe(false);
    expect(canRetryRefund({ refund_status: "failed" })).toBe(true);
    expect(canRetryRefund({ refund_status: "resolved" })).toBe(false);
    expect(canResolveRefund({ refund_status: null })).toBe(false);
    expect(canResolveRefund({ refund_status: "pending" })).toBe(true);
  });

  it("lists read plain or wrapped", () => {
    expect(listOf([{ id: 1 }])).toHaveLength(1);
    expect(listOf({ items: [{ id: 1 }, { id: 2 }] })).toHaveLength(2);
    expect(listOf("nope")).toEqual([]);
  });

  it("menu visits sort by most scans", () => {
    expect(visitsOf({ by_source: [{ src: "door", visits: 2 }, { src: "table", visits: 9 }] }).by_source[0]?.src).toBe("table");
    expect(visitsOf(null).by_source).toEqual([]);
  });
});

describe("table service panel (C1 §8)", () => {
  it("makes the hidden code from the English name", () => {
    expect(serviceCode({ en: "Arabic Coffee Pot" })).toBe("arabic_coffee_pot");
    expect(serviceCode({ en: "" }, 36 ** 3)).toBe("item_1000");
  });

  it("checks names and quantities", () => {
    expect(serviceItemProblems({ ar: "مناديل", en: "Napkins", defaultQty: "1", maxQty: "5" })).toEqual({});
    expect(serviceItemProblems({ ar: "", en: "", defaultQty: "0", maxQty: "100" })).toEqual({ ar: "service.errors.name", en: "service.errors.name", defaultQty: "service.errors.qty", maxQty: "service.errors.qty" });
    expect(serviceItemProblems({ ar: "a", en: "b", defaultQty: "6", maxQty: "5" })).toEqual({ defaultQty: "service.errors.defaultAboveMax" });
  });

  it("keeps ring settings in range", () => {
    expect(serviceSettingsProblems({ ring: "15", escalate: "60", maxRings: "40" })).toEqual({});
    expect(serviceSettingsProblems({ ring: "4", escalate: "3601", maxRings: "0" })).toEqual({ ring: "service.errors.ring", escalate: "service.errors.escalate", maxRings: "service.errors.maxRings" });
  });

  it("reads the report safely", () => {
    expect(splitSeconds(125)).toEqual({ minutes: 2, seconds: 5 });
    expect(splitSeconds(null)).toBeNull();
    expect(reportOf({}).overall.total).toBe(0);
  });
});

describe("kiosk welcome texts", () => {
  it("keeps only filled menu languages, trimmed and cut", () => {
    expect(kioskTexts({ ar: "  أهلاً  ", en: " ", fr: "Bonjour" }, ["ar", "en"], 80)).toEqual({ ar: "أهلاً" });
    expect(kioskTexts({ en: "x".repeat(100) }, ["en"], 80).en).toHaveLength(80);
    expect(kioskTexts(null, ["ar"], 80)).toEqual({});
  });

  it("knows when the server refuses the new fields", () => {
    const refused = { kind: "http", status: 400, code: null, data: { message: ["property kiosk_welcome_text should not exist"], statusCode: 400 } };
    const other = { kind: "http", status: 400, code: null, data: { message: ["kiosk_idle_seconds must not be less than 30"] } };
    const server = { kind: "http", status: 500, code: null, data: { message: "property kiosk_start_label should not exist" } };

    expect(rejectsUnknownFields(refused, ["kiosk_welcome_text", "kiosk_start_label"])).toBe(true);
    expect(rejectsUnknownFields(other, ["kiosk_welcome_text", "kiosk_start_label"])).toBe(false);
    expect(rejectsUnknownFields(server, ["kiosk_welcome_text", "kiosk_start_label"])).toBe(false);
  });
});

describe("saving one settings card keeps the other (PUT)", () => {
  const data = { branch_id: "b", qr_enabled: true, hall_screen_only: false, order_mode: "waiter", escalation_minutes: 3, allow_phone_entry: true, direct_user_id: null, kiosk_payments: ["counter"], kiosk_idle_seconds: 60 } as const;

  it("the kiosk save still sends table ordering as it is", () => {
    expect(qrTableBody(data as never)).toMatchObject({ qr_enabled: true, order_mode: "waiter", escalation_minutes: 3 });
  });

  it("the table save still sends the kiosk payments", () => {
    expect(qrKioskBody(data as never)).toMatchObject({ kiosk_payments: ["counter"], kiosk_idle_seconds: 60 });
  });

  it("the table QR mode goes with the table body, today's behaviour when missing", () => {
    expect(qrTableBody(data as never)).toMatchObject({ table_qr_mode: "order", order_start: "after_waiter_opens" });
    expect(qrTableBody({ ...data, table_qr_mode: "menu_and_call", order_start: "anytime" } as never)).toMatchObject({ table_qr_mode: "menu_and_call", order_start: "anytime" });
  });
});

describe("saving without fields the server doesn't know yet", () => {
  const refuse = (field: string) => ({ kind: "http", status: 400, code: null, data: { message: [`property ${field} should not exist`] } });

  it("drops a refused group and saves again", async () => {
    const bodies: Record<string, unknown>[] = [];
    const save = (body: Record<string, unknown>) => {
      bodies.push(body);

      return "table_qr_mode" in body ? Promise.reject(refuse("table_qr_mode")) : "kiosk_welcome_text" in body ? Promise.reject(refuse("kiosk_welcome_text")) : Promise.resolve();
    };
    const dropped = await saveDroppingUnknown(save, { qr_enabled: true, table_qr_mode: "order", order_start: "anytime", kiosk_welcome_text: { ar: "x" } } as never, [KIOSK_TEXT_FIELDS, TABLE_QR_FIELDS]);

    expect(dropped).toEqual(["table_qr_mode", "order_start", "kiosk_welcome_text"]);
    expect(bodies.at(-1)).toEqual({ qr_enabled: true });
  });

  it("other errors are thrown", async () => {
    const failure = { kind: "http", status: 403, code: "PERMISSION_DENIED", data: {} };

    await expect(saveDroppingUnknown(() => Promise.reject(failure), { qr_enabled: true, table_qr_mode: "order" } as never, [TABLE_QR_FIELDS])).rejects.toBe(failure);
    await expect(saveDroppingUnknown(() => Promise.resolve(), { qr_enabled: true } as never, [TABLE_QR_FIELDS])).resolves.toEqual([]);
  });
});

