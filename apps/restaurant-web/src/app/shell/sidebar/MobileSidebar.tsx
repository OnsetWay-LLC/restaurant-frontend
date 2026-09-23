import * as Dialog
  from "@radix-ui/react-dialog";

import {
  Globe2,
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
  StatusBadge,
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

  connectionStatus:
    | "online"
    | "offline"
    | "reconnecting";
}

export function MobileSidebar({
  open,
  onOpenChange,
  navigation,

  branches,
  branchId,
  onBranchChange,

  theme,
  onThemeChange,

  languages,
  language,
  onLanguageChange,

  connectionStatus,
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

  const connectionStatusMap = {
    online: {
      status:
        "active" as const,

      label:
        tRestaurant(
          "shell.online",
        ),
    },

    offline: {
      status:
        "error" as const,

      label:
        tRestaurant(
          "shell.offline",
        ),
    },

    reconnecting: {
      status:
        "warning" as const,

      label:
        tRestaurant(
          "shell.reconnecting",
        ),
    },
  };

  const connection =
    connectionStatusMap[
      connectionStatus
    ];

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
      flex
      h-full
      flex-col
      overflow-hidden

      bg-sidebar-bg
      text-sidebar-fg
    "
  >
    {/* ======================================
        1. BRAND HEADER
       ====================================== */}
    <div
      className="
        flex
        h-16
        shrink-0
        items-center
        justify-between

        border-b
        border-sidebar-border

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
        <div
          className="
            flex
            size-9
            shrink-0
            items-center
            justify-center

            rounded-button

            bg-action-primary

            type-label
            font-semibold
            text-white
          "
        >
          OW
        </div>

        <div className="min-w-0">
          <div
            className="
              type-body-sm
              font-semibold
              text-white
            "
          >
            Onsetway
          </div>

          <div
            className="
              type-caption
              text-sidebar-muted
            "
          >
            Restaurant
          </div>
        </div>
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
    min-h-0
    flex-1

    overflow-y-auto
    overscroll-contain

    scrollbar-none
  "
>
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

    {/* ======================================
    3. MOBILE FOOTER
   ====================================== */}
<div
  className="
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
        CONNECTION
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
      <Globe2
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
        {tRestaurant(
          "shell.connection",
        )}
      </span>

      <StatusBadge
        status={
          connection.status
        }
      >
        {
          connection.label
        }
      </StatusBadge>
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