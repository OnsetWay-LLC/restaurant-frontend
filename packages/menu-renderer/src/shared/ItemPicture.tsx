import {
  MenuArt,
  MenuMonogram,
} from "./MenuArt";

import {
  mediaUrl,
} from "./media";

import type {
  SampleArt,
} from "../menu/sample-menu";

/*
 * Photo if there is one, else the sample
 * drawing, else the initial.
 *
 * cutout: the photo is a transparent PNG
 * floating on the page (whole, never
 * cropped); the sample drawing loses its
 * backdrop to look the same.
 */
export interface ItemPictureProps {
  name: string;
  imageUrl: string | null;
  art: SampleArt | null;
  mediaBase?: string;
  cutout?: boolean;
  className?: string;
}

export function ItemPicture({ name, imageUrl, art, mediaBase, cutout = false, className = "" }: ItemPictureProps) {
  const src = mediaUrl(imageUrl, mediaBase);

  if (src) {
    return <img src={src} alt="" loading="lazy" decoding="async" className={`${cutout ? "object-contain" : "object-cover"} ${className}`} />;
  }

  if (art) {
    return <MenuArt art={art} className={className} backdrop={!cutout} />;
  }

  return <MenuMonogram name={name} className={className} />;
}
