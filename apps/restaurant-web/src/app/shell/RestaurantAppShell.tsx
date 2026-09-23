import {
  useMemo,
  useState,
} from "react";

import {
  Outlet,
} from "react-router-dom";

import type {
  BranchOption,
  LanguageOption,
  ThemeSwitcherValue,
  UserMenuItem,
} from "@onsetway/ui";

import {
  filterNavigationByPermissions,
  restaurantNavigation,
} from "./navigation";

import {
  MobileSidebar,
  RestaurantSidebar,
} from "./sidebar";

import {
  RestaurantHeader,
  type ConnectionStatus,
} from "./header";

import type {
  BreadcrumbItem,
} from "./breadcrumb";

import {
  useSidebarState,
} from "./hooks/use-sidebar-state";

export interface RestaurantAppShellProps {
  permissions:
    ReadonlySet<string>;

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
}

export function RestaurantAppShell({
  permissions,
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

  const navigation =
    useMemo(
      () =>
        filterNavigationByPermissions(
          restaurantNavigation,
          permissions,
        ),
      [permissions],
    );

  return (
    <div
      className="
        flex
        min-h-screen

        bg-app-bg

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

  connectionStatus={
    connectionStatus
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
          connectionStatus={
            connectionStatus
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
          <Outlet />
        </main>
      </div>
    </div>
  );
}