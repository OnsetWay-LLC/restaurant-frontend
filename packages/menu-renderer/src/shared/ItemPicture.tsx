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

  /*
   * How wide the picture is drawn (CSS `sizes`),
   * so a phone picks a small file when the
   * server offers several (`srcSet`).
   */
  sizes?: string;
  srcSet?: string;

  /*
   * On screen at once (a cover, the open
   * item): load now instead of when near.
   */
  eager?: boolean;
}

export function ItemPicture({ name, imageUrl, art, mediaBase, cutout = false, className = "", sizes, srcSet, eager = false }: ItemPictureProps) {
  const src = mediaUrl(imageUrl, mediaBase);

  if (src) {
    return (
      <img
        src={src}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt=""
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className={`${cutout ? "object-contain" : "object-cover"} ${className}`}
      />
    );
  }

  if (art) {
    return <MenuArt art={art} className={className} backdrop={!cutout} />;
  }

  return <MenuMonogram name={name} className={className} />;
}
