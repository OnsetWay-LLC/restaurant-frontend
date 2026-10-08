import { ChefHat, ShoppingCart, UtensilsCrossed } from "lucide-react";

import type { LucideIcon } from "lucide-react";

import type { ApplicationCode } from "@onsetway/access-control";

export interface AppCatalogItem {
  code: ApplicationCode;

  href: string;

  icon: LucideIcon;
}

export const APP_CATALOG: readonly AppCatalogItem[] = [
  {
    code: "restaurant",

    href: "/apps/restaurant/",

    icon: UtensilsCrossed,
  },

  {
    code: "pos",

    href: "/apps/pos/",

    icon: ShoppingCart,
  },

  {
    code: "kds",

    href: "/apps/kds/",

    icon: ChefHat,
  },
];

/*
 * Every "Apps" button lands here: ?stay=1 keeps
 * the user on the apps page even with one app
 * (no bounce back into it).
 */
export const APPS_HOME_HREF = "/apps?stay=1";

export const ACCOUNT_HREF = "/account";
