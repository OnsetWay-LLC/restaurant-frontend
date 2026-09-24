import {
  OnsetwayBrand,
} from "@onsetway/brand";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Spinner,
} from "@onsetway/ui";

import {
  StatusPageFrame,
} from "./ErrorPageLayout";

export interface FullPageLoaderProps {
  productLabel?:
    string;

  /*
   * Defaults to errors:pages.loading.
   */
  label?:
    string;
}

/*
 * ==========================================
 * FULL PAGE LOADER
 * ==========================================
 *
 * Same frame and logo as the error pages,
 * so "loading → error" or "loading → app"
 * never flashes a different screen.
 */
export function FullPageLoader({
  productLabel =
    "Platform",

  label,
}: FullPageLoaderProps) {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  const text =
    label ??
    t(
      "pages.loading",
    );

  return (
    <StatusPageFrame>
      <div
        aria-busy="true"
        className="
          flex
          flex-col
          items-center

          gap-6

          text-center
        "
      >
        <OnsetwayBrand
          productLabel={
            productLabel
          }
          animatedMark={
            false
          }
          sphereSize="clamp(3.75rem, 9vw, 5rem)"
          wordmarkWidth="clamp(7.5rem, 16vw, 9.5rem)"
          wordmarkOffset="-0.85rem"
        />

        <div
          className="
            flex
            items-center
            gap-3

            type-body-sm

            text-fg-secondary
          "
        >
          <Spinner
            label={
              text
            }
            size="md"
            tone="primary"
          />

          <span
            aria-hidden="true"
          >
            {text}
          </span>
        </div>
      </div>
    </StatusPageFrame>
  );
}
