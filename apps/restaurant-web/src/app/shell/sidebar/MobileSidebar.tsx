import * as Dialog
  from "@radix-ui/react-dialog";

import {
  Languages,
  Palette,
  Store,
  X,
} from "lucide-react";
import {
  useTranslation,
} from "@onsetway/i18n";

import {
  BranchSelector,
  IconButton,
  LanguageSwitcher,
  SidebarBackdrop,
  ThemeSwitcher,

  type BranchOption,
  type LanguageOption,
  type ThemeSwitcherValue,
} from "@onsetway/ui";

import type {
  NavigationItem,
} from "../navigation";

import {
  MobileNavigation,
} from "./MobileNavigation";

import {
  SidebarSearch,
} from "./SidebarSearch";

import {
  Link,
} from "react-router-dom";

import {
  OnsetwayBrand,
} from "@onsetway/brand";
export interface MobileSidebarProps {
  open:
    boolean;

  onOpenChange:
    (open: boolean) => void;

  navigation:
    NavigationItem[];

  branches:
    BranchOption[];

  branchId?:
    string;

  onBranchChange:
    (branchId: string) => void;

  branchSelectorDisabled?: boolean;

  theme:
    ThemeSwitcherValue;

  onThemeChange:
    (
      theme:
        ThemeSwitcherValue,
    ) => void;

  languages:
    LanguageOption[];

  language:
    string;

  onLanguageChange:
    (language: string) => void;
}

export function MobileSidebar({
  open,
  onOpenChange,
  navigation,

  branches,
  branchId,
  onBranchChange,
  branchSelectorDisabled = false,

  theme,
  onThemeChange,

  languages,
  language,
  onLanguageChange,
}: MobileSidebarProps) {
  const {
    t: tRestaurant,
    i18n,
  } =
    useTranslation(
      "restaurant/common",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const dir =
    i18n.dir();

  return (
    <Dialog.Root
      open={
        open
      }
      onOpenChange={
        onOpenChange
      }
    >
      <Dialog.Portal>
        {/* Background overlay */}
        <Dialog.Overlay
          className="
            fixed
            inset-0
            z-40

            bg-neutral/50

            lg:hidden
          "
        />

        {/* Drawer */}
     <Dialog.Content
  aria-describedby={
    undefined
  }
  className="
    fixed
    inset-y-0
    start-0
    z-50

    w-[19rem]
    max-w-[85vw]

    outline-none

    lg:hidden
  "
>
  <Dialog.Title
    className="sr-only"
  >
    {tRestaurant(
      "navigation.mainNavigation",
    )}
  </Dialog.Title>

  <div
    className="
      relative
      flex
      h-full
      flex-col
      overflow-hidden

      bg-sidebar-surface
      text-sidebar-fg
    "
  >
    {/* Glow + waves (@onsetway/ui) */}
    <SidebarBackdrop />

    {/* ======================================
        1. BRAND HEADER
       ====================================== */}
    <div
      className="
        relative
        flex
        h-20
        shrink-0
        items-center
        justify-between

        px-4
      "
    >
      <div
        className="
          flex
          min-w-0
          items-center
          gap-3
        "
      >
        {/* Official logo → home. The sidebar is always
            dark, so the logo uses its dark palette. */}
        <Link
          to="/"
          data-theme="dark"
          aria-label={tRestaurant(
            "navigation.dashboard",
          )}
          onClick={() =>
            onOpenChange(
              false,
            )
          }
          className="
            rounded-button
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
          "
        >
          <OnsetwayBrand size="3.25rem" />
        </Link>
      </div>

      <Dialog.Close asChild>
        <IconButton
          variant="ghost"
          aria-label={
            tRestaurant(
              "navigation.closeSidebar",
            )
          }
          icon={
            <X
              className="size-5"
            />
          }
          className="
            text-sidebar-fg

            hover:bg-sidebar-hover
            hover:text-white
          "
        />
      </Dialog.Close>
    </div>

    {/* ======================================
        2. NAVIGATION
        NO SCROLL
       ====================================== */}
    <div
  className="
    relative
    min-h-0
    flex-1

    overflow-y-auto
    overscroll-contain

    scrollbar-none
  "
>
  <div className="px-3 pt-3">
    <SidebarSearch
      navigation={navigation}
      onNavigate={() => onOpenChange(false)}
    >
      <div className="-mx-3 -mt-3">
        <MobileNavigation
          navigation={
            navigation
          }

          onNavigate={() =>
            onOpenChange(
              false,
            )
          }
        />
      </div>
    </SidebarSearch>
  </div>
</div>

    {/* ======================================
    3. MOBILE FOOTER
   ====================================== */}
<div
  className="
    relative
    shrink-0

    border-t
    border-sidebar-border

    p-3
  "
>
  <div
    className="
      overflow-hidden

      rounded-card

      border
      border-sidebar-border

      bg-sidebar-hover/40
    "
  >
    {/* ====================================
        BRANCH
       ==================================== */}
    <div
      className="
        flex
        min-h-14
        items-center
        gap-3

        px-3
      "
    >
      <Store
        aria-hidden="true"
        className="
          size-4
          shrink-0

          text-action-primary
        "
      />

      <div
        className="
          min-w-0
          flex-1
        "
      >
        <BranchSelector
          branches={
            branches
          }
            showIcon={
    false
  }

  size="sm"
          value={
            branchId
          }
          dir={dir}
          ariaLabel={
            tCommon(
              "composite.branch",
            )
          }
          placeholder={
            tCommon(
              "composite.selectBranch",
            )
          }
          onValueChange={
            onBranchChange
          }
          disabled={
            branchSelectorDisabled
          }
        />
      </div>
    </div>

    {/* Divider */}
    <div
      className="
        mx-3
        h-px
        bg-sidebar-border
      "
    />

    {/* ====================================
        APPEARANCE
       ==================================== */}
    <div
      className="
        flex
        min-h-12
        items-center
        gap-3

        px-3
      "
    >
      <Palette
        aria-hidden="true"
        className="
          size-4
          shrink-0

          text-action-primary
        "
      />

      <span
        className="
          min-w-0
          flex-1

          type-body-sm
          text-sidebar-muted
        "
      >
        {tCommon(
          "theme.appearance",
        )}
      </span>

      <ThemeSwitcher
        theme={
          theme
        }
        onThemeChange={
          onThemeChange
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

    {/* Divider */}
    <div
      className="
        mx-3
        h-px
        bg-sidebar-border
      "
    />

    {/* ====================================
        LANGUAGE
       ==================================== */}
    {/* Language */}
<div
  className="
    flex
    min-h-12
    items-center
    gap-2.5

    px-3
  "
>
  <Languages
    aria-hidden="true"
    className="
      size-4
      shrink-0
      text-action-primary
    "
  />

  <div
    className="
      min-w-0
      flex-1
    "
  >
    <LanguageSwitcher
      languages={
        languages
      }

      value={
        language
      }

      dir={
        dir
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
        onLanguageChange
      }

      showIcon={
        false
      }

      size="sm"
    />
  </div>
</div>
  </div>
</div>
  </div>
</Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}