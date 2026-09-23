import {
  Bell,
  Menu,
  WifiOff,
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
  UserMenu,

  type BranchOption,
  type LanguageOption,
  type ThemeSwitcherValue,
  type UserMenuItem,
} from "@onsetway/ui";

import {
  AppBreadcrumb,
  type BreadcrumbItem,
} from "../breadcrumb";

export type ConnectionStatus =
  | "online"
  | "offline"
  | "reconnecting";

export interface RestaurantHeaderProps {
  breadcrumbs:
    BreadcrumbItem[];

  branches:
    BranchOption[];

  branchId?: string;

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
    ConnectionStatus;

  notificationCount?: number;

  onNotificationsClick?:
    () => void;

  user: {
    name: string;
    email?: string;
    avatarSrc?: string;
  };

  userMenuItems:
    UserMenuItem[];

  onOpenMobileSidebar:
    () => void;
}

export function RestaurantHeader({
  breadcrumbs,
  branches,
  branchId,
  onBranchChange,

  theme,
  onThemeChange,

  languages,
  language,
  onLanguageChange,

  connectionStatus,
  notificationCount = 0,
  onNotificationsClick,

  user,
  userMenuItems,

  onOpenMobileSidebar,
}: RestaurantHeaderProps) {
  /*
   * Restaurant-specific translations:
   *
   * navigation.*
   * shell.*
   */
  const {
    t: tRestaurant,
    i18n,
  } =
    useTranslation(
      "restaurant/common",
    );

  /*
   * Shared translations:
   *
   * composite.*
   * theme.*
   */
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
    <header
      className="
        sticky
        top-0
        z-30

        flex
        min-h-16
        items-center

        border-b
        border-border

        bg-surface/95

        px-4

        backdrop-blur

        lg:px-6
      "
    >
      <div
        className="
          flex
          w-full
          min-w-0
          items-center
          gap-3
        "
      >
        {/* Mobile sidebar button */}
        <div className="lg:hidden">
          <IconButton
            variant="ghost"
            icon={
              <Menu className="size-5" />
            }
            aria-label={
              tRestaurant(
                "navigation.openSidebar",
              )
            }
            onClick={
              onOpenMobileSidebar
            }
          />
        </div>

        {/* Breadcrumb */}
        <div
          className="
            min-w-0
            flex-1
          "
        >
          <AppBreadcrumb
            items={
              breadcrumbs
            }
          />
        </div>
{/* Mobile connection warning */}
{connectionStatus !==
  "online" && (
  <div className="lg:hidden">
    <StatusBadge
      status={
        connection.status
      }
    >
      {connectionStatus ===
      "offline" ? (
        <span
          className="
            inline-flex
            items-center
            gap-1
          "
        >
          <WifiOff
            aria-hidden="true"
            className="size-3.5"
          />

          <span className="sr-only">
            {
              connection.label
            }
          </span>
        </span>
      ) : (
        connection.label
      )}
    </StatusBadge>
  </div>
)}
        {/* Desktop controls */}
        <div
          className="
            hidden
            items-center
            gap-3

            lg:flex
          "
        >
          {/* Branch */}
          <div
  className="
    w-[10.5rem]
    min-w-[10.5rem]
  "
>
  <BranchSelector
    size="sm"
    showIcon={
      true
    }
    branches={
      branches
    }
    value={
      branchId
    }
    dir={
      dir
    }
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

          {/* Connection */}
          <StatusBadge
            status={
              connection.status
            }
          >
            {connectionStatus ===
            "offline" ? (
              <span
                className="
                  inline-flex
                  items-center
                  gap-1.5
                "
              >
                <WifiOff
                  aria-hidden="true"
                  className="size-3.5"
                />

                {
                  connection.label
                }
              </span>
            ) : (
              connection.label
            )}
          </StatusBadge>

          {/* Theme */}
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

          {/* Language */}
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

  onValueChange={
    onLanguageChange
  }

  size="sm"

  showIcon={
    true
  }
/>
        </div>

        {/* Notifications */}
        <div className="relative">
          <IconButton
            variant="ghost"
            icon={
              <Bell className="size-5" />
            }
            aria-label={
              tRestaurant(
                "shell.notifications",
              )
            }
            onClick={
              onNotificationsClick
            }
          />

          {notificationCount >
            0 && (
            <span
              className="
                pointer-events-none

                absolute
                end-0
                top-0

                flex
                min-h-4
                min-w-4
                items-center
                justify-center

                rounded-chip

                bg-danger

                px-1

                text-[10px]
                font-semibold
                leading-4
                text-white
              "
            >
              {notificationCount >
              99
                ? "99+"
                : notificationCount}
            </span>
          )}
        </div>

        {/* User */}
        <UserMenu
          name={
            user.name
          }
          email={
            user.email
          }
          avatarSrc={
            user.avatarSrc
          }
          items={
            userMenuItems
          }
          dir={dir}
          ariaLabel={
            tCommon(
              "composite.userMenu",
            )
          }
        />
      </div>
    </header>
  );
}