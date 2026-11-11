import {
  describe,
  expect,
  it,
} from "vitest";

import {
  imageList,
} from "./menu-model";

describe("imageList", () => {
  it("main picture first, no repeats or blanks", () => {
    expect(imageList("/a.png", ["/a.png", "/b.png", "", "/c.png"])).toEqual(["/a.png", "/b.png", "/c.png"]);
  });

  it("only image_url when the server sends no list", () => {
    expect(imageList("/a.png", undefined)).toEqual(["/a.png"]);
    expect(imageList(null, null)).toEqual([]);
  });
});
