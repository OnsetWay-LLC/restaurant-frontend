import { describe, expect, it } from "vitest";

import {
  einvoiceSwitch,
  enrichInvoiceReply,
  enrichQrReply,
  enrichReprintReply,
  kioskEinvoice,
  recordEinvoiceCountries,
  recordEinvoiceSettings,
  rememberInvoice,
} from "./einvoice-state.mjs";

const T0 = "2026-11-24T10:00:00.000Z";
const T1 = "2026-11-24T10:05:00.000Z";
const invoice = (patch = {}) => ({ id: "inv-1", invoice_no: "INV-7", grand_total: "9.000", issued_at: "2026-11-20T09:00:00Z", ...patch });
const decode = (einvoice) => Buffer.from(einvoice.qr_payload, "base64").toString("utf8");

describe("e-invoicing switch, learned from the staff app's replies", () => {
  it("unknown until a reply says; the countries list and the settings save both teach it", () => {
    const state = {};

    expect(einvoiceSwitch(state)).toBeNull();
    expect(enrichInvoiceReply(state, invoice())).toBeNull();

    recordEinvoiceCountries(state, { data: [{ country_code: "JO", enabled: true }, { country_code: "SA", enabled: false }] }, T0);
    expect(einvoiceSwitch(state)).toEqual({ on: true, country: "JO", enabled_at: null });

    // the switch «إرسال الفواتير إلى الجهة الضريبية» off + «حفظ»
    recordEinvoiceSettings(state, "jo", { country_code: "JO" }, { enabled: false }, T1);
    expect(einvoiceSwitch(state)).toEqual({ on: false });
    expect(enrichInvoiceReply(state, invoice()).einvoice).toEqual({ enabled: false });

    recordEinvoiceSettings(state, "JO", { enabled: true, enabled_at: "2026-11-12T08:16:00Z" }, null, T1);
    expect(einvoiceSwitch(state)).toEqual({ on: true, country: "JO", enabled_at: "2026-11-12T08:16:00Z" });
  });
});

describe("the cashier's invoice gets a pending QR while it is on", () => {
  const on = () => {
    const state = {};

    recordEinvoiceSettings(state, "JO", { enabled: true, enabled_at: "2026-11-12T08:16:00Z" }, null, T0);

    return state;
  };

  it("invoice, reprint and GET /einvoicing/qr agree on one placeholder", () => {
    const state = on();
    const own = enrichInvoiceReply(state, { data: invoice() }).data.einvoice;

    expect(own).toMatchObject({ enabled: true, is_placeholder: true });
    expect(decode(own)).toMatch(/^MOCK-EINVOICE\|JO\|INV-7\|9\.000\|/);
    expect(enrichReprintReply(state, { invoice: invoice(), copy_no: 2 }).invoice.einvoice).toEqual(own);

    rememberInvoice(state, invoice());
    expect(enrichQrReply(state, "inv-1", { enabled: false })).toMatchObject({ enabled: true, qr_payload: own.qr_payload });
  });

  it("never replaces a real QR; a sale from before the switch went on gets none", () => {
    const state = on();
    const real = { enabled: true, qr_payload: "REAL", is_placeholder: false };

    expect(enrichInvoiceReply(state, invoice({ einvoice: real }))).toBeNull();
    expect(enrichQrReply(state, "inv-1", real)).toBeNull();
    expect(enrichInvoiceReply(state, invoice({ issued_at: "2026-11-01T09:00:00Z" })).einvoice).toEqual({ enabled: false });
  });

  it("kiosk: paid orders only", () => {
    const state = on();

    expect(kioskEinvoice(state, { id: "k-1", order_no: "46", status: "confirmed", total: "9.000", created_at: T0 })).toMatchObject({ enabled: true });
    expect(kioskEinvoice(state, { id: "k-1", status: "awaiting_payment" })).toBeNull();
  });
});
