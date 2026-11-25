import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { allOnLayout, defaultLayout, PRINT_DOCUMENT_DEFS, PRINT_DOCUMENTS, setElement, type PrintLayout } from "./print-layout";
import { PrintPreview, type PrintPreviewLabels, type PrintPreviewSample } from "./PrintPreview";

/*
 * Every element of every paper must change the
 * picture when it is switched off — the owner
 * watches the preview while toggling.
 */
const sample: PrintPreviewSample = {
  logoText: "LG",
  restaurantName: "RESTO",
  branchName: "BRANCH",
  addressPhone: "ADDRESS",
  taxNumber: "TAXNO",
  orderNumber: "A-042",
  invoiceNumber: "INV-1",
  orderType: "TAKEAWAY",
  table: "T4",
  customerName: "SARA",
  cashier: "OMAR",
  server: "LINA",
  guests: "3",
  dateTime: "DATETIME",
  stationName: "GRILL",
  orderNote: "NUTS",
  items: [{ qty: 1, name: "BURGER", price: "6.50", unitPrice: "6.50", modifiers: ["CHEESE"], note: "WELL", course: "MAINS", seat: "SEAT2" }],
  subtotal: "12.75",
  discount: "-1.00",
  serviceCharge: "1.18",
  tax: "1.94",
  total: "14.87",
  paymentMethod: "CARD",
  cardDetails: "VISA",
  authCode: "AUTH",
  txnRef: "TXREF",
  changeDue: "0.00",
  reportTitle: "REPORT",
  reportRows: [{ label: "ROWS", value: "42" }],
  printedBy: "PRINTER-USER",
  thanks: "THANKS",
  note: "NOTE",
};

const labels: PrintPreviewLabels = {
  order: "L-order", invoice: "L-invoice", table: "L-table", customer: "L-customer", cashier: "L-cashier", server: "L-server", guests: "L-guests",
  subtotal: "L-subtotal", discount: "L-discount", serviceCharge: "L-service", tax: "L-tax", total: "L-total", payment: "L-payment", authCode: "L-auth",
  txnRef: "L-txn", changeDue: "L-change", taxNumber: "L-taxno", trackingQr: "L-tracking", ratingQr: "L-rating", einvoiceQr: "L-einvoice",
  printedBy: "L-printedby", printedAt: "L-printedat", orderNote: "L-ordernote", page: "L-page", cut: "L-cut", copies: "L-copies", ariaLabel: "Sample",
};

const render = (layout: PrintLayout) => renderToStaticMarkup(<PrintPreview layout={layout} sample={sample} labels={labels} />);

describe("PrintPreview", () => {
  for (const document of PRINT_DOCUMENTS) {
    it(`${document}: every element that can be turned off changes the paper`, () => {
      const full = allOnLayout(document);
      const html = render(full);

      for (const item of PRINT_DOCUMENT_DEFS[document].elements) {
        if (item.locked) continue;

        expect(render(setElement(full, item.key, false)), `${document}.${item.key}`).not.toBe(html);
      }
    });
  }

  it("shows the paper size, cut line and copies", () => {
    const layout = { ...defaultLayout("kiosk_receipt"), copies: 2 };

    expect(render(layout)).toContain("L-cut");
    expect(render(layout)).toContain("L-copies");
    expect(render({ ...layout, auto_cut: false, copies: 1 })).not.toContain("L-cut");
    expect(render({ ...layout, paper: "58mm" })).not.toBe(render(layout));
    expect(render({ ...layout, order_number_size: "normal" })).not.toBe(render(layout));
  });
});
