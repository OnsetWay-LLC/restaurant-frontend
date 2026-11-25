import {
  describe,
  expect,
  it,
} from "vitest";

import {
  buzz,
  isFinal,
  nextPollMs,
  pickupOf,
  readSubmitReply,
  shouldAlert,
  stageIndex,
  stageLabelKey,
  trackerLineKey,
  trackerPickup,
  trackerStageLabelKey,
  trackerTone,
} from "./order-progress-logic";

describe("pager stages", () => {
  it("maps each status to its stage", () => {
    expect(stageIndex("sent")).toBe(0);
    expect(stageIndex("confirmed")).toBe(0);
    expect(stageIndex("in_kitchen")).toBe(1);
    expect(stageIndex("ready")).toBe(2);
    expect(stageIndex("completed")).toBe(3);
    expect(stageIndex("cancelled")).toBe(-1);
  });

  it("says 'with the waiter' only before the order is confirmed", () => {
    expect(stageLabelKey("received", "sent")).toBe("tracker.stage.sent");
    expect(stageLabelKey("received", "confirmed")).toBe("tracker.stage.received");
    expect(stageLabelKey("kitchen", "sent")).toBe("tracker.stage.kitchen");
  });

  it("stops asking once completed or cancelled", () => {
    expect(isFinal("completed")).toBe(true);
    expect(isFinal("cancelled")).toBe(true);
    expect(nextPollMs({ status: "completed", poll_after_seconds: 5 })).toBeNull();
    expect(nextPollMs({ status: "ready", poll_after_seconds: 10 })).toBe(10_000);
  });

  it("never asks sooner than 3 s, 5 s when the server says nothing", () => {
    expect(nextPollMs({ status: "in_kitchen", poll_after_seconds: 1 })).toBe(3000);
    expect(nextPollMs({ status: "in_kitchen", poll_after_seconds: 0 })).toBe(5000);
    expect(nextPollMs({ status: "confirmed" })).toBe(5000);
  });
});

describe("ring once", () => {
  it("alerts the first time the order is ready", () => {
    expect(shouldAlert(false, { status: "ready" })).toBe(true);
    expect(shouldAlert(false, { status: "in_kitchen", vibrate: true })).toBe(true);
  });

  it("stays quiet after the first alert, before ready, and when cancelled", () => {
    expect(shouldAlert(true, { status: "ready", vibrate: true })).toBe(false);
    expect(shouldAlert(false, { status: "in_kitchen" })).toBe(false);
    expect(shouldAlert(false, { status: "cancelled", vibrate: true })).toBe(false);
    expect(shouldAlert(false, null)).toBe(false);
  });

  it("buzzes where the phone can and skips quietly where it can't", () => {
    const calls: number[][] = [];

    expect(buzz([100], { vibrate: (pattern) => (calls.push(pattern), true) })).toBe(true);
    expect(calls).toEqual([[100]]);
    expect(buzz([100], {})).toBe(false);
    expect(buzz([100], { vibrate: () => { throw new Error("no"); } })).toBe(false);
  });
});

describe("pickup and submit reply", () => {
  it("reads who brings the order, with a fallback", () => {
    expect(pickupOf("table")).toBe("table");
    expect(pickupOf(undefined)).toBe("counter");
    expect(pickupOf("drone", "table")).toBe("table");
  });

  it("reads a tracker token and number when the server sends them", () => {
    expect(readSubmitReply({ tracker_token: "tok_12345678", order_no: "A-12" })).toEqual({ trackerToken: "tok_12345678", orderNo: "A-12" });
    expect(readSubmitReply({ order: { tracker_token: "tok_abcdefgh", daily_no: 7 } })).toEqual({ trackerToken: "tok_abcdefgh", orderNo: "7" });
  });

  it("gives nothing for today's reply (no token) or a bad token", () => {
    expect(readSubmitReply({ status: "pending" })).toEqual({ trackerToken: null, orderNo: null });
    expect(readSubmitReply(undefined)).toEqual({ trackerToken: null, orderNo: null });
    expect(readSubmitReply({ tracker_token: "bad token!" }).trackerToken).toBeNull();
  });
});

describe("tracker card (kiosk / takeaway)", () => {
  it("collects at the counter unless the server says table", () => {
    expect(trackerPickup({})).toBe("counter");
    expect(trackerPickup({ pickup: "table" })).toBe("table");
    expect(trackerPickup({ pickup: "drone" })).toBe("counter");
  });

  it("names the steps for a pickup order", () => {
    expect(trackerStageLabelKey("received", "counter")).toBe("tracker.stage.orderReceived");
    expect(trackerStageLabelKey("kitchen", "counter")).toBe("tracker.stage.kitchen");
    expect(trackerStageLabelKey("ready", "counter")).toBe("tracker.stage.ready");
    expect(trackerStageLabelKey("done", "counter")).toBe("tracker.stage.pickedUp");
    expect(trackerStageLabelKey("done", "table")).toBe("tracker.stage.done");
  });

  it("says where the order is, with the pickup wording when ready", () => {
    expect(trackerLineKey("confirmed", "counter")).toBe("tracker.line.received");
    expect(trackerLineKey("in_kitchen", "counter")).toBe("tracker.line.kitchen");
    expect(trackerLineKey("ready", "counter")).toBe("tracker.line.readyCounter");
    expect(trackerLineKey("ready", "table")).toBe("tracker.line.ready");
    expect(trackerLineKey("completed", "counter")).toBe("tracker.line.pickedUp");
    expect(trackerLineKey("completed", "table")).toBe("tracker.line.served");
    expect(trackerLineKey("cancelled", "counter")).toBe("tracker.line.cancelled");
  });

  it("tones the line", () => {
    expect(trackerTone("in_kitchen")).toBe("active");
    expect(trackerTone("completed")).toBe("done");
    expect(trackerTone("cancelled")).toBe("stopped");
  });
});
