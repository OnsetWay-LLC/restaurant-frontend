import {
  Fragment,
  useState,
} from "react";

import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

import {
  NavLink,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import type {
  NavigationItem,
} from "../navigation";


export interface MobileNavigationProps {
  navigation:
    NavigationItem[];

  onNavigate:
    () => void;
}

export function MobileNavigation({
  navigation,
  onNavigate,
}: MobileNavigationProps) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/common",
    );

  const [
    activeGroup,
    setActiveGroup,
  ] =
    useState<
      NavigationItem | null
    >(null);

  const isRtl =
    i18n.dir() === "rtl";

  /*
   * SUBMENU VIEW
   *
   * لما المستخدم يضغط Domain عنده children،
   * ما منفتحهم تحت بعض.
   *
   * نستبدل Root Navigation مؤقتًا بالـchildren.
   */
  if (activeGroup) {
    return (
      <nav
        aria-label={
          t(
            "navigation.mainNavigation",
          )
        }
        className="
          px-3
          py-3
        "
      >
        {/* Back to root */}
        <button
          type="button"
          onClick={() =>
            setActiveGroup(
              null,
            )
          }
          className="
            mb-2

            flex
            h-10
            w-full
            items-center
            gap-3

            rounded-button

            px-3

            type-body-sm
            font-semibold

            text-white

            hover:bg-sidebar-hover

            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
          "
        >
          {isRtl ? (
            <ArrowRight
              aria-hidden="true"
              className="size-4"
            />
          ) : (
            <ArrowLeft
              aria-hidden="true"
              className="size-4"
            />
          )}

          <span>
            {t(
              activeGroup.labelKey,
            )}
          </span>
        </button>

        <div
          className="
            my-2
            h-px
            bg-sidebar-border
          "
        />

        <div className="space-y-1">
          {activeGroup.children?.map(
            (child) => (
            <NavLink
                key={
                  child.key
                }

                to={
                  child.path ?? "/"
                }

                onClick={
                  onNavigate
                }

                className={({
                  isActive,
                }) => `
                  relative

                  flex
                  h-10
                  items-center

                  rounded-button

                  px-3

                  type-body-sm

                  transition-colors
                  duration-150

                  focus-visible:outline-none
                  focus-visible:ring-2
                  focus-visible:ring-focus-ring

                  ${
                    isActive
                      ? `
                          bg-sidebar-active
                          font-medium
                          text-white
                        `
                      : `
                          text-sidebar-fg
                          hover:bg-sidebar-hover
                          hover:text-white
                        `
                  }
                `}
              >
                <span
                  className="
                    min-w-0
                    truncate
                  "
                >
                  {t(
                    child.labelKey,
                  )}
                </span>
              </NavLink>
            ),
          )}
        </div>
      </nav>
    );
  }

  /*
   * ROOT VIEW
   *
   * فقط Domains الأساسية.
   * ما في overflow.
   * ما في scrollbar.
   */
  return (
    <nav
      aria-label={
        t(
          "navigation.mainNavigation",
        )
      }
      className="
        px-3
        py-3
      "
    >
      <div className="space-y-1">
        {navigation.map(
          (item, index) => {
            /*
             * Section heading before the first
             * item of each section.
             */
            const heading =
              item.sectionKey &&
              item.sectionKey !==
                navigation[index - 1]
                  ?.sectionKey ? (
                <p
                  className="
                    px-3
                    pb-1
                    pt-4
                    type-caption
                    font-semibold
                    uppercase
                    tracking-[0.14em]
                    text-sidebar-fg/70
                  "
                >
                  {t(
                    `navigation.sections.${item.sectionKey}`,
                  )}
                </p>
              ) : null;

            const hasChildren =
              Boolean(
                item.children
                  ?.length,
              );

            /*
             * DOMAIN / GROUP
             */
            if (
              hasChildren
            ) {
              const Icon =
                item.icon;

              return (
                <button
                  key={
                    item.key
                  }
                  type="button"
                  onClick={() =>
                    setActiveGroup(
                      item,
                    )
                  }
                  className="
                    flex
                    h-10
                    w-full
                    items-center
                    gap-3

                    rounded-button

                    px-3

                    type-body-sm

                    text-sidebar-fg

                    transition-colors
                    duration-150

                    hover:bg-sidebar-hover
                    hover:text-white

                    focus-visible:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-focus-ring
                  "
                >
                  {Icon && (
                    <Icon
                      aria-hidden="true"
                      className="
                        size-4
                        shrink-0
                      "
                    />
                  )}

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

                  {isRtl ? (
                    <ChevronLeft
                      aria-hidden="true"
                      className="
                        size-4
                        shrink-0
                      "
                    />
                  ) : (
                    <ChevronRight
                      aria-hidden="true"
                      className="
                        size-4
                        shrink-0
                      "
                    />
                  )}
                </button>
              );
            }

            /*
             * DIRECT ITEM
             */
            const Icon =
              item.icon;

            /*
             * Another app (POS): plain absolute
             * link, new tab.
             */
            if (
              item.external
            ) {
              return (
                <a
                  key={
                    item.key
                  }
                  href={
                    item.path
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={
                    onNavigate
                  }
                  className="
                    flex
                    h-10
                    items-center
                    gap-3
                    rounded-button
                    px-3
                    type-body-sm
                    text-sidebar-fg
                    transition-colors
                    duration-150
                    hover:bg-sidebar-hover
                    hover:text-white
                  "
                >
                  <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0"
                  />

                  <span className="min-w-0 flex-1 truncate">
                    {t(
                      item.labelKey,
                    )}
                  </span>

                  <ExternalLink
                    aria-hidden="true"
                    className="size-4 shrink-0 opacity-60"
                  />
                </a>
              );
            }

            const link = (
              <NavLink
                key={
                  item.key
                }
                to={
                  item.path ?? "/"
                }
                end={
                  item.path === "/"
                }
                onClick={
                  onNavigate
                }
                className={({
  isActive,
}) => `
  relative

  flex
  h-10
  items-center
  gap-3

  rounded-button

  px-3

  type-body-sm

  transition-colors
  duration-150

  focus-visible:outline-none
  focus-visible:ring-2
  focus-visible:ring-focus-ring

  ${
    isActive
      ? "nav-item-active font-medium"
      : `
          text-sidebar-fg
          hover:bg-white/5
          hover:text-white
        `
  }
`}
              >
                {Icon && (
                  <Icon
                    aria-hidden="true"
                    className="
                      size-4
                      shrink-0
                    "
                  />
                )}

                <span
                  className="
                    min-w-0
                    truncate
                  "
                >
                  {t(
                    item.labelKey,
                  )}
                </span>
              </NavLink>
            );

            return (
              <Fragment
                key={
                  item.key
                }
              >
                {heading}
                {link}
              </Fragment>
            );
          },
        )}
      </div>
    </nav>
  );
}