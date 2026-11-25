import {
  useEffect,
} from "react";

import {
  PanelLeftClose,
  PanelLeftOpen,
  Search,
} from "lucide-react";

import {
  Link,
  useLocation,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  IconButton,
  NavSectionHeader,
  SidebarBackdrop,
} from "@onsetway/ui";

import {
  BrandSphere,
  OnsetwayBrand,
} from "@onsetway/brand";

import {
  groupContainsPath,
  groupNavigation,
  type NavigationItem,
} from "../navigation";

import {
  useFoldedSections,
} from "../hooks/use-folded-sections";

import {
  SidebarNavItem,
} from "./SidebarNavItem";

import {
  SidebarSearch,
} from "./SidebarSearch";

export interface RestaurantSidebarProps {
  navigation:
    NavigationItem[];

  collapsed: boolean;

  onToggle:
    () => void;

  onNavigate?: () => void;
}

/*
 * ==========================================
 * RESTAURANT SIDEBAR (desktop)
 * ==========================================
 *
 * Built from shared pieces only:
 *
 * - surface  ← bg-sidebar-surface (design tokens)
 * - glow + waves ← <SidebarBackdrop> (@onsetway/ui)
 * - sections ← <NavSectionHeader> (@onsetway/ui),
 *   foldable, remembered; navigating into a
 *   folded section opens it
 * - logo ← <OnsetwayBrand> / <BrandSphere>
 */
export function RestaurantSidebar({
  navigation,
  collapsed,
  onToggle,
  onNavigate,
}: RestaurantSidebarProps) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/common",
    );

  const {
    pathname,
  } =
    useLocation();

  const {
    isFolded,
    toggle,
    unfold,
  } =
    useFoldedSections();

  const groups =
    groupNavigation(
      navigation,
    );

  /*
   * Navigating to a page inside a folded
   * section opens it, so the current page is
   * always visible. Folding it afterwards is
   * still up to the user.
   */
  const activeSection =
    groups.find(
      (group) =>
        group.sectionKey &&
        groupContainsPath(
          group,
          pathname,
        ),
    )?.sectionKey ?? null;

  useEffect(() => {
    if (activeSection) {
      unfold(
        activeSection,
      );
    }
  }, [activeSection, unfold]);

  const groupsList = (
    <>
      {groups.map(
          (group) => {
            const sectionKey =
              group.sectionKey;

            const open =
              !sectionKey ||
              collapsed ||
              !isFolded(
                sectionKey,
              );

            const listId =
              `sidebar-section-${sectionKey ?? "root"}`;

            return (
              <div
                key={
                  sectionKey ??
                  "root"
                }
              >
                {sectionKey && (
                  <NavSectionHeader
                    label={t(
                      `navigation.sections.${sectionKey}`,
                    )}
                    open={open}
                    onToggle={() =>
                      toggle(
                        sectionKey,
                      )
                    }
                    controlsId={listId}
                    collapsed={collapsed}
                  />
                )}

                {open && (
                  <div
                    id={listId}
                    className="
                      mt-1
                      space-y-1
                    "
                  >
                    {group.items.map(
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
                  </div>
                )}
              </div>
            );
          },
        )}
    </>
  );

  return (
    <aside
      className={`
        relative
        flex
        h-full
        flex-col
        overflow-hidden

        border-e
        border-sidebar-edge

        bg-sidebar-surface

        transition-[width]
        duration-200

        ${
          collapsed
            ? "w-[4.75rem]"
            : "w-[17.5rem]"
        }
      `}
    >
      <SidebarBackdrop />

      {/* Brand — the official logo, links home.
          The sidebar is always dark, so the logo
          uses its dark palette (data-theme). */}
      <div
        className="
          relative
          flex
          h-24
          shrink-0
          items-center
          justify-center
          overflow-hidden
          px-3
        "
      >
        <Link
          to="/"
          data-theme="dark"
          aria-label={t(
            "navigation.dashboard",
          )}
          className="
            rounded-button
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
          "
        >
          {collapsed ? (
            <BrandSphere
              decorative
              style={{
                width: "2.75rem",
                height: "2.75rem",
              }}
            />
          ) : (
            <OnsetwayBrand size="4rem" />
          )}
        </Link>
      </div>

      {/* Navigation */}
      <nav
        aria-label={
          t(
            "navigation.mainNavigation",
          )
        }
        className="
          relative
          flex-1
          overflow-y-auto
          px-3
          pb-3
          scrollbar-none
        "
      >
        {collapsed && (
          <IconButton
            variant="ghost"
            size="md"
            icon={<Search />}
            aria-label={t("navigation.search.label")}
            onClick={onToggle}
            className="mx-auto mb-2 flex text-sidebar-fg hover:bg-white/5 hover:text-sidebar-fg-active"
          />
        )}

        {collapsed ? groupsList : (
          <SidebarSearch
            navigation={navigation}
            onNavigate={onNavigate}
          >
            {groupsList}
          </SidebarSearch>
        )}
      </nav>

      {/* Collapse */}
      <div
        className="
          relative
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
                className="size-5 rtl:-scale-x-100"
              />
            ) : (
              <PanelLeftClose
                className="size-5 rtl:-scale-x-100"
              />
            )
          }
          onClick={
            onToggle
          }
          className={`
            text-sidebar-fg

            hover:bg-white/5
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
