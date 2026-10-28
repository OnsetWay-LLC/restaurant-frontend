import {
  forwardRef,
  useEffect,
} from "react";

import type {
  CSSProperties,
  ReactNode,
} from "react";

import {
  FONT_ROLES,
} from "../branding/branding.types";

import type {
  MenuBranding,
  MenuMedium,
} from "../branding/branding.types";

import {
  loadMenuFonts,
} from "../fonts/font-loader";

import {
  brandingCssVars,
} from "../theme/css-vars";

import "../menu-renderer.css";

/*
 * ==========================================
 * THE MENU'S OWN LITTLE WORLD
 * ==========================================
 *
 * Sets the owner's colors and fonts as --mr-*
 * variables, the reading direction and
 * language, and loads the picked fonts.
 * Nothing inside reads the admin app's theme.
 */
export interface MenuThemeRootProps {
  branding: MenuBranding;
  medium: MenuMedium;
  language: string;
  dir: "rtl" | "ltr";
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export const MenuThemeRoot = forwardRef<HTMLDivElement, MenuThemeRootProps>(function MenuThemeRoot(
  { branding, medium, language, dir, className = "", style, children },
  ref,
) {
  const fonts = branding.fonts[medium];
  const wanted = [...new Set(FONT_ROLES.map((role) => fonts[role]))].join(" ");

  useEffect(() => {
    void loadMenuFonts(wanted.split(" "));
  }, [wanted]);

  return (
    <div
      ref={ref}
      dir={dir}
      lang={language}
      data-mr-template={branding.template}
      className={`bg-(--mr-bg) text-(--mr-text) ${className}`}
      style={{ ...brandingCssVars(branding, medium), fontFamily: "var(--mr-font-body)", ...style } as CSSProperties}
    >
      {children}
    </div>
  );
});
