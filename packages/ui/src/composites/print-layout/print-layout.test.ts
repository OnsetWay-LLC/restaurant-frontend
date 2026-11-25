import { describe, expect, it } from "vitest";

import { defaultLayout, documentOfPurpose, isShown, layoutText, layoutWarnings, normalizeLayout, PRINT_DOCUMENT_DEFS, PRINT_DOCUMENTS, setElement } from "./print-layout";

describe("print layout", () => {
  it("each document's defaults are a full, valid layout", () => {
    for (const document of PRINT_DOCUMENTS) {
      const layout = defaultLayout(document);

      expect(normalizeLayout(document, layout)).toEqual(layout);
      expect(PRINT_DOCUMENT_DEFS[document].papers).toContain(layout.paper);
    }
  });

  it("maps a printer's purpose to its document", () => {
    expect(documentOfPurpose("kiosk_receipts")).toBe("kiosk_receipt");
    expect(documentOfPurpose("kitchen_tickets")).toBe("kitchen_ticket");
    expect(documentOfPurpose("nope")).toBe("customer_receipt");
  });

  it("locked elements stay on, unknown keys and papers are dropped", () => {
    const layout = normalizeLayout("kiosk_receipt", { paper: "a4", elements: { order_number: false, total: false, logo: false, junk: true }, copies: 9 });

    expect(layout.paper).toBe("80mm");
    expect(layout.copies).toBe(1);
    expect(layout.elements.order_number).toBe(true);
    expect(layout.elements.total).toBe(true);
    expect(layout.elements.logo).toBe(false);
    expect(layout.elements).not.toHaveProperty("junk");
  });

  it("can't turn off a locked element; the e-invoice QR locks while e-invoicing", () => {
    const base = defaultLayout("kiosk_receipt");

    expect(setElement(base, "order_number", false)).toBe(base);
    expect(isShown(setElement(base, "einvoice_qr", false), "einvoice_qr")).toBe(false);
    expect(isShown(setElement(base, "einvoice_qr", false), "einvoice_qr", { einvoice: true })).toBe(true);
    expect(setElement(base, "einvoice_qr", false, { einvoice: true })).toBe(base);
  });

  it("warns about what the guest loses", () => {
    const off = setElement(defaultLayout("kiosk_receipt"), "tracking_qr", false);

    expect(layoutWarnings(off)).toContain("tracking_qr_off");
    expect(layoutWarnings({ ...defaultLayout("kiosk_receipt"), paper: "58mm" })).toContain("narrow_paper");
    expect(layoutWarnings(defaultLayout("kitchen_ticket"))).toEqual([]);
  });

  it("texts: cleaned, cut, per language with a fallback", () => {
    const layout = normalizeLayout("kiosk_receipt", { texts: { thanks: { ar: "  شكراً  ", en: "", fr: 3 }, bogus: { ar: "x" } } });

    expect(layout.texts).toEqual({ thanks: { ar: "شكراً" } });
    expect(layoutText(layout, "thanks", "en")).toBe("شكراً");
    expect(layoutText(layout, "note", "ar")).toBe("");
    expect(normalizeLayout("kitchen_ticket", { texts: { thanks: { ar: "x" } } }).texts).toEqual({});
  });
});
