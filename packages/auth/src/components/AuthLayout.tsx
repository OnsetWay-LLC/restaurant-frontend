import {
  useState,
  type ReactNode,
} from "react";
import {
  changeAppLanguage,
  i18n,
  isSupportedLanguage,
  useTranslation,
} from "@onsetway/i18n";

import {
  LanguageSwitcher,
  ThemeSwitcher,
  type LanguageOption,
} from "@onsetway/ui";

import {

  UtensilsCrossed,
} from "lucide-react";
import {
  applyTheme,
  getInitialTheme,
  type ThemeMode,
} from "@onsetway/design-tokens";

import {

  OnsetwayBrand,
} from "@onsetway/brand";

import type {
  AuthAppId,
} from "../config";

import authBackgroundLight
  from "../assets/auth-background-light.png";

import authBackgroundDark
  from "../assets/auth-background-dark.png";
  const languages: LanguageOption[] = [
  {
    value: "en",
    label: "English",
  },
  {
    value: "ar",
    label: "العربية",
  },
  {
    value: "zh",
    label: "中文",
  },
  {
    value: "de",
    label: "Deutsch",
  },
  {
    value: "es",
    label: "Español",
  },
  {
    value: "pt",
    label: "Português",
  },
  {
    value: "it",
    label: "Italiano",
  },
  {
    value: "fr",
    label: "Français",
  },
  {
    value: "tr",
    label: "Türkçe",
  },
];

export interface AuthLayoutProps {
  children:
    ReactNode;

  title:
    string;

  subtitle:
    string;

  appId?:
    AuthAppId;

  productLabel?:
    string;
}

export function AuthLayout({
  children,

  title,

  subtitle,

 
  productLabel =
    "Restaurant",
}: AuthLayoutProps) {
  const {
  t: tCommon,
} =
  useTranslation(
    "common",
  );
const {
  t: tAuth,
} =
  useTranslation(
    "auth",
  );
const [
  theme,
  setTheme,
] =
  useState<ThemeMode>(
    () =>
      getInitialTheme(),
  );

const currentLanguage =
  isSupportedLanguage(
    i18n.resolvedLanguage,
  )
    ? i18n.resolvedLanguage
    : "en";

function handleThemeChange(
  nextTheme: ThemeMode,
) {
  applyTheme(
    nextTheme,
  );

  setTheme(
    nextTheme,
  );
}

function handleLanguageChange(
  language: string,
) {
  if (
    !isSupportedLanguage(
      language,
    )
  ) {
    return;
  }

  void changeAppLanguage(
    "platform",
    language,
  );
}
  return (
  <div
    className="
      relative
      min-h-screen
      overflow-x-hidden

      bg-app-bg
      text-fg
    "
  >
   

 {/* ==================================
    AUTH BACKGROUND IMAGE
   ================================== */}
    <div
      aria-hidden="true"
      className="
        pointer-events-none

        fixed
        inset-0
        z-0

        overflow-hidden
      "
    >
      <div
  aria-hidden="true"
  className="
    pointer-events-none

    fixed
    inset-0
    z-0

    overflow-hidden
  "
    >
      <img
      src={
        theme === "dark"
          ? authBackgroundDark
          : authBackgroundLight
      }
      alt=""
      className="
        h-full
        w-full

        object-cover
      "
      style={{
        objectPosition:
          "50% 14%",
      }}
    />
</div>
    </div>

{/* ==================================
    OPTIONAL BACKGROUND READABILITY
    Comment this whole block to disable it.
   ================================== */}
    <div
      aria-hidden="true"
      className="
        pointer-events-none

        fixed
        inset-0
        z-[1]

     bg-[linear-gradient(90deg,rgba(255,250,245,0.26)_0%,rgba(255,250,245,0.10)_25%,transparent_42%,transparent_72%,rgba(255,250,245,0.05)_100%)]

    dark:bg-[linear-gradient(90deg,rgba(7,6,5,0.30)_0%,rgba(7,6,5,0.10)_28%,transparent_44%,transparent_70%,rgba(7,6,5,0.16)_100%)]
      "
    />

 
{/* ==================================
    AUTH EDITORIAL COPY

    Fixed visual direction:
    does NOT flip with RTL / LTR
   ================================== */}
<div
  aria-hidden="true"
  dir="ltr"
  className="
    pointer-events-none

    fixed
    inset-0
    z-[2]

    hidden

    min-[1440px]:grid

    grid-cols-[minmax(0,1fr)_minmax(35rem,39rem)_minmax(0,1fr)]

    px-8
  "
>
  {/* ==================================
      LEFT EDITORIAL RAIL
      Always stays on LEFT
     ================================== */}
  <div
    className="
      col-start-1

      flex
      min-w-0
      flex-col

      pt-[47vh]

      pr-[clamp(2rem,3vw,4rem)]
    "
  >
    {/* Main story */}
    <div
      className="
        ml-auto

        w-full
        max-w-[22rem]

        text-left
      "
    >
      {/* Eyebrow */}
      <p
        className="
          mb-4

          max-w-[18rem]

          text-left
          text-[0.68rem]
          font-semibold

          uppercase

          leading-[1.55]

          tracking-[0.14em]

          text-[#523520]

          dark:text-[#c5b9ad]
        "
      >
        {tAuth(
          "layout.backgroundCopy.eyebrow",
        )}
      </p>

      {/* Headline */}
      <h2
        className="
          max-w-[22rem]

          text-left
          text-[clamp(1.85rem,1.95vw,2.4rem)]
          font-semibold

          leading-[1.18]

          tracking-[-0.021em]

          text-[#4b2e1f]

          drop-shadow-[0_1px_8px_rgba(255,255,255,0.30)]

          dark:text-[#f4e5d7]

          dark:drop-shadow-[0_2px_12px_rgba(0,0,0,0.48)]
        "
      >
        {tAuth(
          "layout.backgroundCopy.headline",
        )}
      </h2>
    </div>
  </div>

  {/* ==================================
      CENTER RESERVED FOR AUTH CARD
     ================================== */}
  <div
    aria-hidden="true"
    className="
      col-start-2
    "
  />

  {/* ==================================
      BOTTOM RIGHT MICROCOPY
      Always stays bottom-right
     ================================== */}
  <div
    className="
      absolute

      bottom-[clamp(3.5rem,7vh,5.5rem)]
      right-[clamp(11rem,17vw,19rem)]

      w-[clamp(12rem,15vw,17rem)]

      text-left

      2xl:bottom-[8vh]
      2xl:right-[clamp(13rem,18vw,21rem)]
    "
  >
    {/* Accent line */}
    <div
      className="
        mb-3

        h-px
        w-10

        bg-[#9a5b2e]/65

        dark:bg-[#d99a55]/70
      "
    />

    {/* Footer copy */}
    <p
      className="
        max-w-[17rem]

        text-left
        text-[0.78rem]
        font-medium

        leading-relaxed

        tracking-[0.07em]

        text-[#755a45]

        drop-shadow-[0_1px_7px_rgba(255,255,255,0.28)]

        dark:text-[#d6b896]

        dark:drop-shadow-[0_2px_9px_rgba(0,0,0,0.42)]
      "
    >
      {tAuth(
        "layout.backgroundCopy.footer",
      )}
    </p>
  </div>
</div>
    
    {/* ==================================
        AUTH PREFERENCES
       ================================== */}
    <div
      className="
        absolute
        end-5
        top-5
        z-30

        flex
        items-center
        gap-3

        sm:end-7
        sm:top-6
      "
    >
      {/* Language */}
      <div className="w-[9.5rem]">
        <LanguageSwitcher
          languages={
            languages
          }
          value={
            currentLanguage
          }
          dir={
            i18n.dir()
          }
          ariaLabel={
            tCommon(
              "composite.language",
            )
          }
          placeholder={
            tCommon(
              "composite.chooseLanguage",
            )
          }
          onValueChange={
            handleLanguageChange
          }
          size="sm"
          showIcon
        />
      </div>

      {/* Theme */}
      <ThemeSwitcher
        theme={
          theme
        }
        onThemeChange={
          handleThemeChange
        }
        switchToLightLabel={
          tCommon(
            "theme.switchToLight",
          )
        }
        switchToDarkLabel={
          tCommon(
            "theme.switchToDark",
          )
        }
      />
    </div>

    {/* ==================================
        CENTER LOGIN AREA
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
        py-20

        sm:px-6
        lg:px-8
      "
    >
      <div
        className="
          w-full
          max-w-[39rem]
        "
      >
        {/* ==================================
            LOGIN CARD
           ================================== */}
        <div
          className="
            rounded-[2rem]

            border
            border-brand-primary/20

            bg-surface/88

            px-6
            py-8

            shadow-[0_28px_80px_rgba(17,17,17,0.10),0_10px_30px_rgba(180,83,9,0.065)]

            backdrop-blur-2xl

            sm:px-9
            sm:py-10

            lg:px-11
            lg:py-11

            dark:border-brand-primary/25
            dark:bg-surface/86

            dark:shadow-[0_30px_90px_rgba(0,0,0,0.42),0_10px_30px_rgba(217,119,6,0.075)]
          "
        >
          <div
            className="
              mx-auto
              w-full
              max-w-[31rem]

              text-center
            "
          >
            {/* ==================================
                BRAND
               ================================== */}
            <div className="mb-5">
              <OnsetwayBrand
                productLabel={
                  productLabel
                }
                animatedMark={
                  false
                }
                sphereSize="clamp(5rem, 9vw, 8rem)"
                wordmarkWidth="clamp(8.5rem, 14vw, 13rem)"
                wordmarkOffset="-1.25rem"
              />
            </div>

            {/* ==================================
                RESTAURANT DIVIDER
               ================================== */}
            <div
              className="
                mb-6
                mt-2
              "
            >
              {/* Line + fork/knife + line */}
              <div
                className="
                  flex
                  items-center
                  justify-center
                  gap-3
                "
              >
                {/* Left line */}
                <div
                  className="
                    h-px
                    flex-1

                    bg-gradient-to-r
                    from-transparent
                    to-brand-primary/35
                  "
                />

                {/* Fork + Knife */}
                <div
                  className="
                    flex
                    size-9
                    shrink-0
                    items-center
                    justify-center

                    rounded-full

                    border
                    border-brand-primary/20

                    bg-brand-soft/60

                    text-brand-primary

                    shadow-[0_3px_12px_rgba(180,83,9,0.08)]

                    dark:bg-brand-soft/35
                  "
                >
                  <UtensilsCrossed
                    aria-hidden="true"
                    className="
                      size-4
                    "
                  />
                </div>

                {/* Right line */}
                <div
                  className="
                    h-px
                    flex-1

                    bg-gradient-to-l
                    from-transparent
                    to-brand-primary/35
                  "
                />
              </div>

              {/* Restaurant identity */}
              <p
                className="
                  mt-2

                  type-caption
                  font-medium

                  uppercase

                  tracking-[0.18em]

                  text-fg-secondary
                "
              >
                {tAuth(
                "layout.platformLabel",
              )}
              </p>
            </div>

            {/* ==================================
                HEADING
               ================================== */}
            <div>
              <h1
                className="
                  type-page-title

                  font-semibold

                  tracking-tight

                  text-fg
                "
              >
                {title}
              </h1>

              <p
                className="
                  mt-2

                  type-body

                  text-fg-secondary
                "
              >
                {subtitle}
              </p>
            </div>

            {/* ==================================
                FORM CONTENT
               ================================== */}
            <div
              className="
                mt-8
                w-full
              "
            >
              {children}
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
);
}