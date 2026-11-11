import {
  describe,
  expect,
  it,
} from "vitest";

import {
  receiptHtml,
} from "./pos-logic";

const base = { dir: "ltr" as const, lang: "en", title: "Receipt", restaurant: "R", number: "BR-1", date: "d", rows: [] as [string, string][], lines: [], payments: [] as [string, string][], money: (value: string) => value };

describe("e-invoice QR on the printed receipt (EIN §7)", () => {
  it("adds the QR and the placeholder line", () => {
    const html = receiptHtml({ ...base, qr: { svg: "<svg id=\"q\"></svg>", note: "E-INVOICE PENDING - not a valid tax QR" } });

    expect(html).toContain("<svg id=\"q\"></svg>");
    expect(html).toContain("E-INVOICE PENDING - not a valid tax QR");
  });

  it("prints nothing extra without a QR", () => {
    expect(receiptHtml(base)).not.toContain("class=\"q\"");
    expect(receiptHtml({ ...base, qr: { svg: "<svg></svg>", note: "<b>" } })).toContain("&lt;b&gt;");
  });
});
