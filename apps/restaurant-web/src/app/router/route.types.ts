import type {
  BreadcrumbItem,
} from "../shell/breadcrumb";

/*
 * ==========================================
 * RESTAURANT ROUTE HANDLE
 * ==========================================
 *
 * breadcrumbs: the full trail for this page,
 * e.g. Home › Security › Users.
 * The last item is the current page (no link).
 */
export interface RestaurantRouteHandle {
  breadcrumbs: BreadcrumbItem[];
}

export function isRestaurantRouteHandle(
  value: unknown,
): value is RestaurantRouteHandle {
  return (
    typeof value === "object" &&
    value !== null &&
    "breadcrumbs" in value &&
    Array.isArray(
      (value as RestaurantRouteHandle).breadcrumbs,
    )
  );
}
