import {
  describe,
  expect,
  it,
} from "vitest";

import {
  receiptSettingsBody,
  receiptSettingsFrom,
} from "./receipt-settings-logic";

const saved = receiptSettingsFrom({
  default_paper: "a4",
  show_qr: true,
  show_cashier: false,
  show_printed_at: true,
  show_tax_number: true,
  show_branch_name: true,
  thanks_text_ar: "شكراً لزيارتكم",
  thanks_text_en: "Thank you",
  footer_note: "",
});

describe("receipt settings (X5 §1)", () => {
  it("reads the reply, wrapped or not, with defaults", () => {
    expect(saved.default_paper).toBe("a4");
    expect(saved.show_cashier).toBe(false);
    expect(receiptSettingsFrom({ settings: { default_paper: "A4" } }).default_paper).toBe("a4");

    const empty = receiptSettingsFrom(null);

    expect(empty).toEqual({
      default_paper: "72mm",
      show_qr: true,
      show_cashier: true,
      show_printed_at: true,
      show_tax_number: true,
      show_branch_name: true,
      thanks_text_ar: "",
      thanks_text_en: "",
      footer_note: "",
    });
    expect(receiptSettingsFrom({ default_paper: "80mm" }).default_paper).toBe("72mm");
  });

  it("sends only what changed, texts trimmed", () => {
    expect(receiptSettingsBody(saved, saved)).toEqual({});
    expect(receiptSettingsBody(saved, { ...saved, thanks_text_en: " Thank you  " })).toEqual({});
    expect(receiptSettingsBody(saved, { ...saved, default_paper: "72mm", show_qr: false, footer_note: " See you soon " })).toEqual({
      default_paper: "72mm",
      show_qr: false,
      footer_note: "See you soon",
    });
    expect(receiptSettingsBody(saved, { ...saved, thanks_text_ar: "" })).toEqual({ thanks_text_ar: "" });
  });
});
