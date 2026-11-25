import {
  useMemo,
} from "react";

import {
  i18n,
} from "@onsetway/i18n";

import {
  DigitalMenu,
  type DigitalMenuProps,
} from "@onsetway/menu-renderer";

import {
  MEDIA_BASE,
  useGuestText,
} from "../guest-text";

import {
  menuForMode,
} from "./ordering-menu";

/*
 * ==========================================
 * ONE ORDERING EXPERIENCE, THREE WAYS IN
 * ==========================================
 *
 * The table QR, the kiosk and the online store
 * (and the read-only menu) all show the menu
 * through this one component, so a guest meets
 * the same thing everywhere: the restaurant's
 * published design (template, colors, fonts,
 * logo, cover), the same browsing and search,
 * the same item sheet (options, builder), the
 * same cart bar / sheet / side panel.
 *
 * Responsive (by the space it gets):
 * - phone: full-width menu, sticky cart bar,
 *   sheets from the bottom
 * - tablet landscape / desktop: menu + the cart
 *   panel beside it, dialogs in the middle
 * - kiosk: the same, a size larger for touch
 *
 * Only the mode's own parts differ, and they
 * come from the page: the table's send-to-table
 * and calls, the kiosk's attract screen and
 * payment, the store's server cart and checkout.
 */
export type OrderingMode = "table" | "kiosk" | "online" | "browse";

export type OrderingMenuProps = Omit<DigitalMenuProps, "language" | "mediaBase" | "large"> & {
  mode: OrderingMode;
};

export function OrderingMenu({ mode, className = "", branding, menu, ...rest }: OrderingMenuProps) {
  const { language } = useGuestText();
  const shown = mode === "browse" ? { ...branding, digital: { ...branding.digital, orderingEnabled: false } } : branding;

  // combos only where nothing is ordered (ordering-menu.ts)
  const sold = useMemo(() => menuForMode(menu, mode), [menu, mode]);

  return <DigitalMenu onLanguageChange={(code) => void i18n.changeLanguage(code)} {...rest} menu={sold} branding={shown} language={language} mediaBase={MEDIA_BASE} large={mode === "kiosk"} className={`h-full ${className}`} />;
}
