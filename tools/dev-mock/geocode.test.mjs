import { describe, expect, it } from "vitest";

import { geocodeReply, readPlaces } from "./geocode.mjs";

describe("place name → position (zones tester)", () => {
  it("Nominatim rows → items: valid points, each place once, a short label", () => {
    const rows = [
      { lat: "31.9466123", lon: "35.8838456", display_name: "عبدون, عمان, لواء قصبة عمان, محافظة العاصمة, الأردن" },
      { lat: "31.94661", lon: "35.88384", display_name: "عبدون الشمالي, عمان" },
      { lat: "x", lon: "35", display_name: "bad" },
    ];

    expect(readPlaces(rows)).toEqual([{ label: "عبدون، عمان، لواء قصبة عمان", latitude: 31.946612, longitude: 35.883846 }]);
  });

  it("asks once per name (kept), Jordan by default, too short → 422, a failure → 502", async () => {
    const calls = [];
    const fetchImpl = async (href) => {
      calls.push(new URL(href));

      return { ok: true, json: async () => [{ lat: "31.99", lon: "35.83", display_name: "خلدا, عمان" }] };
    };
    let clock = 10_000;
    const now = () => (clock += 2000);

    expect((await geocodeReply("/api/v1/geo/geocode?q=%D8%AE%D9%84%D8%AF%D8%A7", { fetchImpl, now })).data.items[0]).toMatchObject({ latitude: 31.99, longitude: 35.83 });
    await geocodeReply("/api/v1/geo/geocode?q=%D8%AE%D9%84%D8%AF%D8%A7", { fetchImpl, now });
    expect(calls).toHaveLength(1);
    expect(calls[0].searchParams.get("countrycodes")).toBe("jo");
    expect((await geocodeReply("/api/v1/geo/geocode?q=x", { fetchImpl, now })).status).toBe(422);
    expect((await geocodeReply("/api/v1/geo/geocode?q=nowhere-at-all", { fetchImpl: async () => ({ ok: false }), now })).status).toBe(502);
  });
});
