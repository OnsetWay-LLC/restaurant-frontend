import { describe, expect, it } from "vitest";

import { joinAddress, printerProblems, printersFrom, splitAddress } from "./printers-logic";
import { printerRequest } from "./printers.api";

describe("printers", () => {
  it("reads the list in any wrapper and skips rows without id", () => {
    expect(printersFrom({ items: [{ id: "p1", name: "Grill", address: "10.0.0.2:9100" }, { name: "x" }] })).toEqual([{ id: "p1", name: "Grill", provider_key: "mock", address: "10.0.0.2:9100", device_id: null, is_active: true, purpose: "kitchen_tickets", connection_type: "network", paper_width: "80mm", copies: 1, is_default_for_purpose: false, layout_configured: null }]);
    expect(printersFrom(null)).toEqual([]);
  });

  it("splits and joins IP:port", () => {
    expect(splitAddress("192.168.1.50:9100")).toEqual({ host: "192.168.1.50", port: "9100" });
    expect(splitAddress("printer.local")).toEqual({ host: "printer.local", port: "" });
    expect(splitAddress(null)).toEqual({ host: "", port: "" });
    expect(joinAddress(" 10.0.0.9 ", "9100")).toBe("10.0.0.9:9100");
    expect(joinAddress("10.0.0.9", "")).toBe("10.0.0.9");
    expect(joinAddress("", "9100")).toBeNull();
  });

  it("checks name, host and port", () => {
    expect(printerProblems({ name: "Bar", host: "10.0.0.2", port: "9100" })).toEqual({});
    expect(printerProblems({ name: "B", host: "bad host", port: "99999" })).toEqual({ name: true, host: true, port: true });
    expect(printerProblems({ name: "Bar", host: "", port: "9100" })).toEqual({});
    expect(joinAddress("", "9100")).toBeNull();
  });
});

describe("purpose, connection, paper (2026-11-15)", () => {
  it("reads the new fields with defaults for old printers", () => {
    const [old, usb] = printersFrom([{ id: "1", name: "Grill" }, { id: "2", name: "Bar", connection_type: "usb", device_id: "USB001", purpose: "customer_receipts", paper_width: "58mm", copies: 2, is_default_for_purpose: true }]);

    expect(old).toMatchObject({ purpose: "kitchen_tickets", connection_type: "network", paper_width: "80mm", copies: 1, is_default_for_purpose: false });
    expect(usb).toMatchObject({ purpose: "customer_receipts", connection_type: "usb", device_id: "USB001", paper_width: "58mm", copies: 2, is_default_for_purpose: true });
  });

  it("network needs an address, USB / Bluetooth need the device id", () => {
    expect(printerProblems({ name: "Bar", host: "", port: "9100", connection: "network" })).toEqual({ hostRequired: true });
    expect(printerProblems({ name: "Bar", host: "", port: "", connection: "usb", deviceId: "" })).toEqual({ device: true });
    expect(printerProblems({ name: "Bar", host: "", port: "", connection: "usb", deviceId: "USB001" })).toEqual({ device: true });
    expect(printerProblems({ name: "Bar", host: "", port: "", connection: "bluetooth", deviceId: "11111111-2222-4333-8444-555555555555" })).toEqual({});
  });

  it("sends the address for network and the device id otherwise", () => {
    const base = { name: "Bar", address: "10.0.0.2:9100", device_id: "USB001", purpose: "kitchen_tickets", paper_width: "80mm", copies: 1, is_default_for_purpose: true } as const;

    expect(printerRequest({ ...base, connection_type: "network" }, "b1")).toEqual({ branch_id: "b1", name: "Bar", purpose: "kitchen_tickets", connection_type: "network", paper_width: "80mm", copies: 1, is_default_for_purpose: true, address: "10.0.0.2:9100" });
    expect(printerRequest({ ...base, connection_type: "usb" })).not.toHaveProperty("address");
    expect(printerRequest({ ...base, connection_type: "usb" })).toHaveProperty("device_id", "USB001");
    // the server refuses is_active on create; a PATCH may send it
    expect(printerRequest({ ...base, connection_type: "network", is_active: true }, "b1")).not.toHaveProperty("is_active");
    expect(printerRequest({ ...base, connection_type: "network", is_active: false })).toHaveProperty("is_active", false);
  });
});
