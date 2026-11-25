import {
  describe,
  expect,
  it,
} from "vitest";

import {
  trackerBlock,
} from "./print";

import {
  publicOrigin,
  trackerUrl,
} from "./tracker-link";

describe("pager link on the receipt", () => {
  it("uses the configured public origin without a trailing slash", () => {
    expect(publicOrigin("http://192.168.1.20:5173/")).toBe("http://192.168.1.20:5173");
  });

  it("builds the guest tracker page for a token", () => {
    expect(trackerUrl("abc_DEF-123", "https://r.example")).toBe("https://r.example/apps/customer/o/abc_DEF-123");
    expect(trackerUrl("a b", "https://r.example")).toBe("https://r.example/apps/customer/o/a%20b");
  });

  it("prints nothing without a token", () => {
    expect(trackerUrl(null, "https://r.example")).toBeNull();
    expect(trackerUrl("  ", "https://r.example")).toBeNull();
  });
});

describe("receipt tracker block", () => {
  it("prints the label and the QR path, escaped", () => {
    const html = trackerBlock({ url: "https://r.example/apps/customer/o/x", label: "Track <yours>", qr: { size: 21, path: "M0 0h1v1H0z" } });

    expect(html).toContain("Track &lt;yours&gt;");
    expect(html).toContain('d="M0 0h1v1H0z"');
    expect(html).toContain('viewBox="-2 -2 25 25"');
  });

  it("prints nothing without a tracker", () => {
    expect(trackerBlock(undefined)).toBe("");
  });
});
