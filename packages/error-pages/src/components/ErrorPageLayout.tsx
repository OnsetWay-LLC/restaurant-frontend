import type {
  ReactNode,
} from "react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  OnsetwayBrand,
} from "@onsetway/brand";

export interface ErrorPageLayoutProps {
  statusLabel:
    string;

  title:
    string;

  description:
    string;

  icon:
    LucideIcon;

  productLabel?:
    string;

  actions?:
    ReactNode;
}

export interface ErrorPageBaseProps {
  homePath?:
    string;

  productLabel?:
    string;
}

export const errorPrimaryActionClassName = `
  inline-flex
  min-h-11
  items-center
  justify-center

  rounded-button

  bg-action-primary

  px-5
  py-2.5

  type-body-sm
  font-semibold

  text-action-primary-fg

  shadow-[0_7px_22px_rgba(180,83,9,0.18)]

  transition
  duration-150

  hover:bg-action-primary-hover
  hover:shadow-[0_9px_25px_rgba(180,83,9,0.22)]

  active:translate-y-px

  focus-visible:outline-none
  focus-visible:ring-2
  focus-visible:ring-focus-ring
  focus-visible:ring-offset-2
  focus-visible:ring-offset-surface
`;

export function ErrorPageLayout({
  statusLabel,

  title,

  description,

  icon: Icon,

  productLabel =
    "Platform",

  actions,
}: ErrorPageLayoutProps) {
  return (
    <div
      className="
        relative

        min-h-screen

        overflow-hidden

        bg-app-bg

        text-fg
      "
    >
      {/* ==================================
          BACKGROUND DECORATION
         ================================== */}
      <div
        aria-hidden="true"
        className="
          pointer-events-none

          absolute
          inset-0

          bg-[radial-gradient(circle_at_50%_30%,rgba(180,83,9,0.10),transparent_34%),radial-gradient(circle_at_15%_85%,rgba(146,64,14,0.07),transparent_30%)]

          dark:bg-[radial-gradient(circle_at_50%_30%,rgba(217,119,6,0.10),transparent_36%),radial-gradient(circle_at_15%_85%,rgba(180,83,9,0.05),transparent_30%)]
        "
      />

      {/* ==================================
          CONTENT
         ================================== */}
      <main
        className="
          relative
          z-10

          flex
          min-h-screen

          items-center
          justify-center

          px-4
          py-10

          sm:px-6
          lg:px-8
        "
      >
        <section
          className="
            w-full
            max-w-[42rem]

            rounded-[2rem]

            border
            border-brand-primary/15

            bg-surface/92

            px-6
            py-9

            text-center

            shadow-[0_28px_80px_rgba(17,17,17,0.10),0_10px_30px_rgba(180,83,9,0.05)]

            backdrop-blur-xl

            sm:px-10
            sm:py-11

            dark:border-brand-primary/20
            dark:bg-surface/90

            dark:shadow-[0_30px_90px_rgba(0,0,0,0.38),0_10px_30px_rgba(217,119,6,0.06)]
          "
        >
          <div
            className="
              mx-auto
              max-w-[31rem]
            "
          >
            {/* Brand */}
            <div className="mb-7">
              <OnsetwayBrand
                productLabel={
                  productLabel
                }
                animatedMark={
                  false
                }
                sphereSize="clamp(4.5rem, 8vw, 6.5rem)"
                wordmarkWidth="clamp(8rem, 14vw, 11rem)"
                wordmarkOffset="-1rem"
              />
            </div>

            {/* Icon */}
            <div
              className="
                mx-auto

                flex
                size-14

                items-center
                justify-center

                rounded-full

                border
                border-brand-primary/20

                bg-brand-soft/55

                text-brand-primary

                dark:bg-brand-soft/25
              "
            >
              <Icon
                aria-hidden="true"
                className="size-6"
              />
            </div>

            {/* Status */}
            <p
              className="
                mt-5

                type-caption
                font-semibold

                uppercase

                tracking-[0.18em]

                text-brand-primary
              "
            >
              {statusLabel}
            </p>

            {/* Title */}
            <h1
              className="
                mt-3

                type-page-title
                font-semibold

                tracking-tight

                text-fg
              "
            >
              {title}
            </h1>

            {/* Description */}
            <p
              className="
                mx-auto
                mt-3

                max-w-[27rem]

                type-body

                leading-relaxed

                text-fg-secondary
              "
            >
              {description}
            </p>

            {/* Actions */}
            {actions && (
              <div
                className="
                  mt-7

                  flex
                  flex-wrap

                  items-center
                  justify-center

                  gap-3
                "
              >
                {actions}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}