import {
  describe,
  expect,
  it,
} from "vitest";

import {
  audienceConfig,
  automationBody,
  automationProblems,
  campaignActions,
  campaignBody,
  campaignPatch,
  campaignProblems,
  consentBody,
  consentProblems,
  csvRowCount,
  EMPTY_AUTOMATION,
  EMPTY_CAMPAIGN,
  EMPTY_PROVIDER,
  EMPTY_SUPPRESSION,
  EMPTY_TEMPLATE,
  escapeHtml,
  estimateCost,
  exclusionsOf,
  fillVariables,
  hasOptOut,
  insideWindow,
  intIn,
  isMoney,
  isOvernight,
  liftReasonProblem,
  monthRange,
  parseConfig,
  parseVariables,
  providerBody,
  providerProblems,
  readConsents,
  scheduleProblem,
  settingsBody,
  settingsProblems,
  smsSegments,
  suppressionBody,
  suppressionProblems,
  templateCode,
  templateCreateBody,
  templatePatch,
  templateProblems,
  unknownVariables,
  usedPercent,
  type SettingsValues,
} from "./marketing-logic";

describe("template variables", () => {
  it("finds each {{name}} once, spaces allowed", () => {
    expect(parseVariables("Hi {{customer_name}}, use {{ coupon_code }} — {{customer_name}}")).toEqual(["customer_name", "coupon_code"]);
    expect(parseVariables("")).toEqual([]);
    expect(parseVariables(null)).toEqual([]);
  });

  it("flags unknown variables and the opt-out link", () => {
    expect(unknownVariables("{{customer_name}} {{points}}")).toEqual(["points"]);
    expect(hasOptOut("Stop: {{unsubscribe_url}}")).toBe(true);
    expect(hasOptOut("Stop: {unsubscribe_url}")).toBe(false);
  });

  it("fills known variables and leaves the rest", () => {
    expect(fillVariables("Hi {{customer_name}} {{x}}", { customer_name: "Sara" })).toBe("Hi Sara {{x}}");
  });

  it("escapes HTML", () => {
    expect(escapeHtml(`<b onclick="x">'&'</b>`)).toBe("&lt;b onclick=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/b&gt;");
  });
});

describe("SMS segments", () => {
  it("counts GSM-7 at 160 then 153", () => {
    expect(smsSegments("")).toMatchObject({ segments: 0, encoding: "gsm7" });
    expect(smsSegments("a".repeat(160))).toMatchObject({ segments: 1, units: 160 });
    expect(smsSegments("a".repeat(161))).toMatchObject({ segments: 2, perSegment: 153 });
    expect(smsSegments("a".repeat(306))).toMatchObject({ segments: 2 });
    expect(smsSegments("a".repeat(307))).toMatchObject({ segments: 3 });
  });

  it("counts extended characters twice", () => {
    expect(smsSegments("€".repeat(80))).toMatchObject({ encoding: "gsm7", units: 160, segments: 1 });
    expect(smsSegments("{".repeat(81))).toMatchObject({ units: 162, segments: 2 });
  });

  it("switches to UCS-2 for Arabic: 70 then 67", () => {
    expect(smsSegments("م".repeat(70))).toMatchObject({ encoding: "ucs2", segments: 1 });
    expect(smsSegments("م".repeat(71))).toMatchObject({ segments: 2, perSegment: 67 });
    expect(smsSegments("م".repeat(134))).toMatchObject({ segments: 2 });
    expect(smsSegments("م".repeat(135))).toMatchObject({ segments: 3 });
  });
});

describe("send window and schedule", () => {
  it("handles a day window and an overnight window", () => {
    expect(insideWindow("10:00", "09:00", "21:00")).toBe(true);
    expect(insideWindow("21:00", "09:00", "21:00")).toBe(false);
    expect(insideWindow("23:30", "20:00", "02:00")).toBe(true);
    expect(insideWindow("01:59", "20:00", "02:00")).toBe(true);
    expect(insideWindow("12:00", "20:00", "02:00")).toBe(false);
    expect(isOvernight("20:00", "02:00")).toBe(true);
    expect(isOvernight("09:00", "21:00")).toBe(false);
  });

  it("wants a future, unblocked moment", () => {
    const now = new Date(2026, 10, 10, 12, 0);

    expect(scheduleProblem("", now)).toBe("validation.required");
    expect(scheduleProblem("nope", now)).toBe("validation.dateInvalid");
    expect(scheduleProblem("2026-11-10T12:00", now)).toBe("validation.scheduleFuture");
    expect(scheduleProblem("2026-11-11T10:00", now, ["2026-11-11"])).toBe("validation.scheduleBlocked");
    expect(scheduleProblem("2026-11-12T10:00", now, ["2026-11-11"])).toBeNull();
  });
});

const SETTINGS: SettingsValues = {
  window_start: "09:00",
  window_end: "21:00",
  blocked_dates: ["2026-12-25"],
  freq_cap_count: "3",
  freq_cap_hours: "168",
  default_throttle_per_minute: "60",
  attribution_window_days: "7",
  consent_validity_months: "",
  cost_sms: "0.0300",
  cost_whatsapp: "",
  cost_email: "",
  cost_push: "",
  unsubscribe_url_template: "https://x.test/u/{token}",
  click_url_template: "",
  token_ttl_days: "90",
};

describe("settings", () => {
  it("checks times, ranges, money and {token}", () => {
    expect(settingsProblems(SETTINGS)).toEqual({});
    expect(settingsProblems({ ...SETTINGS, window_start: "25:00", freq_cap_count: "101", cost_email: "1.12345", unsubscribe_url_template: "https://x.test/u" })).toEqual({
      window_start: "validation.time",
      freq_cap_count: "validation.range",
      cost_email: "validation.money",
      unsubscribe_url_template: "validation.tokenMissing",
    });
    expect(settingsProblems({ ...SETTINGS, window_end: "09:00" }).window_end).toBe("validation.windowSame");
    expect(settingsProblems({ ...SETTINGS, blocked_dates: ["2026-02-30"] }).blocked_dates).toBe("validation.dateInvalid");
  });

  it("sends only what changed", () => {
    expect(settingsBody(SETTINGS, SETTINGS)).toEqual({});
    expect(settingsBody({ ...SETTINGS, freq_cap_count: "5", cost_whatsapp: "0.01", blocked_dates: ["2026-12-25", "2026-01-01"] }, SETTINGS)).toEqual({
      freq_cap_count: 5,
      channel_costs: { whatsapp: "0.01" },
      blocked_dates: ["2026-01-01", "2026-12-25"],
    });
  });
});

describe("templates", () => {
  it("makes a hidden code from the name", () => {
    expect(templateCode("Eid Offer!", "AB12")).toBe("eid-offer-ab12");
    expect(templateCode("عرض العيد", "Z9")).toBe("tpl-z9");
    expect(templateCode("Eid Offer", "AB12")).toMatch(/^[a-z0-9_.-]{2,60}$/);
  });

  it("needs a body and the opt-out link for marketing (not push)", () => {
    expect(templateProblems({ ...EMPTY_TEMPLATE, name: "x" })).toMatchObject({ name: "validation.name", body_ar: "validation.bodyRequired" });
    expect(templateProblems({ ...EMPTY_TEMPLATE, name: "Eid", body_ar: "Hello" }).body_ar).toBe("validation.optOut");
    expect(templateProblems({ ...EMPTY_TEMPLATE, name: "Eid", channel: "push", body_ar: "Hello" })).toEqual({});
    expect(templateProblems({ ...EMPTY_TEMPLATE, name: "Eid", message_class: "transactional", body_ar: "Hello" })).toEqual({});
    expect(templateProblems({ ...EMPTY_TEMPLATE, name: "Eid", body_en: "Hi {{points}} {{unsubscribe_url}}" }).body_en).toBe("validation.unknownVariable");
  });

  it("builds create and patch bodies", () => {
    const values = { ...EMPTY_TEMPLATE, name: " Eid ", body_ar: "مرحبا {{unsubscribe_url}}", subject_ar: "s" };

    expect(templateCreateBody(values, "eid-x")).toEqual({ code: "eid-x", name: "Eid", channel: "sms", message_class: "marketing", body_ar: "مرحبا {{unsubscribe_url}}" });
    expect(templateCreateBody({ ...values, channel: "email" }, "eid-x")).toMatchObject({ subject_ar: "s" });
    expect(templatePatch({ ...values, is_active: false }, values)).toEqual({ is_active: false });
  });
});

describe("consents", () => {
  const now = new Date("2026-11-10T00:00:00Z");

  it("reads rows, a channel map, or nothing — every channel gets a line", () => {
    const rows = readConsents([{ channel: "sms", status: "granted", source: "pos", created_at: "2026-01-01" }, { channel: "email", status: "withdrawn" }], now);

    expect(rows.map((row) => [row.channel, row.status, row.valid])).toEqual([
      ["sms", "granted", true],
      ["whatsapp", "none", false],
      ["email", "withdrawn", false],
      ["push", "none", false],
    ]);
    expect(readConsents({ channels: { whatsapp: { status: "granted", expires_at: "2026-01-01" } } }, now)[1]).toMatchObject({ status: "granted", valid: false });
    expect(readConsents(null, now).every((row) => row.status === "none")).toBe(true);
  });

  it("checks and builds the record body", () => {
    expect(consentProblems({ channels: [], source: "staff", consent_text: "", expires_at: "2026-01-01", reason: "" }, "2026-11-10")).toEqual({ channels: "validation.channels", expires_at: "validation.dateFuture" });
    expect(consentBody("c1", { channels: ["sms"], source: "pos", consent_text: " ok ", expires_at: "", reason: "" })).toEqual({ customer_id: "c1", channels: ["sms"], source: "pos", status: "granted", consent_text: "ok" });
  });
});

describe("suppressions", () => {
  it("checks the identifier by type", () => {
    expect(suppressionProblems({ ...EMPTY_SUPPRESSION, identifier_value: "12" }, "2026-11-10").identifier_value).toBe("validation.identifier");
    expect(suppressionProblems({ ...EMPTY_SUPPRESSION, identifier_type: "email", identifier_value: "nope" }, "2026-11-10").identifier_value).toBe("validation.email");
    expect(suppressionProblems({ ...EMPTY_SUPPRESSION, identifier_type: "customer" }, "2026-11-10").identifier_value).toBe("validation.customer");
    expect(suppressionProblems({ ...EMPTY_SUPPRESSION, identifier_value: "+962 79 000 0000" }, "2026-11-10")).toEqual({});
  });

  it("cleans the phone and drops empty fields", () => {
    expect(suppressionBody({ ...EMPTY_SUPPRESSION, identifier_value: " +962 79-000 " })).toEqual({ identifier_type: "phone", identifier_value: "+96279000", channel: "all", reason: "manual" });
  });

  it("counts CSV rows with or without a header", () => {
    expect(csvRowCount("identifier_type,identifier_value\nphone,1\n\nemail,a@b.c\n")).toEqual({ rows: 2, hasHeader: true });
    expect(csvRowCount("phone,1")).toEqual({ rows: 1, hasHeader: false });
    expect(csvRowCount("  ")).toEqual({ rows: 0, hasHeader: false });
  });

  it("wants a 10–300 character reason to lift", () => {
    expect(liftReasonProblem("short")).toBe("validation.liftReason");
    expect(liftReasonProblem("customer asked again")).toBeNull();
  });
});

describe("campaigns", () => {
  const draft = { ...EMPTY_CAMPAIGN, name: "Eid", template_id: "t1", segment_id: "s1" };

  it("checks the draft", () => {
    expect(campaignProblems(draft)).toEqual({});
    expect(campaignProblems({ ...draft, segment_id: "", fallback_channel: "sms", control_group_pct: "60", link_url: "ftp://x", budget_limit: "1.23456" })).toEqual({
      segment_id: "validation.segment",
      fallback_channel: "validation.fallbackSame",
      control_group_pct: "validation.range",
      link_url: "validation.url",
      budget_limit: "validation.money",
    });
    expect(campaignProblems({ ...draft, audience_type: "loyalty_expiry", days: "0" }).days).toBe("validation.range");
    expect(campaignProblems({ ...draft, audience_type: "occasion", days: "0" }).days).toBeUndefined();
  });

  it("builds the audience config", () => {
    expect(audienceConfig(draft)).toEqual({ segment_id: "s1" });
    expect(audienceConfig({ ...draft, audience_type: "occasion", occasion_type: "anniversary", days: "3" })).toEqual({ occasion_type: "anniversary", days: 3 });
    expect(audienceConfig({ ...draft, audience_type: "all_consented" })).toBeUndefined();
  });

  it("builds the body and the patch", () => {
    expect(campaignBody({ ...draft, control_group_pct: "10", budget_limit: "50" })).toEqual({
      name: "Eid",
      channel: "sms",
      audience_type: "segment",
      template_id: "t1",
      send_window_policy: "defer",
      audience_config: { segment_id: "s1" },
      control_group_pct: 10,
      budget_limit: "50",
    });
    expect(campaignPatch({ ...draft, name: "Eid 2", coupon_code: "" }, { ...draft, coupon_code: "OLD" })).toEqual({ name: "Eid 2", coupon_code: null });
  });

  it("knows what each state allows", () => {
    expect(campaignActions("draft")).toMatchObject({ edit: true, remove: true, launch: true, pause: false, cancel: false });
    expect(campaignActions("running")).toMatchObject({ edit: false, launch: false, pause: true, cancel: true });
    expect(campaignActions("paused")).toMatchObject({ resume: true, cancel: true });
    expect(campaignActions("completed")).toEqual({ edit: false, remove: false, launch: false, schedule: false, pause: false, resume: false, cancel: false });
  });

  it("estimates cost by segments for SMS only", () => {
    expect(estimateCost("sms", 100, 2, "0.03")).toBe("6.0000");
    expect(estimateCost("email", 100, 2, "0.01")).toBe("1.0000");
    expect(estimateCost("sms", 1, 1, "x")).toBeNull();
  });

  it("reads exclusions as a map or a list", () => {
    expect(exclusionsOf({ suppressed_no_consent: 3 })).toEqual([{ reason: "suppressed_no_consent", count: 3 }]);
    expect(exclusionsOf([{ reason: "suppressed_blocklist", count: "2" }])).toEqual([{ reason: "suppressed_blocklist", count: 2 }]);
    expect(exclusionsOf(undefined)).toEqual([]);
  });
});

describe("automations", () => {
  const values = { ...EMPTY_AUTOMATION, name: "Birthday", template_id: "t1", days_before: "3" };

  it("checks the trigger settings", () => {
    expect(automationProblems(values)).toEqual({});
    expect(automationProblems({ ...values, days_before: "61" }).days_before).toBe("validation.range");
    expect(automationProblems({ ...values, trigger_type: "lapsed", inactive_days: "6" }).inactive_days).toBe("validation.range");
    expect(automationProblems({ ...values, delay_minutes: "43201" }).delay_minutes).toBe("validation.range");
  });

  it("creates with trigger and channel, edits without them", () => {
    expect(automationBody(values)).toEqual({ trigger_type: "birthday", channel: "sms", name: "Birthday", template_id: "t1", trigger_config: { days_before: 3 } });
    expect(automationBody({ ...values, cooldown_days: "30" }, values)).toEqual({ cooldown_days: 30 });
    expect(automationBody({ ...values, coupon_code: "" }, { ...values, coupon_code: "B" })).toEqual({ coupon_code: null });
  });
});

describe("providers", () => {
  it("checks code, secret length and JSON config", () => {
    expect(providerProblems({ ...EMPTY_PROVIDER, provider_code: "Bad Code", display_name: "SMS Co", webhook_secret: "short", config: "[1]" }, true)).toEqual({
      provider_code: "validation.providerCode",
      webhook_secret: "validation.secret",
      config: "validation.json",
    });
    expect(parseConfig("")).toEqual({});
    expect(parseConfig('{"a":1}')).toEqual({ a: 1 });
  });

  it("never sends an empty secret on edit", () => {
    const before = { ...EMPTY_PROVIDER, provider_code: "log", display_name: "Log" };

    expect(providerBody(before, before)).toEqual({});
    expect(providerBody({ ...before, credentials: "k" }, before)).toEqual({ credentials: "k" });
    expect(providerBody(before)).toEqual({ channel: "sms", provider_code: "log", display_name: "Log" });
  });
});

describe("small helpers", () => {
  it("money, ranges, months, meters", () => {
    expect(isMoney("12.3456")).toBe(true);
    expect(isMoney("12.34567")).toBe(false);
    expect(intIn("7", 1, 90)).toBe(7);
    expect(intIn("7.5", 1, 90)).toBeNull();
    expect(monthRange("2026-02")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthRange("2028-02").to).toBe("2028-02-29");
    expect(usedPercent("50", "200")).toBe(25);
    expect(usedPercent("500", "200")).toBe(100);
    expect(usedPercent(null, "0")).toBe(0);
  });
});
