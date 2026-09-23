import {
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  IconButton,
} from "@onsetway/ui";

import type {
  NavigationItem,
} from "../navigation";

import {
  SidebarNavItem,
} from "./SidebarNavItem";

export interface RestaurantSidebarProps {
  navigation:
    NavigationItem[];

  collapsed: boolean;

  onToggle:
    () => void;

  onNavigate?: () => void;
}

export function RestaurantSidebar({
  navigation,
  collapsed,
  onToggle,
  onNavigate,
}: RestaurantSidebarProps) {
  const { t } =
  useTranslation(
    "restaurant/common",
  );

  return (
    <aside
      className={`
        flex
        h-full
        flex-col

        border-e
        border-sidebar-border

        bg-sidebar-bg

        transition-[width]
        duration-200

        ${
          collapsed
            ? "w-[4.75rem]"
            : "w-[17.5rem]"
        }
      `}
    >
      {/* Brand */}
      <div
        className="
          flex
          h-16
          shrink-0
          items-center

          border-b
          border-sidebar-border

          px-3
        "
      >
        <div
          className={`
            flex
            min-w-0
            flex-1
            items-center

            ${
              collapsed
                ? "justify-center"
                : "gap-3"
            }
          `}
        >
          <div
            className="
              flex
              size-9
              shrink-0
              items-center
              justify-center

              rounded-button

              bg-sidebar-accent

              font-semibold
              text-white
            "
          >
            OW
          </div>

          {!collapsed && (
            <div className="min-w-0">
              <p
                className="
                  truncate
                  type-label
                  font-semibold
                  text-white
                "
              >
                Onsetway
              </p>

              <p
                className="
                  truncate
                  type-caption
                  text-sidebar-fg
                "
              >
                Restaurant
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav
        aria-label={
          t(
            "navigation.mainNavigation",
          )
        }
        className="
          flex-1

          space-y-1

          overflow-y-auto

          p-3
        "
      >
        {navigation.map(
          (item) => (
            <SidebarNavItem
              key={
                item.key
              }
              item={
                item
              }
              collapsed={
                collapsed
              }
              onNavigate={
                onNavigate
              }
            />
          ),
        )}
      </nav>

      {/* Collapse */}
      <div
        className="
          shrink-0

          border-t
          border-sidebar-border

          p-3
        "
      >
        <IconButton
          variant="ghost"
          size="md"
          aria-label={
            collapsed
              ? t(
                  "navigation.expandSidebar",
                )
              : t(
                  "navigation.collapseSidebar",
                )
          }
          icon={
            collapsed ? (
              <PanelLeftOpen
                className="size-5"
              />
            ) : (
              <PanelLeftClose
                className="size-5"
              />
            )
          }
          onClick={
            onToggle
          }
          className={`
            text-sidebar-fg

            hover:bg-sidebar-hover
            hover:text-white

            ${
              collapsed
                ? "mx-auto"
                : ""
            }
          `}
        />
      </div>
    </aside>
  );
}