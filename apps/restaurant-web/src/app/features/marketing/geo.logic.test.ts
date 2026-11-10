import {
  describe,
  expect,
  it,
} from "vitest";

import {
  consentTextProblems,
  EMPTY_OFFER,
  fenceBody,
  fenceProblems,
  isSecretKey,
  latestTexts,
  messagingBody,
  messagingFieldKeys,
  offerCode,
  offerCreateBody,
  offerPatchBody,
  offerProblems,
  offerValuesOf,
  percentText,
  pickLocalized,
  readConsentTexts,
  readFieldIssues,
  readMessaging,
  readReadiness,
  readReport,
  readWallet,
  readWalletReadiness,
  settingsBody,
  settingsProblems,
  settingsValuesOf,
  walletBody,
  type FenceValues,
} from "./geo-logic";

describe("geo settings", () => {
  const data = { enabled: false, default_radius_m: 300, paid_channel_order: ["whatsapp", "sms"], pass_brand_color: "#112233", optout_url_template: null };

  it("reads and patches only what changed", () => {
    const before = settingsValuesOf(data);

    expect(before.enabled).toBe(false);
    expect(before.default_radius_m).toBe("300");
    expect(before.paid_first).toBe("whatsapp");
    expect(settingsBody(before, before)).toEqual({});
    expect(settingsBody({ ...before, enabled: true, default_radius_m: "500", paid_first: "sms", pass_brand_color: "#aabbcc" }, before)).toEqual({
      enabled: true,
      default_radius_m: 500,
      paid_channel_order: ["sms", "whatsapp"],
      pass_brand_color: "#AABBCC",
    });
  });

  it("checks ranges, links and colours", () => {
    const values = settingsValuesOf(data);

    expect(settingsProblems({ ...values, default_radius_m: "20" }).default_radius_m).toBe("geo.validation.range");
    expect(settingsProblems({ ...values, optout_url_template: "https://x.com/optout" }).optout_url_template).toBe("geo.validation.optoutTemplate");
    expect(settingsProblems({ ...values, optout_url_template: "https://x.com/o/{token}" }).optout_url_template).toBeUndefined();
    expect(settingsProblems({ ...values, pass_text_color: "red" }).pass_text_color).toBe("geo.validation.color");
  });
});

describe("fences", () => {
  const before: FenceValues = { latitude: "", longitude: "", radius_m: "", is_active: false, phone: "", address: "", website: "" };

  it("needs coordinates to switch on, and sends them together", () => {
    expect(fenceProblems({ ...before, is_active: true }).latitude).toBe("geo.validation.coordinatesNeeded");
    expect(fenceProblems({ ...before, latitude: "95", longitude: "35" }).latitude).toBe("geo.validation.latitude");
    expect(fenceBody({ ...before, latitude: "31.95", longitude: "35.91", is_active: true }, before)).toEqual({ latitude: 31.95, longitude: 35.91, is_active: true });
    expect(fenceBody({ ...before, latitude: "31.95" }, before)).toEqual({});
  });
});

describe("consent texts", () => {
  it("needs 20 characters in both languages and keeps the newest", () => {
    expect(consentTextProblems({ text_ar: "قصير", text_en: "x".repeat(25) })).toEqual({ text_ar: "geo.validation.consentText" });

    const rows = readConsentTexts({ items: [{ purpose: "marketing_sms", version: 1, text_ar: "a", text_en: "b" }, { purpose: "marketing_sms", version: 2, text_ar: "c", text_en: "d" }, { purpose: "nope", version: 9 }] });

    expect(rows).toHaveLength(2);
    expect(latestTexts(rows).marketing_sms?.version).toBe(2);
  });
});

describe("offers", () => {
  const filled = { ...EMPTY_OFFER, name: "Welcome", title_ar: "أهلاً", title_en: "Hi", body_ar: "خصم", body_en: "Off" };

  it("validates the window and channels", () => {
    expect(offerProblems(EMPTY_OFFER).name).toBe("geo.validation.required");
    expect(offerProblems({ ...filled, time_from: "10:00" }).time_to).toBe("geo.validation.time");
    expect(offerProblems({ ...filled, valid_from: "2026-12-10", valid_to: "2026-12-01" }).valid_to).toBe("geo.validation.dates");
    expect(offerProblems({ ...filled, channels: [] }).channels).toBe("geo.validation.channels");
    expect(offerProblems(filled)).toEqual({});
  });

  it("makes a hidden code and a create body", () => {
    expect(offerCode("Welcome 10%", () => 0)).toBe("WELCOME_10_0000");
    expect(offerCode("عرض", () => 0)).toBe("GEO_0000");

    const body = offerCreateBody({ ...filled, days_of_week: [5, 6], time_from: "18:00", time_to: "22:00", radius_m: "150" }, "C1");

    expect(body).toMatchObject({ code: "C1", channels: ["inline", "wallet"], days_of_week: [5, 6], time_from: "18:00", time_to: "22:00", radius_m: 150 });
    expect(body).not.toHaveProperty("branch_id");
  });

  it("patches changes and clears emptied fields", () => {
    const before = offerValuesOf({ ...filled, coupon_code: "W10", days_of_week: [1], time_from: "10:00:00", time_to: "12:00:00", radius_m: 100, channels: ["inline"] });

    expect(before.time_from).toBe("10:00");
    expect(offerPatchBody(before, before)).toEqual({});
    expect(offerPatchBody({ ...before, coupon_code: "", days_of_week: [], time_from: "", time_to: "", radius_m: "", name: "New" }, before)).toEqual({
      name: "New",
      clear: ["coupon_code", "radius_m", "days_of_week", "time_window"],
    });
  });
});

describe("wallet", () => {
  it("reads kinds and secret hints without values", () => {
    const rows = readWallet({ items: [{ kind: "apple", is_enabled: true, configured: true, mode: "real", settings: { team_id: "ABCDE12345" }, secrets: { private_key_pem: { set: true, hint: "…F3" } } }, { kind: "x" }] });

    expect(rows).toHaveLength(1);
    expect(rows[0]?.secrets.private_key_pem).toEqual({ set: true, hint: "…F3" });
  });

  it("sends a secret only when typed", () => {
    const before = { is_enabled: false, fields: { team_id: "A" } };

    expect(walletBody({ is_enabled: false, fields: { team_id: "A" }, secrets: { private_key_pem: "" } }, before)).toEqual({});
    expect(walletBody({ is_enabled: true, fields: { team_id: "B" }, secrets: { private_key_pem: "PEM", key_passphrase: "••••" } }, before)).toEqual({ is_enabled: true, team_id: "B", private_key_pem: "PEM" });
    expect(walletBody({ is_enabled: false, fields: {}, secrets: {}, origins: "https://a.com, https://b.com" }, { ...before, fields: {}, origins: "" })).toEqual({ origins: ["https://a.com", "https://b.com"] });
  });

  it("reads config errors in the user's language", () => {
    const issues = readFieldIssues({ errors: [{ code: "GEO_PEM_INVALID", field: "certificate_pem", message_en: "Bad PEM", message_ar: "ملف غير صالح" }] }, "ar");

    expect(issues).toEqual([{ field: "certificate_pem", code: "GEO_PEM_INVALID", message: "ملف غير صالح" }]);
    expect(pickLocalized({ message_en: "Hi" }, "message", "ar")).toBe("Hi");
  });
});

describe("readiness and report", () => {
  it("reads wallet and overall readiness", () => {
    const wallet = readWalletReadiness({ apple: { enabled: true, ready: false, items: [{ key: "cert", status: "fail", blocking: true, message_en: "No cert", message_ar: "لا شهادة" }] } }, "en");

    expect(wallet[0]).toMatchObject({ kind: "apple", ready: false, items: [{ key: "cert", status: "fail", blocking: true, message: "No cert" }] });

    const all = readReadiness({ level: "ready_with_warnings", ready: true, ready_for_wallet_passes: true, groups: { feature: { ready: true, items: [] } }, next_steps: ["Add a fence"], explanation: { ar: "شرح", en: "Why" } }, "ar");

    expect(all).toMatchObject({ level: "ready_with_warnings", flags: { walletPasses: true, subscription: false }, nextSteps: ["Add a fence"], explanation: "شرح" });
    expect(all.groups[0]?.key).toBe("feature");
  });

  it("reads the report", () => {
    const report = readReport({
      subscribers: { total: 10, phone_verified: 7, consents_granted: { marketing_sms: 4 }, location_opt_in_rate: 0.425 },
      pings: { by_result: { offer: 3, cooldown: 2 }, unique_subscribers: 4 },
      offers: [{ offer_id: "o", name: "W", events: { sent: 2, shown: 3 }, paid: { sms: 1 }, failed: 0 }],
      passes_issued: { "apple:real": 2, "google:mock": 1 },
      estimated_message_cost: "1.500",
    });

    expect(report.subscribers.verified).toBe(7);
    expect(report.offers[0]).toMatchObject({ events: 5, sms: 1, whatsapp: 0 });
    expect(report.passes).toEqual([{ platform: "apple", mode: "real", count: 2 }, { platform: "google", mode: "mock", count: 1 }]);
    expect(percentText(report.subscribers.optInRate)).toBe("42.5%");
    expect(percentText(null)).toBe("—");
  });
});

describe("messaging", () => {
  it("reads providers and builds the form", () => {
    const rows = readMessaging({ twilio_sms: { status: "incomplete", missing: ["from_number"], secrets: { auth_token: { set: true, hint: "…9" } }, webhooks: { inbound: "https://h/in" } }, other: {} });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ provider: "twilio_sms", status: "incomplete", webhooks: [{ label: "inbound", url: "https://h/in" }] });
    expect(messagingFieldKeys(rows[0]!)).toContain("messaging_service_sid");
    expect(isSecretKey("auth_token")).toBe(true);
    expect(isSecretKey("account_sid")).toBe(false);
    expect(isSecretKey("phone_number_id")).toBe(false);
    expect(messagingBody({ account_sid: "AC1", auth_token: "", from_number: "+1" }, rows[0]!, true)).toEqual({ account_sid: "AC1", from_number: "+1", activate: true });
  });
});
