import {
  useMemo,
} from "react";

import {
  useRestaurantProfile,
} from "../organization/restaurant/restaurant.queries";

/*
 * The languages names are written in; the first
 * is the main one (v2.0 §1.3).
 */
export function useMenuLanguages(): string[] {
  const restaurant =
    useRestaurantProfile();

  return useMemo(
    () => (restaurant.data?.menuLanguages.length ? restaurant.data.menuLanguages : ["ar"]),
    [restaurant.data],
  );
}
