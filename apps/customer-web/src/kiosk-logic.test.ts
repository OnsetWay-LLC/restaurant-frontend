import {
  describe,
  expect,
  it,
} from "vitest";

import {
  readKioskOrder,
  type KioskOrder,
} from "./guest-logic";

import {
  countdownMayStart,
  KIOSK_DEFAULT_LAYOUT,
  KIOSK_RETURN_SECONDS,
  kioskPaymentOptions,
  pollsForReceipt,
  readKioskReceipt,
  RECEIPT_LINE_KEYS,
  receiptKey,
  receiptLanguage,
  receiptStatus,
  kioskTicket,
  returnsToStart,
  secondsLeft,
  ticketPrintKey,
  publicOrigin,
  trackerUrl,
} from "./kiosk-logic";

const order = (patch: Partial<KioskOrder> = {}): KioskOrder => ({
  id: "o-1",
  order_no: "17",
  status: "awaiting_payment",
  payment: "counter",
  order_type: "takeaway",
  name: " سامي ",
  total: "9.5000",
  currency_code: "JOD",
  decline_reason: null,
  attempts: 1,
  can_retry: false,
  created_at: "2026-11-19T10:30:00Z",
  tracker_token: "tok/1",
  ...patch,
});

const lines = [
  { key: "a", name: "برغر", qty: 2, options: [{ groupId: "g", optionId: "o", name: "جبنة", delta: 0n }, { groupId: "g2", optionId: "o2", name: "كبير", delta: 0n }] },
  { key: "b", name: "عصير", qty: 1, options: [] },
  { key: "c", name: "removed", qty: 0, options: [] },
];

describe("kiosk payment options", () => {
  it("offers what the kiosk takes now", () => {
    expect(kioskPaymentOptions(["counter", "card"], true)).toEqual({ offered: ["counter", "card"], cardOff: false });
  });

  it("greys the card out while the reader is down", () => {
    expect(kioskPaymentOptions(["counter", "card"], false)).toEqual({ offered: ["counter"], cardOff: true });
    expect(kioskPaymentOptions(["card"], false)).toEqual({ offered: [], cardOff: true });
  });

  it("no card tile when the owner never turned the card on", () => {
    expect(kioskPaymentOptions(["counter"], false)).toEqual({ offered: ["counter"], cardOff: false });
  });
});

describe("kiosk ticket", () => {
  it("is built from the server's order and the guest's cart", () => {
    const ticket = kioskTicket(order(), lines, { origin: "https://x.test", language: "en", currency: "JOD" });

    expect(ticket.number).toBe("17");
    expect(ticket.orderType).toBe("takeaway");
    expect(ticket.name).toBe("سامي");
    expect(ticket.lines).toEqual([
      { key: "a", qty: 2, name: "برغر", detail: "جبنة · كبير" },
      { key: "b", qty: 1, name: "عصير", detail: "" },
    ]);
    expect(ticket.total).toContain("9.5");
    expect(ticket.paid).toBe(false);
    expect(ticket.payment).toBe("counter");
    expect(ticket.trackUrl).toBe("https://x.test/apps/customer/o/tok%2F1");
    expect(ticket.time).not.toBe("");
  });

  it("says paid once confirmed, dine in by default, no QR without a token", () => {
    const ticket = kioskTicket(order({ status: "confirmed", payment: "card", order_type: "dine_in", name: null, tracker_token: null, created_at: "" }), [], { origin: "https://x.test", language: "ar", currency: "JOD", now: new Date("2026-11-19T10:00:00Z") });

    expect(ticket.paid).toBe(true);
    expect(ticket.orderType).toBe("dine_in");
    expect(ticket.name).toBeNull();
    expect(ticket.trackUrl).toBeNull();
    expect(ticket.lines).toEqual([]);
  });

  it("tracker link", () => {
    expect(trackerUrl("https://x.test", "abc")).toBe("https://x.test/apps/customer/o/abc");
    expect(trackerUrl("https://x.test", null)).toBeNull();
    expect(trackerUrl("https://x.test", "abc", "AB 01")).toBe("https://x.test/apps/customer/o/abc?b=AB%2001");
    expect(trackerUrl("https://x.test", "abc", "  ")).toBe("https://x.test/apps/customer/o/abc");
  });

  it("public origin: the configured LAN address, else the page's own", () => {
    expect(publicOrigin("http://192.168.1.5:5173/", "http://localhost:5177")).toBe("http://192.168.1.5:5173");
    expect(publicOrigin("  ", "http://localhost:5177")).toBe("http://localhost:5177");
  });
});

describe("kiosk ticket — e-invoice QR (printer-setup §14)", () => {
  const einvoice = { enabled: true, qr_payload: " QR-1 ", is_placeholder: false };

  it("reads the reply's einvoice like the POS invoice's", () => {
    expect(readKioskOrder({ ...order(), einvoice }).einvoice).toEqual({ payload: "QR-1", placeholder: false });
    expect(readKioskOrder({ ...order(), einvoice: { enabled: true, qr_payload: "QR-2" } }).einvoice).toEqual({ payload: "QR-2", placeholder: true });
    expect(readKioskOrder({ ...order(), einvoice: { enabled: false, qr_payload: "QR-3" } }).einvoice).toBeNull();
    expect(readKioskOrder({ ...order(), einvoice: { enabled: true, qr_payload: "  " } }).einvoice).toBeNull();
    expect(readKioskOrder(order()).einvoice).toBeNull();
  });

  it("prints only on a paid order", () => {
    const read = readKioskOrder({ ...order({ status: "confirmed", payment: "card" }), einvoice });

    expect(kioskTicket(read, [], { origin: "https://x.test", language: "ar", currency: "JOD" }).einvoice).toEqual({ payload: "QR-1", placeholder: false });
    expect(kioskTicket(readKioskOrder({ ...order(), einvoice }), [], { origin: "https://x.test", language: "ar", currency: "JOD" }).einvoice).toBeNull();
  });
});

describe("when the kiosk prints", () => {
  it("a counter order as soon as it is made", () => {
    expect(ticketPrintKey(order())).toBe("o-1:counter");
  });

  it("a card order only once approved", () => {
    expect(ticketPrintKey(order({ payment: "card" }))).toBeNull();
    expect(ticketPrintKey(order({ payment: "card", status: "payment_declined" }))).toBeNull();
    expect(ticketPrintKey(order({ payment: "card", status: "confirmed" }))).toBe("o-1:paid");
  });

  it("not again when the cashier confirms a counter order, nor for a cancelled one", () => {
    expect(ticketPrintKey(order({ status: "confirmed" }))).toBeNull();
    expect(ticketPrintKey(order({ status: "cancelled" }))).toBeNull();
    expect(ticketPrintKey(null)).toBeNull();
  });
});

describe("auto return to the start", () => {
  it("counts the seconds left, rounded up, never below zero", () => {
    expect(secondsLeft(0, 0)).toBe(KIOSK_RETURN_SECONDS);
    expect(secondsLeft(0, 100)).toBe(25);
    expect(secondsLeft(0, 1000)).toBe(24);
    expect(secondsLeft(0, 24_001)).toBe(1);
    expect(secondsLeft(0, 25_000)).toBe(0);
    expect(secondsLeft(0, 99_000)).toBe(0);
    expect(secondsLeft(1000, 3000, 10)).toBe(8);
  });

  it("only on the counter ticket, the paid order and a cancelled one", () => {
    expect(returnsToStart(order())).toBe(true);
    expect(returnsToStart(order({ payment: "card", status: "confirmed" }))).toBe(true);
    expect(returnsToStart(order({ status: "cancelled" }))).toBe(true);
    expect(returnsToStart(order({ payment: "card" }))).toBe(false);
    expect(returnsToStart(order({ payment: "card", status: "payment_declined" }))).toBe(false);
    expect(returnsToStart(null)).toBe(false);
  });
});

describe("kiosk receipt printer (printer-setup)", () => {
  const server = readKioskReceipt({ mode: "server", printer_name: "Front", paper: "80mm", layout: { document: "kiosk_receipt", paper: "80mm", elements: {} } });
  const device = readKioskReceipt({ mode: "device", layout: null });

  it("reads the setup's receipt; nothing → null (today's behaviour)", () => {
    expect(readKioskReceipt(null)).toBeNull();
    expect(readKioskReceipt("x")).toBeNull();
    expect(server).toMatchObject({ mode: "server", printer_name: "Front", paper: "80mm" });
    expect(device).toMatchObject({ mode: "device", paper: "80mm" });
    expect(readKioskReceipt({ mode: "bogus", paper: "a4", layout: { paper: "58mm" } })).toMatchObject({ mode: "device", paper: "58mm" });
  });

  it("status line: only in server mode, for the ticket or the paid receipt", () => {
    expect(receiptStatus(order(), device)).toBeNull();
    expect(receiptStatus(order(), null)).toBeNull();
    expect(receiptStatus(order({ payment: "card" }), server)).toBeNull();
    expect(receiptStatus(order({ status: "cancelled" }), server)).toBeNull();
    expect(receiptStatus(order(), server)).toBe("queued");
    expect(receiptStatus(order({ payment: "card", status: "confirmed", receipt_print: { status: "printed", printer_name: "Front" } }), server)).toBe("printed");
    expect(receiptStatus(order({ receipt_print: { status: "failed", printer_name: null } }), server)).toBe("failed");
    expect(RECEIPT_LINE_KEYS.printed).toBe("kiosk.receiptTake");
  });

  it("still queued after the wait → failed (photograph the code)", () => {
    expect(receiptStatus(order({ receipt_print: { status: "queued", printer_name: null } }), server, true)).toBe("failed");
    expect(pollsForReceipt(order({ receipt_print: { status: "queued", printer_name: null } }), server, true)).toBe(false);
  });

  it("keeps polling while queued, even when the order is settled", () => {
    const paid = order({ payment: "card", status: "confirmed", receipt_print: { status: "queued", printer_name: null } });

    expect(pollsForReceipt(paid, server)).toBe(true);
    expect(pollsForReceipt({ ...paid, receipt_print: { status: "printed", printer_name: null } }, server)).toBe(false);
    expect(pollsForReceipt(paid, device)).toBe(false);
    expect(receiptKey(paid, server)).toBe("o-1:paid");
    expect(receiptKey(paid, device)).toBeNull();
  });

  it("countdown: server mode after printed / failed / the wait; device mode after the browser's print", () => {
    const queued = order({ payment: "card", status: "confirmed", receipt_print: { status: "queued", printer_name: null } });

    expect(countdownMayStart(queued, server, { printing: false, timedOut: false })).toBe(false);
    expect(countdownMayStart(queued, server, { printing: false, timedOut: true })).toBe(true);
    expect(countdownMayStart({ ...queued, receipt_print: { status: "printed", printer_name: null } }, server, { printing: false, timedOut: false })).toBe(true);
    expect(countdownMayStart({ ...queued, receipt_print: { status: "failed", printer_name: null } }, server, { printing: false, timedOut: false })).toBe(true);
    expect(countdownMayStart(order({ status: "cancelled" }), server, { printing: false, timedOut: false })).toBe(true);
    expect(countdownMayStart(queued, device, { printing: true, timedOut: false })).toBe(false);
    expect(countdownMayStart(queued, null, { printing: false, timedOut: false })).toBe(true);
    expect(countdownMayStart(order({ payment: "card" }), server, { printing: false, timedOut: true })).toBe(false);
  });

  it("the printed ticket follows the layout", () => {
    const layout = { document: "kiosk_receipt", paper: "58mm", order_number_size: "normal", language: "en", elements: { logo: false, tracking_qr: false, modifiers: false, unit_prices: true, txn_ref: true, branch_name: true }, texts: { thanks: { ar: "أهلاً", en: "See you!" }, note: { en: "Wi-Fi: cafe" } } };
    const receipt = readKioskReceipt({ mode: "device", layout });
    const paid = order({ status: "confirmed", payment: "card", card_brand: "visa", card_last4: "4242", auth_code: "123456", txn_ref: "TXN-1", tax_total: "1.2" });
    const ticket = kioskTicket(paid, [{ ...lines[0], unitPrice: 25_000n }], { origin: "https://x.test", language: "ar", currency: "JOD", receipt, branchName: "Abdoun" });

    expect(ticket.paper).toBe("58mm");
    expect(ticket.numberSize).toBe("normal");
    expect(ticket.language).toBe("en");
    expect(ticket.show).toMatchObject({ logo: false, tracking_qr: false, order_number: true, total: true, txn_ref: true, branch_name: true });
    expect(ticket.lines[0].detail).toBe("");
    expect(ticket.lines[0].price).toContain("5");
    expect(ticket.thanks).toBe("See you!");
    expect(ticket.note).toBe("Wi-Fi: cafe");
    expect(ticket.branchName).toBe("Abdoun");
    expect(ticket.tax).toContain("1.2");
    expect(ticket.card).toEqual({ brand: "visa", last4: "4242", authCode: "123456", txnRef: "TXN-1" });
  });

  it("no layout → the kiosk's default ticket (no branch line, guest language)", () => {
    const ticket = kioskTicket(order(), lines, { origin: "https://x.test", language: "ar", currency: "JOD", branchName: "Abdoun" });

    expect(ticket.paper).toBe("80mm");
    expect(ticket.numberSize).toBe("large");
    expect(ticket.language).toBe("ar");
    expect(ticket.show).toMatchObject({ logo: true, restaurant_name: true, branch_name: false, tracking_qr: true, thanks_text: true, items: true });
    expect(ticket.card).toBeNull();
    expect(ticket.thanks).toBe("");
    expect(receiptLanguage(KIOSK_DEFAULT_LAYOUT, "tr")).toBe("tr");
  });

  it("reads the new order fields safely", () => {
    const read = readKioskOrder({ ...order(), receipt_print: { status: "weird" }, card_last4: "**** 4242", auth_code: 123456 });

    expect(read.receipt_print).toBeNull();
    expect(read.card_last4).toBe("4242");
    expect(read.auth_code).toBe("123456");
    expect(readKioskOrder({ ...order(), receipt_print: { status: "printed", printer_name: "P" }, card_last4: "12" })).toMatchObject({ receipt_print: { status: "printed", printer_name: "P" }, card_last4: null });
  });
});
