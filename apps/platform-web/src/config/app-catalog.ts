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
