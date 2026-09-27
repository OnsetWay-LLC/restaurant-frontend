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
          size="clamp(3.5rem, 9vw, 4.5rem)"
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
