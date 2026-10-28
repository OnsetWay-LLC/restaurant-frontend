import type {
  MenuBranding,
} from "../branding/branding.types";

import type {
  MenuView,
} from "../menu/menu-model";

import {
  mediaUrl,
} from "../shared/media";

import {
  photoUrl,
  sectionPhoto,
  TEMPLATE_COVERS,
} from "./photo-library";

/*
 * ==========================================
 * WHICH PICTURES A MENU USES
 * ==========================================
 *
 * The owner's choice (branding.images):
 * sections get a photo matched by name, or
 * keep the picture uploaded with each
 * category; the design's cover is its own
 * photo, or the owner's upload.
 */

/*
 * "auto": every section the name tells
 * about gets the matching photo; the others
 * keep their own picture.
 */
export function withSectionPhotos(view: MenuView, branding: MenuBranding): MenuView {
  if (branding.images.sections !== "auto") {
    return view;
  }

  return {
    ...view,
    sections: view.sections.map((section) => {
      const photo = sectionPhoto([section.name, section.parentName]);

      return photo ? { ...section, imageUrl: photoUrl(photo) } : section;
    }),
  };
}

/*
 * The cover the design shows at the top.
 */
export function coverPhoto(branding: MenuBranding, mediaBase = ""): string {
  const own = branding.images.cover === "own" ? mediaUrl(branding.coverUrl, mediaBase) : null;

  return own ?? photoUrl(TEMPLATE_COVERS[branding.template]);
}
