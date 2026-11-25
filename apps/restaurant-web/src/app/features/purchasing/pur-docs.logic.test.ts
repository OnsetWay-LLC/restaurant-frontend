import {
  describe,
  expect,
  it,
} from "vitest";

import {
  duplicateLines,
  emptyLine,
  eventKey,
  lineSchema,
  openQty,
  reasonValid,
} from "./docs/doc-common";

import {
  orderActions,
  orderBody,
  orderSchema,
  type OrderValues,
} from "./docs/orders";

import {
  convertBody,
  openLines,
  requestActions,
  requestBody,
  type ConvertValues,
  type RequestLine,
} from "./docs/requests";

import {
  awardLinesBody,
  quoteBody,
  rfqActions,
  rfqBody,
  undecidedLines,
  type QuoteValues,
} from "./docs/rfqs";

const line = (patch = {}) => ({ ...emptyLine(), item_id: "i1", uom_id: "u1", qty: "2", ...patch });

describe("document lines", () => {
  it("validates item, unit, quantity and price", () => {
    expect(lineSchema.safeParse(line()).success).toBe(true);
    expect(lineSchema.safeParse(line({ qty: "0" })).success).toBe(false);
    expect(lineSchema.safeParse(line({ item_id: "" })).success).toBe(false);
    expect(lineSchema.safeParse(line({ unit_price: "abc" })).success).toBe(false);
  });

  it("finds the same item and unit twice", () => {
    expect(duplicateLines([line(), line({ uom_id: "u2" }), line()])).toEqual([2]);
  });

  it("works out what's left, never below zero", () => {
    expect(openQty("10.0000", "3.5000")).toBe(6.5);
    expect(openQty("1.0000", "2.0000")).toBe(0);
  });

  it("wants a reason of 3 to 500 letters (§0.9)", () => {
    expect(reasonValid("  ab ")).toBe(false);
    expect(reasonValid("abc")).toBe(true);
    expect(reasonValid("x".repeat(501))).toBe(false);
  });

  it("never shows an unknown event's raw name", () => {
    expect(eventKey("posted")).toBe("posted");
    expect(eventKey("brand_new_event")).toBe("other");
  });
});

describe("purchase requests (§4)", () => {
  const can = { create: true, cancel: true, convert: true, rfq: true };
  const values = { warehouse_id: "w1", needed_by: "", notes: "", lines: [line({ qty: "2,5" })] };

  it("offers what each status allows", () => {
    expect(requestActions("draft", can)).toEqual(["edit", "submit", "cancel"]);
    expect(requestActions("approved", can)).toEqual(["convert", "rfq", "cancel"]);
    expect(requestActions("converted", can)).toEqual([]);
    expect(requestActions("draft", { ...can, create: false, cancel: false })).toEqual([]);
  });

  it("sends JSON numbers; clears emptied fields only on an edit", () => {
    expect(requestBody(values)).toEqual({ warehouse_id: "w1", lines: [{ item_id: "i1", uom_id: "u1", qty: 2.5 }] });
    expect(requestBody(values, true)).toMatchObject({ needed_by: null, notes: null });
  });

  const lines = [
    { id: "a", qty: "10.0000", qty_converted: "4.0000" },
    { id: "b", qty: "5.0000", qty_converted: "5.0000" },
  ] as RequestLine[];

  it("lists only lines with something left", () => {
    expect(openLines({ lines }).map((row) => [row.id, row.open])).toEqual([["a", 6]]);
  });

  const convert: ConvertValues = { supplier_id: "s1", warehouse_id: "", expected_date: "", payment_terms_days: "", notes: "", partial: false, qty: {} };
  const open = [{ id: "a", open: 6 }];

  it("converts all that's left without lines", () => {
    expect(convertBody(convert, open)).toEqual({ supplier_id: "s1" });
  });

  it("converts chosen amounts, and refuses too much or nothing", () => {
    expect(convertBody({ ...convert, partial: true, qty: { a: "2" } }, open)).toEqual({ supplier_id: "s1", lines: [{ request_line_id: "a", qty: 2 }] });
    expect(convertBody({ ...convert, partial: true, qty: { a: "7" } }, open)).toBeNull();
    expect(convertBody({ ...convert, partial: true }, open)).toBeNull();
  });
});

describe("quotation requests (§5)", () => {
  it("offers what each status allows", () => {
    expect(rfqActions("draft", true)).toEqual(["edit", "send", "cancel"]);
    expect(rfqActions("quoted", true)).toEqual(["quote", "award", "cancel"]);
    expect(rfqActions("partially_awarded", true)).toEqual(["award"]);
    expect(rfqActions("quoted", false)).toEqual([]);
  });

  it("sends the source request only when creating", () => {
    const values = { warehouse_id: "w1", deadline: "", notes: "", supplier_ids: ["s1"], lines: [line()] };

    expect(rfqBody(values, "r1")).toMatchObject({ source_request_id: "r1", supplier_ids: ["s1"] });
    expect(rfqBody(values, "r1", true)).not.toHaveProperty("source_request_id");
  });

  const quote: QuoteValues = {
    valid_until: "",
    payment_terms_days: "",
    notes: "",
    lines: [
      { rfq_line_id: "a", unit_price: "1,5", tax_group_code: "STD", lead_time_days: "2" },
      { rfq_line_id: "b", unit_price: "", tax_group_code: "", lead_time_days: "" },
    ],
  };

  it("leaves unquoted lines out", () => {
    expect(quoteBody(quote)).toEqual({ lines: [{ rfq_line_id: "a", unit_price: 1.5, tax_group_code: "STD", lead_time_days: 2 }] });
  });

  it("wants a tax group on a quoted line, and at least one line", () => {
    expect(quoteBody({ ...quote, lines: [{ rfq_line_id: "a", unit_price: "1", tax_group_code: "", lead_time_days: "" }] })).toBeNull();
    expect(quoteBody({ ...quote, lines: [] })).toBeNull();
  });

  it("awards only undecided lines", () => {
    const rfq = {
      lines: [{ id: "a" }, { id: "b" }],
      quotes: [{ lines: [{ rfq_line_id: "a", award_status: "awarded" }, { rfq_line_id: "b", award_status: "pending" }] }],
    } as unknown as Parameters<typeof undecidedLines>[0];

    expect(undecidedLines(rfq).map((row) => row.id)).toEqual(["b"]);
  });

  it("builds the line award; a picked line ignores its decline note", () => {
    expect(awardLinesBody({ a: "q1" }, { a: "ignored", b: "too dear" }, " why ")).toEqual({
      awards: [{ rfq_line_id: "a", quote_id: "q1" }],
      not_awarded: [{ rfq_line_id: "b", note: "too dear" }],
      justification: "why",
    });
    expect(awardLinesBody({}, {}, "")).toBeNull();
  });
});

describe("purchase orders (§6)", () => {
  const can = { create: true, send: true, revise: true, cancel: true, close: true };
  const values: OrderValues = { supplier_id: "s1", warehouse_id: "w1", order_date: "", expected_date: "", payment_terms_days: "", supplier_reference: "", notes: "", lines: [line({ unit_price: "", tax_group_code: "" })] };

  it("offers what each status allows", () => {
    expect(orderActions("draft", can)).toEqual(["edit", "submit", "cancel"]);
    expect(orderActions("approved", can)).toEqual(["send", "revise", "cancel"]);
    expect(orderActions("sent", can)).toEqual(["revise", "cancel"]);
    expect(orderActions("partially_received", can)).toEqual(["close"]);
    expect(orderActions("superseded", can)).toEqual([]);
  });

  it("leaves an empty price and tax group out, so the agreed ones apply", () => {
    expect(orderBody(values).lines).toEqual([{ item_id: "i1", uom_id: "u1", qty: 2 }]);
  });

  it("clears emptied fields only on an edit", () => {
    expect(orderBody(values)).not.toHaveProperty("notes");
    expect(orderBody(values, true)).toMatchObject({ notes: null, expected_date: null, supplier_reference: null });
  });

  it("refuses an expected date before the order date", () => {
    expect(orderSchema.safeParse({ ...values, order_date: "2026-11-05", expected_date: "2026-11-01" }).success).toBe(false);
  });
});

import { attachmentProblem, emailErrorKey } from "./docs/rfqs";

describe("RFQ email failure reason", () => {
  it("known codes get their text, others the generic one, none = nothing", () => {
    expect(emailErrorKey("RFQ_BASE_URL_NOT_CONFIGURED")).toBe("rfqs.emailError.RFQ_BASE_URL_NOT_CONFIGURED");
    expect(emailErrorKey("SMTP_TIMEOUT")).toBe("rfqs.emailError.other");
    expect(emailErrorKey(null)).toBeNull();
  });
});

describe("RFQ supplier files (2026-11-16)", () => {
  const empty = { valid_until: "", payment_terms_days: "", notes: "", lines: [{ rfq_line_id: "a", unit_price: "", tax_group_code: "", lead_time_days: "" }] };

  it("allows a reply with only a file, and sends the total", () => {
    expect(quoteBody(empty, { taxOptional: true })).toBeNull();
    expect(quoteBody(empty, { taxOptional: true, hasFiles: true })).toEqual({});
    expect(quoteBody({ ...empty, total_amount: "120.5" }, { taxOptional: true, hasFiles: true })).toEqual({ total_amount: 120.5 });
    expect(quoteBody({ ...empty, total_amount: "abc" }, { taxOptional: true, hasFiles: true })).toBeNull();
  });

  it("checks type, size and count before upload", () => {
    expect(attachmentProblem({ name: "offer.PDF", size: 1000 }, 0)).toBeNull();
    expect(attachmentProblem({ name: "offer.exe", size: 1000 }, 0)).toBe("type");
    expect(attachmentProblem({ name: "offer.pdf", size: 11 * 1024 * 1024 }, 0)).toBe("size");
    expect(attachmentProblem({ name: "offer.pdf", size: 1000 }, 5)).toBe("limit");
  });
});
