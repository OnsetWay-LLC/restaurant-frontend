import {
  describe,
  expect,
  it,
} from "vitest";

import {
  absoluteUrl,
  applyChangedText,
  cleanPhone,
  grantedPurposes,
  nextPingAt,
  otpChannel,
  readGeoInfo,
  readMe,
  readPing,
  signupProblem,
  subscribeBody,
  textFor,
  type ConsentText,
} from "./geo-guest-logic";

const texts: ConsentText[] = [
  { purpose: "marketing_sms", version: 2, text_ar: "رسائل", text_en: "Texts" },
  { purpose: "data_processing", version: 1, text_ar: "بيانات", text_en: "Data" },
  { purpose: "wallet_pass", version: 1, text_ar: "محفظة", text_en: "Wallet" },
];

describe("geo info", () => {
  it("reads the QR / branch reply", () => {
    const info = readGeoInfo({
      enabled: true,
      branch: { code: "AMM1", name: "Abdoun" },
      offer: { id: "o1", title: "10% off", body: "Today", coupon_code: "W10" },
      consent_texts: texts,
      phone_verification_required: true,
      vcard_url: "/api/v1/public/geo/branches/AMM1/contact.vcf",
      capabilities: { wallet: { apple: "mock", google: null }, otp_deliverable: false },
      subscription: null,
    });

    expect(info).toMatchObject({ enabled: true, branchName: "Abdoun", otpDeliverable: false, wallet: { apple: "mock", google: null }, subscribed: false });
    expect(info.texts.map((row) => row.purpose)).toEqual(["data_processing", "marketing_sms", "wallet_pass"]);
    expect(readGeoInfo({}).enabled).toBe(false);
  });

  it("picks the guest's language", () => {
    expect(textFor(texts[0]!, "ar")).toBe("رسائل");
    expect(textFor(texts[0]!, "fr")).toBe("Texts");
  });
});

describe("sign-up", () => {
  const base = { picked: [] as ConsentText["purpose"][], name: "", phone: "", email: "" };

  it("asks for a choice, the data consent and a proven number", () => {
    expect(signupProblem(base, texts, null, true)).toBe("nothing");
    expect(signupProblem({ ...base, picked: ["marketing_sms"], phone: "0791234567" }, texts, null, true)).toBe("data");
    expect(signupProblem({ ...base, picked: ["marketing_sms", "data_processing"], phone: "07" }, texts, null, true)).toBe("phone");
    expect(signupProblem({ ...base, picked: ["marketing_sms", "data_processing"], phone: "0791234567" }, texts, null, true)).toBe("verify");
    expect(signupProblem({ ...base, picked: ["marketing_sms", "data_processing"], phone: "0791234567" }, texts, "p", true)).toBeNull();
    expect(signupProblem({ ...base, picked: ["wallet_pass"] }, texts, null, true)).toBeNull();
  });

  it("sends the versions shown", () => {
    const body = subscribeBody({ ...base, picked: ["marketing_sms", "data_processing"], phone: "079 123 4567", name: " Ali " }, texts, "proof", "ar-JO", "AMM1");

    expect(body).toEqual({
      consents: [
        { purpose: "marketing_sms", version: 2 },
        { purpose: "data_processing", version: 1 },
      ],
      locale: "ar",
      name: "Ali",
      phone: "0791234567",
      phone_proof: "proof",
      branch_code: "AMM1",
    });
    expect(cleanPhone("٠٧٩١٢٣")).toBe("079123");
    expect(otpChannel(["marketing_whatsapp"])).toBe("whatsapp");
    expect(otpChannel(["marketing_whatsapp", "marketing_sms"])).toBe("sms");
  });

  it("swaps a changed text and unticks it", () => {
    const next = applyChangedText(texts, ["marketing_sms", "data_processing"], { purpose: "marketing_sms", current: { version: 3, text_ar: "جديد", text_en: "New" } });

    expect(next?.picked).toEqual(["data_processing"]);
    expect(next?.texts.find((row) => row.purpose === "marketing_sms")?.version).toBe(3);
    expect(applyChangedText(texts, [], {})).toBeNull();
  });

  it("makes links absolute on the API host", () => {
    expect(absoluteUrl("/api/v1/x.vcf", "https://api.r.com/")).toBe("https://api.r.com/api/v1/x.vcf");
    expect(absoluteUrl("https://cdn/x", "https://api")).toBe("https://cdn/x");
    expect(absoluteUrl(null, "x")).toBeNull();
  });
});

describe("my subscription and ping", () => {
  it("reads consents", () => {
    const me = readMe({ phone_masked: "+962****67", phone_verified: true, consents: [{ purpose: "marketing_sms", granted: true }, { purpose: "location_offers", granted: false }, { purpose: "bad" }] });

    expect(grantedPurposes(me)).toEqual(["marketing_sms"]);
    expect(me.consents).toHaveLength(2);
  });

  it("reads a ping and waits at least a minute", () => {
    const offer = readPing({ result: "offer", branch: { name: "A", distance_m: 15 }, offer: { id: "o", title: "T", body: "B" } });

    expect(offer).toMatchObject({ result: "offer", distance: 15, offer: { title: "T" } });
    expect(readPing({ result: "cooldown", retry_after_seconds: 300, offer: { title: "x" } })).toMatchObject({ result: "cooldown", retryAfter: 300, offer: null });
    expect(readPing({ result: "weird" }).result).toBe("no_offer");
    expect(nextPingAt(0, null)).toBe(60_000);
    expect(nextPingAt(0, { retryAfter: 300 })).toBe(300_000);
  });
});
