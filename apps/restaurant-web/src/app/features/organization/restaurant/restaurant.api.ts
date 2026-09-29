import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapRestaurantProfile,
  type RestaurantProfile,
  type RestaurantProfileDto,
  type UpdateRestaurantRequestDto,
} from "./restaurant.types";

/*
 * ==========================================
 * RESTAURANT PROFILE API
 * ==========================================
 *
 *   GET   /organization/restaurant  org.restaurant.view    (§3)
 *   PATCH /organization/restaurant  org.restaurant.update  (§4)
 *
 * Both need the tenant scope.
 */
export async function getRestaurantProfile(): Promise<RestaurantProfile> {
  const { data } = await getApiClient().get<RestaurantProfileDto>(
    "/organization/restaurant",
  );

  return mapRestaurantProfile(data);
}

export async function updateRestaurantProfile(
  body: UpdateRestaurantRequestDto,
): Promise<RestaurantProfile> {
  const { data } = await getApiClient().patch<RestaurantProfileDto>(
    "/organization/restaurant",
    body,
  );

  return mapRestaurantProfile(data);
}
