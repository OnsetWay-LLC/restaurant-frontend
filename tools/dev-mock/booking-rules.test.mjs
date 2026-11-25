import { describe, expect, it } from "vitest";

import { enrichAvailability, recordBookingSettings, recordBranchCode } from "./booking-rules.mjs";

describe("table booking rules on the booking link", () => {
  it("learns the owner's limits and adds them to the availability reply", () => {
    const state = {};
    const reply = { branch_code: "BR_X", slots: [] };

    expect(enrichAvailability(state, "BR_X", reply)).toBeNull();

    recordBookingSettings(state, "b-1", { branch_id: "b-1", enabled: true, max_party_size: 12, advance_days: 30, min_notice_minutes: 60 }, undefined);
    expect(enrichAvailability(state, "BR_X", reply)).toBeNull(); // the code isn't known yet

    recordBranchCode(state, { branch: { id: "b-1", code: "BR_X" } });
    expect(enrichAvailability(state, "BR_X", reply)).toEqual({ branch_code: "BR_X", slots: [], max_party_size: 12, advance_days: 30, min_notice_minutes: 60 });

    // a save changes them; the server's own fields win
    recordBookingSettings(state, "b-1", {}, { max_party_size: 8 });
    expect(enrichAvailability(state, "BR_X", { data: { ...reply, advance_days: 5 } }).data).toMatchObject({ max_party_size: 8, advance_days: 5 });
  });
});

describe("the branch's WhatsApp booking message", async () => {
  const { messageReply, saveMessage } = await import("./booking-rules.mjs");

  it("empty until saved; saved per branch; checked", () => {
    const state = {};

    expect(messageReply(state, "b-1").data).toMatchObject({ template: "", language: null });
    expect(saveMessage(state, "b-1", { template: "  مرحبًا {name}  ", language: "ar" }, "T").data).toMatchObject({ template: "مرحبًا {name}", language: "ar", updated_at: "T" });
    expect(messageReply(state, "b-2").data.template).toBe("");
    expect(saveMessage(state, "b-1", { template: 5 }, "T").status).toBe(422);
    expect(saveMessage(state, "b-1", { template: "x".repeat(1001) }, "T").status).toBe(422);
    expect(messageReply(state, "").status).toBe(422);
  });
});
