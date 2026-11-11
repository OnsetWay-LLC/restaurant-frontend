import { describe, expect, it } from "vitest";

import { DEFAULT_PRINTER_SETTINGS, applyPaper, clampCopies, directSupport, loadPrinterSettings, networkProblem, normalizePrinterSettings, paperCss, savePrinterSettings } from "./device-printer";

const memory = () => {
  const box = new Map<string, string>();

  return { getItem: (key: string) => box.get(key) ?? null, setItem: (key: string, value: string) => void box.set(key, value), box };
};

describe("paper size → print CSS", () => {
  it("fits thermal rolls to their print area", () => {
    expect(paperCss("80mm")).toContain("@page{size:80mm 297mm;margin:2mm 4mm}");
    expect(paperCss("80mm")).toContain("width:72mm");
    expect(paperCss("58mm")).toContain("size:58mm 297mm");
    expect(paperCss("58mm")).toContain("width:48mm");
    expect(paperCss("58mm")).toContain("font-size:10px");
  });

  it("uses the full sheet for A4 / A5", () => {
    expect(paperCss("A4")).toContain("@page{size:A4;margin:12mm}");
    expect(paperCss("A5")).toContain("@page{size:A5;margin:10mm}");
    expect(paperCss("A4")).toContain("max-width:none");
  });

  it("adds the CSS last in <head> and repeats the body per copy", () => {
    const html = "<html><head><style>body{max-width:80mm}</style></head><body><h1>Hi</h1></body></html>";
    const one = applyPaper(html, { paper: "58mm", copies: 1 });

    expect(one.indexOf("data-ow-paper")).toBeGreaterThan(one.indexOf("max-width:80mm"));
    expect(one.match(/<h1>/g)).toHaveLength(1);

    const three = applyPaper(html, { paper: "80mm", copies: 3 });

    expect(three.match(/class="ow-copy"/g)).toHaveLength(3);
    expect(three.match(/<h1>/g)).toHaveLength(3);
  });

  it("works on a page without <head>", () => {
    expect(applyPaper("<p>x</p>", { paper: "A4", copies: 1 }).startsWith("<style data-ow-paper>")).toBe(true);
  });
});

describe("device printer settings storage", () => {
  it("saves and loads the choice", () => {
    const store = memory();

    expect(savePrinterSettings("k", { ...DEFAULT_PRINTER_SETTINGS, connection: "network", host: "10.0.0.5", port: "9100", paper: "58mm", copies: 2, autoPrint: true }, store)).toBe(true);
    expect(loadPrinterSettings("k", store)).toEqual({ connection: "network", host: "10.0.0.5", port: "9100", paper: "58mm", copies: 2, autoPrint: true });
  });

  it("falls back to defaults on bad or missing data", () => {
    const store = memory();

    store.setItem("k", "{not json");
    expect(loadPrinterSettings("k", store)).toEqual(DEFAULT_PRINTER_SETTINGS);
    expect(loadPrinterSettings("missing", null)).toEqual(DEFAULT_PRINTER_SETTINGS);
    expect(normalizePrinterSettings({ connection: "fax", paper: "B5", copies: 99, port: "abc" })).toEqual({ ...DEFAULT_PRINTER_SETTINGS, copies: 5 });
  });

  it("survives a storage that throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };

    expect(loadPrinterSettings("k", broken)).toEqual(DEFAULT_PRINTER_SETTINGS);
    expect(savePrinterSettings("k", DEFAULT_PRINTER_SETTINGS, broken)).toBe(false);
  });

  it("checks copies, network address and direct support", () => {
    expect(clampCopies(0)).toBe(1);
    expect(clampCopies("3")).toBe(3);
    expect(networkProblem({ host: "", port: "9100" })).toBe("host");
    expect(networkProblem({ host: "192.168.1.9", port: "70000" })).toBe("port");
    expect(networkProblem({ host: "printer.local", port: "9100" })).toBeNull();
    expect(directSupport("bluetooth", {})).toBe(false);
    expect(directSupport("usb", { usb: {} })).toBe(true);
    expect(directSupport("system", {})).toBe(true);
  });
});
