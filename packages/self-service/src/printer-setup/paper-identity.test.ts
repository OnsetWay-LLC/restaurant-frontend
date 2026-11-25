import { describe, expect, it } from "vitest";

import { identityFrom } from "./setup.api";

describe("paper identity from the menu branding", () => {
  const version = { logo_url: "/uploads/menu-branding/logo.png", texts: { name: { ar: "مطعم الريف", en: "Al Reef" } }, contact: { phone: "0791234567", address: { ar: "عمّان", en: "Amman" } } };

  it("takes the published look in the paper's language", () => {
    expect(identityFrom({ published: version, draft: null }, "en")).toEqual({ logoUrl: "/uploads/menu-branding/logo.png", name: "Al Reef", address: "Amman", phone: "0791234567" });
    expect(identityFrom({ data: { published: version } }, "fr")).toMatchObject({ name: "مطعم الريف" });
  });

  it("falls back to the draft, and to null when nothing is set", () => {
    expect(identityFrom({ published: null, draft: { texts: { name: { ar: "س" } } } }, "ar")).toMatchObject({ name: "س", logoUrl: null });
    expect(identityFrom({ published: { texts: {}, contact: {} } }, "ar")).toBeNull();
    expect(identityFrom(null, "ar")).toBeNull();
  });
});
