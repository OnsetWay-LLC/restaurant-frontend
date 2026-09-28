import {
  useState,
} from "react";

import {
  Outlet,
} from "react-router-dom";

import {
  MustChangePasswordBanner,
} from "@onsetway/auth";

import type {
  BranchOption,
  LanguageOption,
  ThemeSwitcherValue,
  UserMenuItem,
} from "@onsetway/ui";

import type {
  NavigationItem,
} from "./navigation";

import {
  MobileSidebar,
  RestaurantSidebar,
} from "./sidebar";

import {
  RestaurantHeader,
} from "./header";

import type {
  BreadcrumbItem,
} from "./breadcrumb";

import {
  useSidebarState,
} from "./hooks/use-sidebar-state";

export interface RestaurantAppShellProps {
  /*
   * Already filtered by permission
   * (features/build-navigation.ts).
   */
  navigation:
    NavigationItem[];

  breadcrumbs:
    BreadcrumbItem[];
  theme:
  ThemeSwitcherValue;

onThemeChange:
  (
    theme:
      ThemeSwitcherValue,
  ) => void;
  branches:
    BranchOption[];

  branchId?: string;

  onBranchChange:
    (branchId: string) => void;

  branchSelectorDisabled?: boolean;

  languages:
    LanguageOption[];

  language:
    string;

  onLanguageChange:
    (language: string) => void;


  /*
   * Bell is shown only when a handler is
   * given (no notifications API yet).
   */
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
}

export function RestaurantAppShell({
  navigation,
  breadcrumbs,
  branches,
  branchId,
  onBranchChange,
  branchSelectorDisabled,
  theme,
  onThemeChange,
  languages,
  language,
  onLanguageChange,
  notificationCount,
  onNotificationsClick,
  user,
  userMenuItems,
}: RestaurantAppShellProps) {
  const {
    isCollapsed,
    toggleSidebar,
  } =
    useSidebarState();

  const [
    mobileSidebarOpen,
    setMobileSidebarOpen,
  ] = useState(false);

  return (
    <div
      className="
        flex
        min-h-screen

        bg-app-canvas

        text-fg
      "
    >
      {/* Desktop Sidebar */}
     <div
  className="
    hidden
    shrink-0

    lg:block
  "
>
  <div
    className="
      sticky
      top-0
      h-screen
    "
  >
    <RestaurantSidebar
      navigation={
        navigation
      }
      collapsed={
        isCollapsed
      }
      onToggle={
        toggleSidebar
      }
    />
  </div>
</div>

      {/* Mobile Drawer */}
<MobileSidebar
  open={
    mobileSidebarOpen
  }

  onOpenChange={
    setMobileSidebarOpen
  }

  navigation={
    navigation
  }

  branches={
    branches
  }

  branchId={
    branchId
  }

  onBranchChange={
    onBranchChange
  }
  branchSelectorDisabled={
    branchSelectorDisabled
  }

  theme={
    theme
  }

  onThemeChange={
    onThemeChange
  }

  languages={
    languages
  }

  language={
    language
  }

  onLanguageChange={
    onLanguageChange
  }

/>

      {/* App */}
      <div
        className="
          min-w-0
          flex-1
        "
      >
        <RestaurantHeader
          breadcrumbs={
            breadcrumbs
          }
          branches={
            branches
          }
          branchId={
            branchId
          }
          onBranchChange={
            onBranchChange
          }
          branchSelectorDisabled={
            branchSelectorDisabled
          }
          theme={
  theme
}

onThemeChange={
  onThemeChange
}
          languages={
            languages
          }
          language={
            language
          }
          onLanguageChange={
            onLanguageChange
          }
          notificationCount={
            notificationCount
          }
          onNotificationsClick={
            onNotificationsClick
          }
          user={
            user
          }
          userMenuItems={
            userMenuItems
          }
          onOpenMobileSidebar={() =>
            setMobileSidebarOpen(
              true,
            )
          }
        />

        <main
          id="main-content"
          className="
            min-w-0

            p-4

            md:p-6
          "
        >
          {/* Initial password reminder
              (must_change_password, v1.2 §4) */}
          <MustChangePasswordBanner
            className="mb-5"
          />

          <Outlet />
        </main>
      </div>
    </div>
  );
}