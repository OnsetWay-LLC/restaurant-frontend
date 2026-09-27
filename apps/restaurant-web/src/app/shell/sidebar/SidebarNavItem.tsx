import {
  useState,
} from "react";

import {
  ChevronDown,
  ExternalLink,
} from "lucide-react";

import {
  NavLink,
  useLocation,
  useMatch,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Tooltip,
} from "@onsetway/ui";

import type {
  NavigationItem,
} from "../navigation";

interface SidebarNavItemProps {
  item: NavigationItem;

  collapsed: boolean;

  onNavigate?: () => void;
}

export function SidebarNavItem({
  item,
  collapsed,
  onNavigate,
}: SidebarNavItemProps) {
  const { t } =
  useTranslation(
    "restaurant/common",
  );

  const location =
    useLocation();

  /*
   * Active state computed here (not via a
   * className function): in the collapsed
   * sidebar the Tooltip trigger merges
   * className as a plain string, which turned
   * the function into text and marked every
   * item active.
   */
  const isItemActive =
    useMatch({
      path:
        item.path ??
        "/__no-match__",
      end:
        item.path === "/",
    }) !== null;

  const hasChildren =
    Boolean(
      item.children?.length,
    );

  const childActive =
    item.children?.some(
      (child) =>
        location.pathname.startsWith(
          child.path,
        ),
    ) ?? false;

const [
  manuallyExpanded,
  setManuallyExpanded,
] = useState(false);

const expanded =
  childActive ||
  manuallyExpanded;
  

  const Icon =
    item.icon;

  /*
   * Another app (e.g. POS): a plain link with
   * an absolute path. NavLink would prefix the
   * /apps/restaurant basename.
   */
  if (item.external) {
    const link = (
      <a
        href={
          item.path
        }
        target="_blank"
        rel="noopener noreferrer"
        onClick={
          onNavigate
        }
        className={`
          flex
          h-11
          items-center
          gap-3
          rounded-button
          px-3
          type-body
          text-sidebar-fg
          transition-colors
          hover:bg-white/5
          hover:text-sidebar-fg-active
          ${
            collapsed
              ? "justify-center"
              : ""
          }
        `}
      >
        <Icon
          aria-hidden="true"
          className="
            size-5
            shrink-0
          "
        />

        {!collapsed && (
          <>
            <span
              className="
                min-w-0
                flex-1
                truncate
              "
            >
              {t(
                item.labelKey,
              )}
            </span>

            <ExternalLink
              aria-hidden="true"
              className="
                size-4
                shrink-0
                opacity-60
              "
            />
          </>
        )}
      </a>
    );

    return collapsed ? (
      <Tooltip
        side="right"
        content={
          t(
            item.labelKey,
          )
        }
      >
        {link}
      </Tooltip>
    ) : (
      link
    );
  }

  if (!hasChildren) {
    const content = (
      <NavLink
        to={
          item.path ?? "/"
        }
        end={
  item.path === "/"
}
        onClick={
          onNavigate
        }
        className={`
          relative

          flex
          h-11
          items-center

          gap-3

          rounded-button

          px-3

          type-body

          transition-colors

          ${
            /*
             * Selected: warm gradient + glow
             * (nav-item-active, design tokens).
             */
            isItemActive
              ? "nav-item-active"
              : `
                text-sidebar-fg

                hover:bg-white/5
                hover:text-sidebar-fg-active
              `
          }

          ${
            collapsed
              ? "justify-center"
              : ""
          }
        `}
      >
        {() => (
          <>
            <Icon
              aria-hidden="true"
              className="
                size-5
                shrink-0
              "
            />

            {!collapsed && (
              <span
                className="
                  min-w-0
                  flex-1
                  truncate
                "
              >
                {t(
                  item.labelKey,
                )}
              </span>
            )}
          </>
        )}
      </NavLink>
    );

    if (!collapsed) {
      return content;
    }

    return (
      <Tooltip
        side="right"
        content={
          t(
            item.labelKey,
          )
        }
      >
        {content}
      </Tooltip>
    );
  }

  /*
   * Dropdown parent.
   */
  if (collapsed) {
    /*
     * Collapsed sidebar ما بنعرض nested children
     * داخل 76px.
     *
     * بالمرحلة القادمة ممكن نعمل flyout.
     *
     * حالياً Tooltip توضح اسم المجموعة،
     * والضغط يوسع Sidebar logic خارجيًا
     * مش مطلوب هنا.
     */
    return (
      <Tooltip
        side="right"
        content={
          t(
            item.labelKey,
          )
        }
      >
        <button
          type="button"
          aria-label={
            t(
              item.labelKey,
            )
          }
          className="
            flex
            h-11
            w-full
            items-center
            justify-center

            rounded-button

            text-sidebar-fg

            hover:bg-sidebar-hover
            hover:text-sidebar-fg-active
          "
        >
          <Icon
            aria-hidden="true"
            className="size-5"
          />
        </button>
      </Tooltip>
    );
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={
          expanded
        }
       onClick={() =>
  setManuallyExpanded(
    (current) =>
      !current,
  )
}
        className={`
          flex
          h-11
          w-full
          items-center

          gap-3

          rounded-button

          px-3

          type-body

          transition-colors

          ${
            childActive
              ? `
                bg-sidebar-hover
                text-sidebar-fg-active
              `
              : `
                text-sidebar-fg

                hover:bg-sidebar-hover
                hover:text-sidebar-fg-active
              `
          }
        `}
      >
        <Icon
          aria-hidden="true"
          className="
            size-5
            shrink-0
          "
        />

        <span
          className="
            min-w-0
            flex-1
            truncate
            text-start
          "
        >
          {t(
            item.labelKey,
          )}
        </span>

        <ChevronDown
          aria-hidden="true"
          className={`
            size-4
            shrink-0

            transition-transform

            ${
              expanded
                ? "rotate-180"
                : ""
            }
          `}
        />
      </button>

      {expanded && (
        <div
          className="
            mt-1
            space-y-1

            ps-8
          "
        >
          {item.children?.map(
            (child) => (
              <NavLink
                key={
                  child.key
                }
                to={
                  child.path
                }
                onClick={
                  onNavigate
                }
                className={({
                  isActive,
                }) => `
                  relative

                  flex
                  min-h-9
                  items-center

                  rounded-button

                  px-3

                  type-body-sm

                  transition-colors

                  ${
                    isActive
                      ? `
                        bg-sidebar-hover
                        text-sidebar-fg-active
                      `
                      : `
                        text-sidebar-fg

                        hover:bg-sidebar-hover
                        hover:text-sidebar-fg-active
                      `
                  }
                `}
              >
                {({
                  isActive,
                }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="
                          absolute
                          inset-y-2
                          start-0
                          w-1

                          rounded-e-full

                          bg-sidebar-accent
                        "
                      />
                    )}

                    <span className="truncate">
                      {t(
                        child.labelKey,
                      )}
                    </span>
                  </>
                )}
              </NavLink>
            ),
          )}
        </div>
      )}
    </div>
  );
}