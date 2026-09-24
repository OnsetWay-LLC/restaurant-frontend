import {
  useEffect,
  useRef,
  type ReactNode,
} from "react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  OnsetwayBrand,
} from "@onsetway/brand";

/*
 * ==========================================
 * ERROR PAGE LAYOUT
 * ==========================================
 *
 * The one visual frame for every full-page
 * error (and the full-page loader) in every
 * staff application:
 *
 *   Onsetway logo + product
 *   ─────
 *   404                (or a large icon)
 *   [icon  Badge]
 *   Title
 *   Description
 *   [Secondary] [Primary]
 *   Reference (optional)
 *   Help line
 *
 * Built only from @onsetway/design-tokens:
 * colors, type scale, radii follow the
 * light/dark theme automatically, and
 * logical spacing keeps RTL correct.
 */
export interface ErrorPageLayoutProps {
  /*
   * Large numeral, e.g. "404".
   * null → the icon is shown large instead.
   */
  code?:
    string
    | null;

  icon:
    LucideIcon;

  /*
   * Short label next to the icon,
   * e.g. "Page not found".
   */
  badge:
    string;

  title:
    string;

  description:
    string;

  /*
   * Product shown in the wordmark:
   * Platform, Restaurant, POS, KDS.
   */
  productLabel?:
    string;

  actions?:
    ReactNode;

  /*
   * Rendered under the actions
   * (support reference).
   */
  details?:
    ReactNode;

  helpLine?:
    string;
}

export interface ErrorPageBaseProps {
  /*
   * Absolute path of the current app's home,
   * e.g. "/apps/restaurant/".
   */
  homeHref?:
    string;

  productLabel?:
    string;
}

const BRAND_NAME =
  "Onsetway";

export function ErrorPageLayout({
  code =
    null,

  icon: Icon,

  badge,

  title,

  description,

  productLabel =
    "Platform",

  actions,

  details,

  helpLine,
}: ErrorPageLayoutProps) {
  const headingRef =
    useRef<HTMLHeadingElement>(
      null,
    );

  /*
   * Tab title + move screen-reader focus to
   * the explanation of what happened.
   */
  useEffect(
    () => {
      const previousTitle =
        document.title;

      document.title =
        `${code ?? badge} · ${BRAND_NAME}`;

      headingRef.current?.focus({
        preventScroll:
          true,
      });

      return () => {
        document.title =
          previousTitle;
      };
    },
    [
      code,
      badge,
    ],
  );

  return (
    <StatusPageFrame>
      <section
        aria-labelledby="error-page-title"
        className="
          w-full
          max-w-xl

          rounded-dialog

          border
          border-border

          bg-surface

          px-6
          py-10

          text-center

          shadow-[0_24px_70px_-24px_color-mix(in_srgb,var(--text-primary)_22%,transparent)]

          sm:px-12
          sm:py-12
        "
      >
        {/* Brand */}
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
          aria-hidden="true"
          className="
            mx-auto
            mt-7

            h-px
            w-16

            bg-border
          "
        />

        {/* Numeral or large icon */}
        <div
          aria-hidden="true"
          className="
            mt-7
          "
        >
          {code ? (
            <p
              className="
                type-hero

                bg-gradient-to-b
                from-[var(--brand-logo-secondary)]
                to-[var(--brand-logo-deep)]
                bg-clip-text

                font-bold

                tracking-tight

                text-transparent

                tabular-nums
              "
            >
              {code}
            </p>
          ) : (
            <span
              className="
                mx-auto

                flex
                size-20

                items-center
                justify-center

                rounded-full

                bg-brand-soft

                text-brand-primary
              "
            >
              <Icon
                className="
                  size-9
                "
              />
            </span>
          )}
        </div>

        {/* Badge */}
        <p
          className="
            mt-5

            inline-flex
            items-center
            gap-1.5

            rounded-chip

            bg-brand-soft

            px-3
            py-1

            type-caption
            font-semibold

            text-brand-secondary

            dark:text-brand-primary
          "
        >
          <Icon
            aria-hidden="true"
            className="
              size-3.5
            "
          />

          {badge}
        </p>

        {/* Title */}
        <h1
          id="error-page-title"
          ref={
            headingRef
          }
          tabIndex={
            -1
          }
          className="
            mx-auto
            mt-4

            max-w-md

            text-balance

            type-page-title
            font-semibold

            tracking-tight

            text-fg

            outline-none
          "
        >
          {title}
        </h1>

        {/* Description */}
        <p
          className="
            mx-auto
            mt-3

            max-w-md

            text-pretty

            type-body

            text-fg-secondary
          "
        >
          {description}
        </p>

        {/* Actions — primary is listed last so it is on top on phones
            (column-reverse) and at the end of the row on wider screens */}
        {actions && (
          <div
            className="
              mt-8

              flex
              flex-col-reverse
              gap-3

              sm:flex-row
              sm:justify-center
            "
          >
            {actions}
          </div>
        )}

        {details && (
          <div
            className="
              mt-6
            "
          >
            {details}
          </div>
        )}
      </section>

      {helpLine && (
        <p
          className="
            mt-6

            max-w-xl

            text-center

            type-caption

            text-fg-muted
          "
        >
          {helpLine}
        </p>
      )}
    </StatusPageFrame>
  );
}

/*
 * ==========================================
 * STATUS PAGE FRAME
 * ==========================================
 *
 * Shared full-screen background for error
 * pages and the full-page loader, so moving
 * from "loading" to "error" never changes
 * the surroundings.
 */
export function StatusPageFrame({
  children,
}: {
  children:
    ReactNode;
}) {
  return (
    <div
      className="
        relative

        min-h-dvh

        overflow-hidden

        bg-app-bg

        text-fg
      "
    >
      {/* Soft brand glow from the top */}
      <div
        aria-hidden="true"
        className="
          pointer-events-none

          absolute
          inset-0

          bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--brand-primary)_14%,transparent),transparent_60%)]
        "
      />

      <main
        className="
          relative

          flex
          min-h-dvh

          flex-col
          items-center
          justify-center

          px-4
          py-10

          sm:px-6
        "
      >
        {children}
      </main>
    </div>
  );
}
