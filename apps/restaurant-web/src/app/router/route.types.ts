export interface RestaurantRouteHandle {
  breadcrumbKey?: string;
}

export function isRestaurantRouteHandle(
  value: unknown,
): value is RestaurantRouteHandle {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  return (
    "breadcrumbKey" in value
  );
}