import { describe, expect, it } from "vitest";

import {
  advanceJobs,
  assignmentsReply,
  cardResult,
  deviceSettingsReply,
  enrichKioskOrderReply,
  enrichSetupReply,
  inspectPrint,
  layoutReply,
  receiptSetup,
  recordPrinterSave,
  retryJob,
  rewritePrinterReply,
  saveAssignments,
  saveDeviceSettings,
  saveLayout,
  setFault,
  splitPrinterBody,
  testFault,
  testReceipt,
} from "./kiosk-print-state.mjs";

import { recordEinvoiceCountries } from "./einvoice-state.mjs";

const T0 = "2026-11-23T08:00:00.000Z";
const T1 = "2026-11-23T08:00:01.000Z";
const T3 = "2026-11-23T08:00:03.000Z";
const T6 = "2026-11-23T08:00:06.000Z";

const LAYOUT = { version: 1, document: "kiosk_receipt", paper: "58mm", auto_cut: true, copies: 1, elements: { logo: false }, order_number_size: "large", language: "guest", texts: {} };

const order = (patch = {}) => ({ id: "k-1", order_no: "42", status: "confirmed", payment: "card", total: "9.000", ...patch });

function kioskPrinter(state, connection = "network") {
  const { body, kiosk, link } = splitPrinterBody({ name: "Kiosk", purpose: "kiosk_receipts", connection_type: connection });

  recordPrinterSave(state, { id: "p-1", ...body }, kiosk, T0, null, link);
  saveLayout(state, "p-1", { layout: LAYOUT }, T0);
}

describe("kiosk_receipts purpose", () => {
  it("forwards customer_receipts and remembers the kiosk mark", () => {
    const state = {};
    const { body, kiosk } = splitPrinterBody({ name: "K", purpose: "kiosk_receipts" });

    expect(body.purpose).toBe("customer_receipts");
    expect(kiosk).toBe(true);
    recordPrinterSave(state, { data: { id: "p-1", purpose: "customer_receipts" } }, kiosk, T0);
    expect(rewritePrinterReply(state, { data: { id: "p-1", purpose: "customer_receipts" } })).toEqual({ data: { id: "p-1", purpose: "kiosk_receipts", layout_configured: false } });
  });

  it("leaves other purposes alone and drops the mark when the purpose changes", () => {
    const state = {};

    recordPrinterSave(state, { id: "p-1" }, true, T0);
    expect(splitPrinterBody({ purpose: "kitchen_tickets" })).toEqual({ body: { purpose: "kitchen_tickets" }, kiosk: false });
    expect(splitPrinterBody({ name: "x" }).kiosk).toBeNull();
    recordPrinterSave(state, { id: "p-1", purpose: "kitchen_tickets" }, false, T1);
    expect(rewritePrinterReply(state, [{ id: "p-1", purpose: "kitchen_tickets" }])).toEqual([{ id: "p-1", purpose: "kitchen_tickets", layout_configured: false }]);
  });

  it("rewrites lists in { items } and { data } envelopes and marks layout_configured", () => {
    const state = {};

    kioskPrinter(state);

    expect(rewritePrinterReply(state, { items: [{ id: "p-1", purpose: "customer_receipts" }, { id: "p-2", purpose: "kitchen_tickets" }] })).toEqual({
      items: [
        { id: "p-1", purpose: "kiosk_receipts", layout_configured: true },
        { id: "p-2", purpose: "kitchen_tickets", layout_configured: false },
      ],
    });
    expect(rewritePrinterReply(state, { data: [{ id: "p-1" }] }).data[0].purpose).toBe("kiosk_receipts");
    expect(rewritePrinterReply(state, "x")).toBeNull();
  });
});

describe("layout and assignments", () => {
  it("stores the layout as given and validates it", () => {
    const state = {};

    expect(layoutReply(state, "p-9")).toEqual({ layout: null });
    expect(saveLayout(state, "p-9", {}, T0).error).toBeTruthy();
    expect(saveLayout(state, "p-9", { layout: "x" }, T0).error).toBeTruthy();
    expect(saveLayout(state, "p-9", { layout: { paper: "80mm" } }, T0).error).toBeTruthy();
    expect(saveLayout(state, "p-9", { layout: LAYOUT }, T0).reply).toEqual({ layout: LAYOUT });
    expect(layoutReply(state, "p-9")).toEqual({ layout: LAYOUT });
    expect(saveLayout(state, "p-9", { layout: null }, T1).reply).toEqual({ layout: null });
  });

  it("defaults to all kiosks and validates the scope", () => {
    const state = {};

    expect(assignmentsReply(state, "p-1")).toEqual({ kiosk_scope: "all", kiosk_device_ids: [], terminal_ids: [] });
    expect(saveAssignments(state, "p-1", { kiosk_scope: "some" }, T0).error).toBeTruthy();
    expect(saveAssignments(state, "p-1", { kiosk_scope: "selected", kiosk_device_ids: [] }, T0).error).toBeTruthy();
    expect(saveAssignments(state, "p-1", { kiosk_scope: "selected", kiosk_device_ids: ["d1", "d1", "d2"], terminal_ids: ["t1"] }, T0).reply).toEqual({ kiosk_scope: "selected", kiosk_device_ids: ["d1", "d2"], terminal_ids: ["t1"] });
    expect(saveAssignments(state, "p-1", { kiosk_scope: "all", kiosk_device_ids: ["d1"] }, T1).reply.kiosk_device_ids).toEqual([]);
  });
});

describe("kiosk setup receipt", () => {
  it("is null without a kiosk printer that has a layout", () => {
    const state = {};

    recordPrinterSave(state, { id: "p-1", connection_type: "network" }, true, T0);
    expect(receiptSetup(state)).toBeNull();
    expect(enrichSetupReply(state, { branch_code: "B1" })).toEqual({ branch_code: "B1", receipt: null });
  });

  it("server mode for a network printer, device mode otherwise; the newest wins", () => {
    const state = {};

    kioskPrinter(state);
    expect(receiptSetup(state)).toEqual({ mode: "server", printer_name: "Kiosk", paper: "58mm", layout: LAYOUT });

    recordPrinterSave(state, { id: "p-2", name: "USB", connection_type: "usb" }, true, T1);
    saveLayout(state, "p-2", { layout: { ...LAYOUT, paper: "80mm" } }, T3);
    expect(receiptSetup(state)).toMatchObject({ mode: "device", printer_name: "USB", paper: "80mm" });
  });

  it("never overrides a receipt the server sends", () => {
    const state = {};

    kioskPrinter(state);
    expect(enrichSetupReply(state, { receipt: null })).toBeNull();
    expect(enrichSetupReply(state, { data: { menu: {} } }).data.receipt.mode).toBe("server");
  });
});

describe("receipt print jobs on kiosk orders", () => {
  it("nothing without a server-mode kiosk printer (card fields still come)", () => {
    const state = {};

    expect(enrichKioskOrderReply(state, order(), { now: T0 })).toBeNull();
    expect(enrichKioskOrderReply(state, order(), { now: T0, cardApproved: true })).toMatchObject({ card_brand: "visa", card_last4: "4242" });

    kioskPrinter(state, "usb");
    expect(enrichKioskOrderReply(state, order(), { now: T0 })).toBeNull();
  });

  it("card order: no receipt while awaiting payment, one job once confirmed, queued → printed", () => {
    const state = {};

    kioskPrinter(state);
    expect(enrichKioskOrderReply(state, order({ status: "awaiting_payment" }), { now: T0 })).toBeNull();

    const first = enrichKioskOrderReply(state, { data: order() }, { now: T0, cardApproved: true });

    expect(first.data.receipt_print).toEqual({ status: "queued", printer_name: "Kiosk" });
    expect(first.data.auth_code).toMatch(/^\d{6}$/);
    expect(first.data.txn_ref).toBe(cardResult("k-1").txn_ref);
    expect(enrichKioskOrderReply(state, order(), { now: T1 }).receipt_print.status).toBe("queued");
    expect(enrichKioskOrderReply(state, order(), { now: T3 }).receipt_print.status).toBe("printed");
    expect(inspectPrint(state, T3).jobs).toHaveLength(1);
  });

  it("counter order prints the ticket; confirmed later shows the same ticket job", () => {
    const state = {};

    kioskPrinter(state);
    expect(enrichKioskOrderReply(state, order({ payment: "counter", status: "awaiting_payment" }), { now: T0 }).receipt_print.status).toBe("queued");
    expect(enrichKioskOrderReply(state, order({ payment: "card", status: "confirmed" }), { now: T3 }).receipt_print.status).toBe("printed");
    expect(inspectPrint(state, T3).jobs).toEqual([expect.objectContaining({ kind: "ticket", order_no: "42" })]);
  });

  it("a confirmed counter order without a ticket prints nothing", () => {
    const state = {};

    kioskPrinter(state);
    expect(enrichKioskOrderReply(state, order({ payment: "counter" }), { now: T0 })).toBeNull();
  });

  it("fails while the printer is offline; retry queues it again and prints", () => {
    const state = {};

    kioskPrinter(state);
    setFault(state, "paper_out");
    enrichKioskOrderReply(state, order(), { now: T0 });
    expect(enrichKioskOrderReply(state, order(), { now: T3 }).receipt_print).toEqual({ status: "failed", printer_name: "Kiosk", error_code: "PRINTER_PAPER_OUT" });

    const [job] = inspectPrint(state, T3).jobs;

    setFault(state, null);
    expect(retryJob(state, "nope", T3)).toBeNull();
    expect(retryJob(state, job.id, T3)).toMatchObject({ status: "queued", attempts: 2 });
    expect(advanceJobs(state, T6)).toBe(true);
    expect(enrichKioskOrderReply(state, order(), { now: T6 }).receipt_print.status).toBe("printed");
    expect(retryJob(state, job.id, T6)).toBeNull();
  });
});

describe("printer tests", () => {
  it("test answers PRINTER_UNREACHABLE while offline, else forwards", () => {
    const state = {};

    expect(testFault(state)).toBeNull();
    setFault(state, "offline");
    expect(testFault(state).code).toBe("PRINTER_UNREACHABLE");
    setFault(state, "bogus");
    expect(testFault(state)).toBeNull();
  });

  it("test-receipt records a job and answers at once", () => {
    const state = {};

    expect(testReceipt(state, "p-1", {}, T0).error).toBeTruthy();
    expect(testReceipt(state, "p-1", { layout: LAYOUT }, T0).reply).toEqual({ status: "printed", job_id: "pj-1" });
    setFault(state, "offline");
    expect(testReceipt(state, "p-1", { layout: LAYOUT }, T1).reply).toMatchObject({ status: "failed", code: "PRINTER_UNREACHABLE" });
    expect(inspectPrint(state, T1).jobs.map((job) => job.kind)).toEqual(["test_receipt", "test_receipt"]);
  });
});

describe("may KDS / POS add printers (device settings)", () => {
  it("defaults to both allowed, per branch, and keeps a missing flag", () => {
    const state = {};

    expect(deviceSettingsReply(state, "b-1")).toEqual({ allow_add_from_kds: true, allow_add_from_pos: true });
    expect(saveDeviceSettings(state, { branch_id: "b-1", allow_add_from_kds: false }).reply).toEqual({ allow_add_from_kds: false, allow_add_from_pos: true });
    expect(saveDeviceSettings(state, { branch_id: "b-1", allow_add_from_pos: false }).reply).toEqual({ allow_add_from_kds: false, allow_add_from_pos: false });
    expect(deviceSettingsReply(state, "b-2")).toEqual({ allow_add_from_kds: true, allow_add_from_pos: true });
    expect(deviceSettingsReply(state, null)).toEqual({ allow_add_from_kds: true, allow_add_from_pos: true });
  });

  it("validates the body", () => {
    const state = {};

    expect(saveDeviceSettings(state, null).error).toBeTruthy();
    expect(saveDeviceSettings(state, { allow_add_from_kds: true }).error).toBeTruthy();
    expect(saveDeviceSettings(state, { branch_id: "b-1", allow_add_from_pos: "no" }).error).toBeTruthy();
  });
});

describe("USB / Bluetooth device link (contract §13)", () => {
  const DEVICE = "11111111-2222-4333-8444-555555555555";

  it("keeps the link here and forwards the printer without it", () => {
    const state = {};
    const split = splitPrinterBody({ name: "XP", purpose: "kitchen_tickets", connection_type: "usb", device_id: DEVICE, address: "x" });

    expect(split.body).toEqual({ name: "XP", purpose: "kitchen_tickets" });
    recordPrinterSave(state, { id: "p-9", name: "XP", connection_type: "network", address: "10.0.0.2:9100" }, split.kiosk, T0, null, split.link);
    expect(rewritePrinterReply(state, { id: "p-9", connection_type: "network", address: "10.0.0.2:9100" })).toMatchObject({ connection_type: "usb", device_id: DEVICE, address: null });
  });

  it("a network save clears it; a save without a connection keeps it", () => {
    const state = {};

    recordPrinterSave(state, { id: "p-9" }, null, T0, null, splitPrinterBody({ connection_type: "bluetooth", device_id: DEVICE }).link);
    recordPrinterSave(state, { id: "p-9" }, null, T1, "p-9", splitPrinterBody({ name: "y" }).link);
    expect(rewritePrinterReply(state, { id: "p-9" })).toMatchObject({ connection_type: "bluetooth" });
    recordPrinterSave(state, { id: "p-9" }, null, T1, "p-9", splitPrinterBody({ connection_type: "network", address: "10.0.0.3:9100" }).link);
    expect(rewritePrinterReply(state, { id: "p-9", connection_type: "network" })).toEqual({ id: "p-9", connection_type: "network", layout_configured: false });
  });
});

describe("e-invoice QR on paid kiosk orders (printer-setup §14)", () => {
  it("nothing until e-invoicing is known; enabled:false when it is off", () => {
    const state = {};

    expect(enrichKioskOrderReply(state, order(), { now: T0 })).toBeNull();

    recordEinvoiceCountries(state, { data: [{ country_code: "JO", enabled: false }] }, T0);
    expect(enrichKioskOrderReply(state, order(), { now: T0 }).einvoice).toEqual({ enabled: false });
  });

  it("a pending placeholder on a confirmed order only, a real QR from the server stays", () => {
    const state = {};

    recordEinvoiceCountries(state, [{ country_code: "JO", enabled: true }, { country_code: "SA", enabled: false }], T0);

    const paid = enrichKioskOrderReply(state, order(), { now: T0 }).einvoice;

    expect(paid).toMatchObject({ enabled: true, is_placeholder: true });
    expect(Buffer.from(paid.qr_payload, "base64").toString("utf8")).toMatch(/^MOCK-EINVOICE\|JO\|/);
    expect(enrichKioskOrderReply(state, order(), { now: T1 }).einvoice).toEqual(paid);
    expect(enrichKioskOrderReply(state, order({ status: "awaiting_payment" }), { now: T0 })).toBeNull();
    expect(enrichKioskOrderReply(state, order({ einvoice: { enabled: true, qr_payload: "REAL", is_placeholder: false } }), { now: T0 })).toBeNull();
  });
});
