import { describe, expect, it } from "vitest";

import {
  createDefaultBranding,
} from "../branding/branding-defaults";

import {
  buildMenuView,
} from "../menu/menu-model";

import {
  createSampleMenu,
} from "../menu/sample-menu";

import {
  coverPhoto,
  withSectionPhotos,
} from "./menu-photos";

import {
  PHOTO_URLS,
  photoUrl,
  sectionPhoto,
} from "./photo-library";

describe("section photos from the section's name", () => {
  it("understands the menu languages", () => {
    expect(sectionPhoto(["البرغر"])).toBe("classic_burger");
    expect(sectionPhoto(["Burgers"])).toBe("classic_burger");
    expect(sectionPhoto(["المشاوي"])).toBe("grill");
    expect(sectionPhoto(["Salate"])).toBe("caesar");
    expect(sectionPhoto(["披萨"])).toBe("pizza");
    expect(sectionPhoto(["Çorbalar"])).toBe("soup");
    expect(sectionPhoto(["المطبخ المغربي"])).toBe("moroccan");
  });

  it("prefers the specific topic over the broad one", () => {
    expect(sectionPhoto(["مشروبات باردة"])).toBe("iced_caramel");
    expect(sectionPhoto(["مشروبات"])).toBe("lemonade");
    expect(sectionPhoto(["حلويات عربية"])).toBe("kunafa");
    expect(sectionPhoto(["الحلويات"])).toBe("lava_cake");
  });

  it("returns nothing it can't tell", () => {
    expect(sectionPhoto(["عروض الشيف"])).toBeNull();
    expect(sectionPhoto([])).toBeNull();
  });
});

describe("which pictures a menu uses", () => {
  const menu = createSampleMenu();

  it("every sample dish and section has a real photo", () => {
    const view = buildMenuView(menu, "ar");

    for (const section of view.sections) {
      expect(section.imageUrl).toBeTruthy();

      for (const item of section.items) {
        expect(item.imageUrl, item.name).toMatch(/\.webp$/);
      }
    }

    expect(Object.keys(PHOTO_URLS).length).toBe(36);
  });

  it("automatic section pictures replace the matched ones only", () => {
    const branding = createDefaultBranding();
    const view = buildMenuView(menu, "en");
    const renamed = { ...view, sections: [{ ...view.sections[0], name: "Chef specials", imageUrl: "/mine.png" }, view.sections[2]] };

    const auto = withSectionPhotos(renamed, branding);

    expect(auto.sections[0].imageUrl).toBe("/mine.png");
    expect(auto.sections[1].imageUrl).toBe(photoUrl("classic_burger"));

    const own = withSectionPhotos(renamed, { ...branding, images: { ...branding.images, sections: "own" } });

    expect(own).toBe(renamed);
  });

  it("the cover is the design's photo until the owner uploads one", () => {
    const branding = createDefaultBranding("fine");

    expect(coverPhoto(branding)).toBe(photoUrl("fine_dining"));
    expect(coverPhoto({ ...branding, images: { ...branding.images, cover: "own" } })).toBe(photoUrl("fine_dining"));
    expect(coverPhoto({ ...branding, coverUrl: "/uploads/c.webp", images: { ...branding.images, cover: "own" } }, "https://api.test")).toBe("https://api.test/uploads/c.webp");
  });
});
