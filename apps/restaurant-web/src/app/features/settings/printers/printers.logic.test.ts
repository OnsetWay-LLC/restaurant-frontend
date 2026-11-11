import { describe, expect, it } from "vitest";

import { joinAddress, printerProblems, printersFrom, splitAddress } from "./printers-logic";

describe("printers", () => {
  it("reads the list in any wrapper and skips rows without id", () => {
    expect(printersFrom({ items: [{ id: "p1", name: "Grill", address: "10.0.0.2:9100" }, { name: "x" }] })).toEqual([{ id: "p1", name: "Grill", provider_key: "mock", address: "10.0.0.2:9100", is_active: true }]);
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
    expect(printerProblems({ name: "Bar", host: "", port: "9100" })).toEqual({ port: true });
  });
});
