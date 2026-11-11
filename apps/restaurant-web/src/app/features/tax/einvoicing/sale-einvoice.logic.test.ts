import {
  describe,
  expect,
  it,
} from "vitest";

import {
  canSubmitFor,
  effectiveEinvoice,
  printableQr,
  qrStillMoving,
  qrSvg,
  saleEinvoiceOf,
  saleQrOf,
  saleStatusKey,
  saleStatusTone,
} from "./sale-einvoice";

describe("e-invoice on a sale (EIN §6–§7)", () => {
  it("reads the invoice field and the live reply", () => {
    expect(saleEinvoiceOf(null)).toBeNull();
    expect(saleEinvoiceOf({ enabled: true, status: "pending", is_placeholder: true, qr_payload: "PENDING-EINV|EG|1|x", authority_reference: null })).toEqual({ enabled: true, status: "pending", is_placeholder: true, qr_payload: "PENDING-EINV|EG|1|x", authority_reference: null });
    expect(saleQrOf({ enabled: true, document_id: "d1", country_code: "EG", qr_payload: "" })).toMatchObject({ document_id: "d1", country_code: "EG", qr_payload: "" });
  });

  it("prints only when on and there is a QR text", () => {
    expect(printableQr({ enabled: false, status: null, is_placeholder: false, qr_payload: "X", authority_reference: null })).toBeNull();
    expect(printableQr({ enabled: true, status: "accepted", is_placeholder: false, qr_payload: "", authority_reference: "A" })).toBeNull();
    expect(printableQr({ enabled: true, status: "pending", is_placeholder: true, qr_payload: "P", authority_reference: null })).toEqual({ payload: "P", placeholder: true });
  });

  it("prefers the live reply", () => {
    const field = saleEinvoiceOf({ enabled: true, status: "pending", is_placeholder: true, qr_payload: "P" });
    const live = saleQrOf({ enabled: true, status: "accepted", is_placeholder: false, qr_payload: "F" });

    expect(effectiveEinvoice(field, live)?.qr_payload).toBe("F");
    expect(effectiveEinvoice(field, null)?.qr_payload).toBe("P");
    expect(effectiveEinvoice(null, undefined)).toBeNull();
  });

  it("offers submit-for only for a missed sale", () => {
    const missed = saleQrOf({ enabled: true, status: null, document_id: null });

    expect(canSubmitFor(missed, true)).toBe(true);
    expect(canSubmitFor(missed, false)).toBe(false);
    expect(canSubmitFor(saleQrOf({ enabled: true, document_id: "d" }), true)).toBe(false);
    expect(canSubmitFor(saleQrOf({ enabled: false }), true)).toBe(false);
    expect(canSubmitFor(saleQrOf({ enabled: true, status: "accepted" }), true)).toBe(false);
  });

  it("keeps asking while the placeholder may change", () => {
    expect(qrStillMoving(saleQrOf({ enabled: true, is_placeholder: true, status: "submitted" }))).toBe(true);
    expect(qrStillMoving(saleQrOf({ enabled: true, is_placeholder: true, status: "rejected" }))).toBe(false);
    expect(qrStillMoving(saleQrOf({ enabled: true, is_placeholder: false, status: "accepted" }))).toBe(false);
  });

  it("names statuses and draws the QR", () => {
    expect(saleStatusKey("queued")).toBe("queued");
    expect(saleStatusKey("weird")).toBe("none");
    expect(saleStatusTone("rejected")).toBe("error");
    expect(qrSvg({ size: 21, path: "M0 0h1v1h-1z<script>" }, 30)).toContain('d="M0 0h1v1h-1z"');
  });
});
