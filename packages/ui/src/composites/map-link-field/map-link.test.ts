import { describe, expect, it } from "vitest";

import { googleMapsUrlOf, parseMapLink, samePoint } from "./map-link";

const PLACE =
  "https://www.google.com/maps/place/Shawerma+3A+SAJ+Alyasmeen/@31.9185776,35.8900813,17z/data=!3m1!4b1!4m6!3m5!1s0x151ca1a06d9e597d:0x1b6790cb2b6b6c93!8m2!3d31.9185731!4d35.8926562!16s%2Fg%2F11y9b5khsn?entry=tts";

const EMBED =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3384.1!2d35.89008127622664!3d31.91857762735919!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMzHCsDU1JzA2LjkiTiAzNcKwNTMnMjQuMyJF!5e0!3m2!1sen!2sjo!4v1700000000000";

describe("parseMapLink", () => {
  it("is empty for blank text", () => {
    expect(parseMapLink("   ")).toEqual({ kind: "empty" });
  });

  it("sends short links to the server", () => {
    expect(parseMapLink("https://maps.app.goo.gl/W5fAEfsakZpcBCyJ8")).toEqual({ kind: "short", url: "https://maps.app.goo.gl/W5fAEfsakZpcBCyJ8" });
    expect(parseMapLink("maps.app.goo.gl/W5fAEfsakZpcBCyJ8")).toEqual({ kind: "short", url: "https://maps.app.goo.gl/W5fAEfsakZpcBCyJ8" });
    expect(parseMapLink("Check this https://goo.gl/maps/abc123 ok")).toEqual({ kind: "short", url: "https://goo.gl/maps/abc123" });
  });

  it("prefers the place pin (!3d!4d) over the @ viewport", () => {
    expect(parseMapLink(PLACE)).toEqual({ kind: "point", latitude: 31.918573, longitude: 35.892656 });
  });

  it("reads the @ viewport when there is no pin", () => {
    expect(parseMapLink("https://www.google.com/maps/@31.9185,35.8900,17z")).toEqual({ kind: "point", latitude: 31.9185, longitude: 35.89 });
  });

  it("reads ?q=, ?ll= and query=", () => {
    expect(parseMapLink("https://maps.google.com/?q=31.9,35.8")).toEqual({ kind: "point", latitude: 31.9, longitude: 35.8 });
    expect(parseMapLink("https://maps.google.com/maps?ll=-33.8688,151.2093&z=12")).toEqual({ kind: "point", latitude: -33.8688, longitude: 151.2093 });
    expect(parseMapLink("https://www.google.com/maps/search/?api=1&query=31.95%2C35.91")).toEqual({ kind: "point", latitude: 31.95, longitude: 35.91 });
    expect(parseMapLink("https://www.google.jo/maps?q=31.95,+35.91")).toEqual({ kind: "point", latitude: 31.95, longitude: 35.91 });
  });

  it("takes the /dir/ destination, or asks when it has no numbers", () => {
    expect(parseMapLink("https://www.google.com/maps/dir/31.1,35.1/31.9185,35.89/@31.5,35.5,10z")).toEqual({ kind: "point", latitude: 31.9185, longitude: 35.89 });
    expect(parseMapLink("https://www.google.com/maps/dir/Amman/Irbid/@31.5,35.5,10z")).toEqual({ kind: "ambiguous" });
  });

  it("reads an iframe snippet or the embed URL (!2d = lng, !3d = lat)", () => {
    const expected = { kind: "point", latitude: 31.918578, longitude: 35.890081 };

    expect(parseMapLink(`<iframe src="${EMBED}" width="600" height="450" style="border:0;" allowfullscreen="" loading="lazy"></iframe>`)).toEqual(expected);
    expect(parseMapLink(EMBED)).toEqual(expected);
  });

  it("reads plain numbers, rounded to 6 decimals", () => {
    expect(parseMapLink("31.9185, 35.8900")).toEqual({ kind: "point", latitude: 31.9185, longitude: 35.89 });
    expect(parseMapLink("31.91857762735919 35.89008127622664")).toEqual({ kind: "point", latitude: 31.918578, longitude: 35.890081 });
    expect(parseMapLink("31.9185، 35.8900")).toEqual({ kind: "point", latitude: 31.9185, longitude: 35.89 });
  });

  it("refuses numbers out of range", () => {
    expect(parseMapLink("91, 35")).toEqual({ kind: "outOfRange" });
    expect(parseMapLink("31, 181")).toEqual({ kind: "outOfRange" });
  });

  it("says when a Google Maps link has no position", () => {
    expect(parseMapLink("https://www.google.com/maps/place/Amman")).toEqual({ kind: "noCoordinates" });
    expect(parseMapLink("https://www.google.com/maps/search/shawarma")).toEqual({ kind: "noCoordinates" });
  });

  it("refuses links that aren't Google Maps", () => {
    for (const text of ["https://evil.com/maps/@31.9,35.8,17z", "https://www.google.com/search?q=31.9,35.8", "https://google.com.evil.com/maps/@31.9,35.8,17z", "hello world", "https://goo.gl/abc"]) {
      expect(parseMapLink(text)).toEqual({ kind: "invalid" });
    }
  });
});

describe("helpers", () => {
  it("builds a verify link and compares points", () => {
    expect(googleMapsUrlOf({ latitude: 31.918578, longitude: 35.890081 })).toBe("https://www.google.com/maps/search/?api=1&query=31.918578,35.890081");
    expect(samePoint({ latitude: 31.9185781, longitude: 35.89 }, { latitude: 31.918578, longitude: 35.89 })).toBe(true);
    expect(samePoint({ latitude: 31.9, longitude: 35.89 }, null)).toBe(false);
  });
});
