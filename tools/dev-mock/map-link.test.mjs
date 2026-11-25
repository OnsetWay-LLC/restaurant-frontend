import { describe, expect, it } from "vitest";

import { coordinatesInHtml, coordinatesInUrl, isAllowedHost, mapLinkReply, resolveMapLink } from "./map-link.mjs";

const PLACE =
  "https://www.google.com/maps/place/Shawerma+3A+SAJ+Alyasmeen/@31.9185776,35.8900813,17z/data=!3m1!4b1!4m6!3m5!1s0x151ca1a06d9e597d:0x1b6790cb2b6b6c93!8m2!3d31.9185731!4d35.8926562!16s%2Fg%2F11y9b5khsn?entry=tts";

const EMBED =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3384.1!2d35.89008127622664!3d31.91857762735919!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1";

function reply(status, { location, body = "" } = {}) {
  return { status, ok: status >= 200 && status < 300, headers: { get: (name) => (name === "location" ? (location ?? null) : null) }, text: async () => body };
}

function fakeFetch(steps) {
  const calls = [];

  const impl = async (url) => {
    calls.push(url);
    const step = steps[calls.length - 1];

    if (!step) throw new Error("no more steps");

    return step;
  };

  return { impl, calls };
}

describe("coordinatesInUrl", () => {
  it("prefers the place pin over the viewport", () => {
    expect(coordinatesInUrl(PLACE)).toEqual({ latitude: 31.918573, longitude: 35.892656 });
  });

  it("reads an embed pb (!2d = lng, !3d = lat)", () => {
    expect(coordinatesInUrl(EMBED)).toEqual({ latitude: 31.918578, longitude: 35.890081 });
  });

  it("reads ?q=, ?ll=, query= and the @ viewport", () => {
    expect(coordinatesInUrl("https://maps.google.com/?q=31.9,35.8")).toEqual({ latitude: 31.9, longitude: 35.8 });
    expect(coordinatesInUrl("https://maps.google.com/?ll=-33.86,151.2")).toEqual({ latitude: -33.86, longitude: 151.2 });
    expect(coordinatesInUrl("https://www.google.com/maps/search/?api=1&query=31.95%2C35.91")).toEqual({ latitude: 31.95, longitude: 35.91 });
    expect(coordinatesInUrl("https://www.google.com/maps/@31.9185,35.89,17z")).toEqual({ latitude: 31.9185, longitude: 35.89 });
  });

  it("takes the /dir/ destination, never the viewport", () => {
    expect(coordinatesInUrl("https://www.google.com/maps/dir/31.1,35.1/31.9185,35.89/@31.5,35.5,10z")).toEqual({ latitude: 31.9185, longitude: 35.89 });
    expect(coordinatesInUrl("https://www.google.com/maps/dir/Amman/Irbid/@31.5,35.5,10z")).toBeNull();
  });

  it("refuses out-of-range numbers", () => {
    expect(coordinatesInUrl("https://maps.google.com/?q=91,35")).toBeNull();
  });
});

describe("coordinatesInHtml", () => {
  it("finds the pin or the viewport in a page", () => {
    expect(coordinatesInHtml('<meta content="x/@31.9,35.8,15z/y">')).toEqual({ latitude: 31.9, longitude: 35.8 });
    expect(coordinatesInHtml("abc !3d31.1!4d35.2 def")).toEqual({ latitude: 31.1, longitude: 35.2 });
    expect(coordinatesInHtml("nothing")).toBeNull();
  });
});

describe("isAllowedHost", () => {
  it("allows Google hosts only", () => {
    for (const host of ["maps.app.goo.gl", "goo.gl", "google.com", "www.google.com", "maps.google.com", "www.google.jo", "www.google.co.uk", "www.google.com.sa"]) {
      expect(isAllowedHost(host)).toBe(true);
    }

    for (const host of ["evil.com", "google.com.evil.com", "localhost", "127.0.0.1", "mygoogle.com", "maps.google.evil"]) {
      expect(isAllowedHost(host)).toBe(false);
    }
  });
});

describe("resolveMapLink", () => {
  it("follows a short link to the place pin", async () => {
    const { impl, calls } = fakeFetch([reply(302, { location: PLACE })]);

    await expect(resolveMapLink("https://maps.app.goo.gl/W5fAEfsakZpcBCyJ8", { fetchImpl: impl })).resolves.toEqual({ latitude: 31.918573, longitude: 35.892656, resolved_url: PLACE });
    expect(calls).toEqual(["https://maps.app.goo.gl/W5fAEfsakZpcBCyJ8"]);
  });

  it("parses a full URL or an iframe without any call", async () => {
    const { impl, calls } = fakeFetch([]);

    await expect(resolveMapLink(`<iframe src="${EMBED}" width="600"></iframe>`, { fetchImpl: impl })).resolves.toMatchObject({ latitude: 31.918578, longitude: 35.890081 });
    expect(calls).toEqual([]);
  });

  it("refuses non-Google links and redirects that leave Google", async () => {
    await expect(resolveMapLink("https://evil.com/x")).rejects.toMatchObject({ code: "MAP_LINK_INVALID" });

    const { impl, calls } = fakeFetch([reply(302, { location: "http://127.0.0.1:8080/admin" })]);

    await expect(resolveMapLink("https://maps.app.goo.gl/abc", { fetchImpl: impl })).rejects.toMatchObject({ code: "MAP_LINK_INVALID" });
    expect(calls).toHaveLength(1);
  });

  it("stops after five hops", async () => {
    const loop = Array.from({ length: 10 }, (_, index) => reply(302, { location: `https://maps.app.goo.gl/hop${index}` }));
    const { impl, calls } = fakeFetch(loop);

    await expect(resolveMapLink("https://maps.app.goo.gl/start", { fetchImpl: impl })).rejects.toMatchObject({ code: "MAP_LINK_UNREACHABLE" });
    expect(calls).toHaveLength(6);
  });

  it("falls back to the page body, then says no coordinates", async () => {
    const withBody = fakeFetch([reply(200, { body: "x @31.5,35.5,14z y" })]);

    await expect(resolveMapLink("https://maps.app.goo.gl/a", { fetchImpl: withBody.impl })).resolves.toMatchObject({ latitude: 31.5, longitude: 35.5 });

    const empty = fakeFetch([reply(200, { body: "<html></html>" })]);

    await expect(resolveMapLink("https://maps.app.goo.gl/b", { fetchImpl: empty.impl })).rejects.toMatchObject({ code: "MAP_LINK_NO_COORDINATES" });
  });

  it("maps a network failure to unreachable", async () => {
    const failing = async () => {
      throw new Error("ECONNRESET");
    };

    await expect(mapLinkReply({ url: "https://maps.app.goo.gl/a" }, { fetchImpl: failing })).resolves.toMatchObject({ status: 502, data: { code: "MAP_LINK_UNREACHABLE" } });
  });
});

describe("mapLinkReply", () => {
  it("answers 400 without a url and 422 for a bad one", async () => {
    await expect(mapLinkReply({})).resolves.toMatchObject({ status: 400 });
    await expect(mapLinkReply({ url: "hello" })).resolves.toMatchObject({ status: 422, data: { code: "MAP_LINK_INVALID" } });
  });
});
