import { describe, expect, it } from "vitest";

import { normalizeLayout } from "@onsetway/ui";

import { deviceSettingsFrom } from "./printers.api";
import {
  assignmentsBody,
  assignmentsFrom,
  changePurpose,
  createdId,
  draftKey,
  emptyDraft,
  kioskConflicts,
  parseDraft,
  printerBody,
  reachableIndex,
  startingDraft,
  stationChanges,
  stationSettingsFrom,
  stepComplete,
  stepMarks,
  stepsFor,
  stepTwoBody,
  type SetupDraft,
} from "./setup-logic";

const filled = (purpose: Parameters<typeof emptyDraft>[0] = "kiosk_receipts"): SetupDraft => ({
  ...emptyDraft(purpose, "b1"),
  printer: { name: "Kiosk printer", branchId: "b1", connection: "network", host: "192.168.1.60", port: "9100", deviceId: "", isDefault: true, isActive: true },
});

describe("steps", () => {
  it("skips 'who uses it' for reports and labels", () => {
    expect(stepsFor("kiosk_receipts")).toEqual(["purpose", "printer", "users", "paper", "content", "texts", "review"]);
    expect(stepsFor("reports")).not.toContain("users");
    expect(stepsFor("labels")).not.toContain("users");
  });

  it("starts on step 2 when the purpose is given, with every element on", () => {
    const draft = emptyDraft("kiosk_receipts", "b1");

    expect(draft.step).toBe("printer");
    expect(Object.values(draft.layout.elements).every(Boolean)).toBe(true);
    expect(emptyDraft(null, "b1").step).toBe("purpose");
  });

  it("checks each step", () => {
    const draft = filled();

    expect(stepComplete(emptyDraft(null, "b1"), "purpose")).toBe(false);
    expect(stepComplete(draft, "printer")).toBe(true);
    expect(stepComplete({ ...draft, printer: { ...draft.printer, host: "" } }, "printer")).toBe(false);
    expect(stepComplete({ ...draft, printer: { ...draft.printer, port: "" } }, "printer")).toBe(false);
    expect(stepComplete({ ...draft, printer: { ...draft.printer, connection: "usb", deviceId: "" } }, "printer")).toBe(false);
    expect(stepComplete({ ...draft, printer: { ...draft.printer, branchId: "" } }, "printer")).toBe(false);
    expect(stepComplete({ ...draft, assignments: { kiosk_scope: "selected", kiosk_device_ids: [], terminal_ids: [] } }, "users")).toBe(false);
    expect(stepComplete({ ...draft, assignments: { kiosk_scope: "selected", kiosk_device_ids: ["k1"], terminal_ids: [] } }, "users")).toBe(true);
  });

  it("goes past the printer step only once it is saved", () => {
    const draft = filled();
    const steps = stepsFor(draft.purpose);

    expect(reachableIndex(draft, steps)).toBe(1);
    expect(reachableIndex({ ...draft, printerId: "p1" }, steps)).toBe(steps.length - 1);
    expect(stepMarks({ ...draft, printerId: "p1", step: "paper" }, steps, "paper")).toMatchObject({ purpose: "done", printer: "done", users: "done", review: undefined });
  });
});

describe("request bodies", () => {
  it("sends paper and copies from the layout; step 2 leaves the default mark for the end", () => {
    const draft = { ...filled(), layout: { ...filled().layout, paper: "58mm" as const, copies: 2 } };

    expect(printerBody(draft, { activate: true })).toEqual({ name: "Kiosk printer", address: "192.168.1.60:9100", device_id: null, purpose: "kiosk_receipts", connection_type: "network", paper_width: "58mm", copies: 2, is_default_for_purpose: true, is_active: true });
    expect(stepTwoBody(draft).is_default_for_purpose).toBe(false);
    expect(printerBody({ ...draft, printer: { ...draft.printer, connection: "usb", deviceId: " USB001 " } })).toMatchObject({ address: null, device_id: "USB001" });
  });

  it("sends only the assignments of the purpose", () => {
    const draft = { ...filled(), assignments: { kiosk_scope: "selected" as const, kiosk_device_ids: ["k1", "k1", "k2"], terminal_ids: ["t1"] } };

    expect(assignmentsBody(draft)).toEqual({ kiosk_scope: "selected", kiosk_device_ids: ["k1", "k2"], terminal_ids: [] });
    expect(assignmentsBody({ ...draft, purpose: "customer_receipts" })).toEqual({ kiosk_scope: "all", kiosk_device_ids: [], terminal_ids: ["t1"] });
    expect(assignmentsFrom({ kiosk_scope: "weird", kiosk_device_ids: ["a", 3], terminal_ids: null })).toEqual({ kiosk_scope: "all", kiosk_device_ids: ["a"], terminal_ids: [] });
  });

  it("changes only the stations that move, keeping their other settings", () => {
    const stations = stationSettingsFrom({
      items: [
        { station_id: "s1", station_name: "Grill", settings: { target_prep_seconds: 600, warn_pct: 70, printer_id: null } },
        { station_id: "s2", station_name: "Bar", settings: { printer_id: "p1", fallback_printer_id: "p9" } },
        { station_id: "s3", station_name: "Cold", settings: { printer_id: "p2" } },
      ],
    });

    expect(stationChanges(stations, "p1", ["s1", "s2"])).toEqual([{ stationId: "s1", body: { target_prep_seconds: 600, warn_pct: 70, critical_pct: null, rush_threshold: null, printer_id: "p1", fallback_printer_id: null } }]);
    expect(stationChanges(stations, "p1", ["s3"]).map((change) => [change.stationId, change.body.printer_id, change.body.fallback_printer_id])).toEqual([
      ["s2", null, "p9"],
      ["s3", "p1", null],
    ]);
  });

  it("finds kiosks served by another kiosk printer", () => {
    expect(kioskConflicts([{ name: "Old", assignments: { kiosk_scope: "selected", kiosk_device_ids: ["k2"], terminal_ids: [] } }], ["k1", "k2"])).toEqual({ k2: "Old" });
    expect(kioskConflicts([{ name: "All", assignments: { kiosk_scope: "all", kiosk_device_ids: [], terminal_ids: [] } }], ["k1"])).toEqual({ k1: "All" });
  });

  it("reads the created id and the device settings", () => {
    expect(createdId({ id: "p1" })).toBe("p1");
    expect(createdId({ data: { id: "p2" } })).toBe("p2");
    expect(createdId(null)).toBeNull();
    expect(deviceSettingsFrom({ allow_add_from_kds: false })).toEqual({ allow_add_from_kds: false, allow_add_from_pos: true });
  });
});

describe("purpose change and draft", () => {
  it("keeps the paper when the purpose changes and turns the new elements on", () => {
    const draft = { ...filled("customer_receipts"), layout: { ...filled("customer_receipts").layout, paper: "58mm" as const, elements: { ...filled("customer_receipts").layout.elements, logo: false } } };
    const next = changePurpose(draft, "kitchen_tickets");

    expect(next.layout.document).toBe("kitchen_ticket");
    expect(next.layout.paper).toBe("58mm");
    expect(next.layout.elements.guests).toBe(true);
    expect(changePurpose(draft, "kiosk_receipts").layout.elements.logo).toBe(false);
  });

  it("restores a stored draft and drops junk", () => {
    const draft = { ...filled(), printerId: "p1", step: "content" as const };
    const back = parseDraft(JSON.stringify(draft));

    expect(back).not.toBeNull();
    expect(draftKey(back!)).toBe(draftKey(draft));
    expect(back!.step).toBe("content");
    expect(parseDraft("{bad")).toBeNull();
    expect(parseDraft(JSON.stringify({ version: 2 }))).toBeNull();
    expect(parseDraft(JSON.stringify({ ...draft, layout: { paper: "a4" } }))!.layout).toEqual(normalizeLayout("kiosk_receipt", { paper: "a4" }));
  });

  it("starts from the draft unless another paper or branch is asked for", () => {
    const saved = filled();

    expect(startingDraft(saved, null, "b1").restored).toBe(true);
    expect(startingDraft(saved, "labels", "b1")).toMatchObject({ restored: false, draft: { purpose: "labels" } });
    expect(startingDraft({ ...saved, printerId: "p1" }, "labels", "b1").restored).toBe(true);
    expect(startingDraft(saved, null, "b2").restored).toBe(false);
    expect(startingDraft(null, "kitchen_tickets", "b1", { stationIds: ["s1"] }).draft.stationIds).toEqual(["s1"]);
    expect(startingDraft(null, "kiosk_receipts", "b1", { kioskDeviceIds: ["k1"] }).draft.assignments).toEqual({ kiosk_scope: "selected", kiosk_device_ids: ["k1"], terminal_ids: [] });
  });
});

describe("printer address", () => {
  it("IPv4: four numbers 0-255; host names allowed", async () => {
    const { validHost } = await import("./printers");

    expect(validHost("192.168.1.50")).toBe(true);
    expect(validHost("1333.333.3.23")).toBe(false);
    expect(validHost("192.168.1")).toBe(false);
    expect(validHost("192.168.1.256")).toBe(false);
    expect(validHost("printer-1.local")).toBe(true);
    expect(validHost("bad host")).toBe(false);
    expect(validHost("-x.local")).toBe(false);
  });
});
